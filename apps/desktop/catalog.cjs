const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const yauzl = require('yauzl')

const ZIP_MAX_BYTES = 100 * 1024 * 1024
const IMAGE_MAX_BYTES = 20 * 1024 * 1024 * 1024
const TOTAL_MAX_BYTES = 500 * 1024 * 1024
const ENTRY_MAX_BYTES = 50 * 1024 * 1024
const ENTRY_MAX_COUNT = 200
const MADA_TEXT_MAX_BYTES = 1024 * 1024

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value >>> 0
})
function crcUpdate(crc, bytes) {
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  return crc >>> 0
}
function validHash(value) { return value === '' || (typeof value === 'string' && /^[a-fA-F0-9]{64}$/.test(value)) }

async function hashFile(filePath, maxBytes) {
  const stat = await fs.promises.stat(filePath)
  if (!stat.isFile() || stat.size <= 0 || stat.size > maxBytes) throw new Error('Unsupported file size or type')
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(filePath)) hash.update(chunk)
  return { filename: path.basename(filePath), sizeBytes: stat.size, sha256: hash.digest('hex') }
}

function safeZipPath(name) {
  if (typeof name !== 'string' || !name || name.length > 512 || name.includes('\\') || name.includes('\0') ||
      name.startsWith('/') || /^[A-Za-z]:/.test(name) ||
      name.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('Unsafe ZIP entry path')
  return name
}

function parseDatAssignments(text, entryPath) {
  const fields = []
  for (const [index, line] of text.split(/\r\n|\n|\r/).entries()) {
    const body = line.split(';', 1)[0].trim()
    const match = body.match(/^(?:DECL\s+[A-Z0-9_]+\s+)?(\$?[A-Z][A-Z0-9_.\[\]]*)\s*=\s*(.+)$/i)
    if (match) fields.push({ path: entryPath, line: index + 1, name: match[1].toUpperCase(), rawValue: match[2].trim(), interpretation: 'unknown' })
    if (fields.length >= 500) break
  }
  return fields
}

function openZip(filePath) {
  return new Promise((resolve, reject) => yauzl.open(filePath,
    { lazyEntries: true, autoClose: true, validateEntrySizes: true, strictFileNames: true },
    (error, zip) => error ? reject(error) : resolve(zip)))
}

function readEntry(zip, entry, collectText) {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error) return reject(error)
      const hash = createHash('sha256')
      let crc = 0xffffffff
      let size = 0
      const chunks = []
      stream.on('data', chunk => {
        size += chunk.length
        if (size > ENTRY_MAX_BYTES) { stream.destroy(new Error('ZIP entry exceeds size limit')); return }
        hash.update(chunk)
        crc = crcUpdate(crc, chunk)
        if (collectText && size <= MADA_TEXT_MAX_BYTES) chunks.push(chunk)
      })
      stream.once('error', reject)
      stream.once('end', () => {
        const actualCrc = (crc ^ 0xffffffff) >>> 0
        if (size !== entry.uncompressedSize || actualCrc !== entry.crc32) return reject(new Error('ZIP entry size or CRC mismatch'))
        resolve({ sizeBytes: size, sha256: hash.digest('hex'), textBytes: collectText && size <= MADA_TEXT_MAX_BYTES ? Buffer.concat(chunks) : null })
      })
    })
  })
}

async function inspectZip(filePath, expectedSha256 = '', textEncoding = 'utf-8') {
  if (!validHash(expectedSha256) || !['utf-8', 'windows-1252'].includes(textEncoding)) throw new Error('Invalid archive options')
  const archive = await hashFile(filePath, ZIP_MAX_BYTES)
  if (expectedSha256 && archive.sha256 !== expectedSha256.toLowerCase()) throw new Error('Archive SHA-256 mismatch')
  const zip = await openZip(filePath)
  if (zip.entryCount > ENTRY_MAX_COUNT) { zip.close(); throw new Error('Too many ZIP entries') }
  return new Promise((resolve, reject) => {
    const entries = []
    const madaFields = []
    const warnings = []
    const seen = new Set()
    let total = 0
    let settled = false
    const fail = error => { if (!settled) { settled = true; zip.close(); reject(error) } }
    zip.on('error', fail)
    zip.on('entry', entry => {
      ;(async () => {
        const rawName = entry.fileName
        const isDirectory = rawName.endsWith('/')
        const name = safeZipPath(isDirectory ? rawName.slice(0, -1) : rawName)
        const mode = (entry.externalFileAttributes >>> 16) & 0xffff
        if ((mode & 0o170000) === 0o120000) throw new Error('ZIP symbolic link rejected')
        if (isDirectory) { zip.readEntry(); return }
        const key = name.toLowerCase()
        if (seen.has(key)) throw new Error('Duplicate ZIP entry')
        seen.add(key)
        if (entry.uncompressedSize > ENTRY_MAX_BYTES || total + entry.uncompressedSize > TOTAL_MAX_BYTES) throw new Error('ZIP uncompressed size limit')
        const isDat = /\.dat$/i.test(name)
        const item = await readEntry(zip, entry, isDat)
        total += item.sizeBytes
        entries.push({ path: name, sizeBytes: item.sizeBytes, sha256: item.sha256 })
        if (isDat) {
          if (!item.textBytes) warnings.push(`${name}: DAT text exceeds 1 MiB; fields skipped`)
          else {
            try {
              const text = new TextDecoder(textEncoding, { fatal: true }).decode(item.textBytes).replace(/^\uFEFF/, '')
              const fields = parseDatAssignments(text, name)
              if (madaFields.length + fields.length > 2000) warnings.push(`${name}: DAT field catalog limit reached`)
              else madaFields.push(...fields)
            } catch { warnings.push(`${name}: selected text encoding could not decode DAT; fields skipped`) }
          }
        }
        zip.readEntry()
      })().catch(fail)
    })
    zip.on('end', () => {
      if (settled) return
      settled = true
      if (!entries.length) return reject(new Error('ZIP contains no files'))
      entries.sort((a, b) => a.path.localeCompare(b.path))
      resolve({ schemaVersion: 1, kind: 'archive', ...archive, expectedHashVerified: Boolean(expectedSha256),
        manifest: { schemaVersion: 1, entries, madaFields, warnings, totalUncompressedBytes: total, textEncoding } })
    })
    zip.readEntry()
  })
}

async function inspectImage(filePath, expectedSha256 = '') {
  if (!validHash(expectedSha256)) throw new Error('Invalid expected SHA-256')
  const image = await hashFile(filePath, IMAGE_MAX_BYTES)
  if (expectedSha256 && image.sha256 !== expectedSha256.toLowerCase()) throw new Error('Image SHA-256 mismatch')
  return { schemaVersion: 1, kind: 'image', ...image, expectedHashVerified: Boolean(expectedSha256),
    manifest: { schemaVersion: 1, entries: [], madaFields: [], warnings: ['İmaj içeriği yorumlanmadı'] } }
}

function compareCatalogItems(left, right) {
  if (!left || !right || left.kind !== right.kind) throw new Error('Catalog items must have the same kind')
  const a = new Map(left.manifest.entries.map(item => [item.path.toLowerCase(), item]))
  const b = new Map(right.manifest.entries.map(item => [item.path.toLowerCase(), item]))
  return { schemaVersion: 1, leftId: left.id, rightId: right.id, kind: left.kind,
    profileMatch: left.controllerFamily === right.controllerFamily && left.kssVersion === right.kssVersion,
    controllerFamilyMatch: left.controllerFamily === right.controllerFamily,
    kssVersionMatch: left.kssVersion === right.kssVersion,
    sameFileHash: left.sha256 === right.sha256,
    added: [...b].filter(([key]) => !a.has(key)).map(([, item]) => item.path),
    removed: [...a].filter(([key]) => !b.has(key)).map(([, item]) => item.path),
    changed: [...a].filter(([key, item]) => b.has(key) && b.get(key).sha256 !== item.sha256).map(([, item]) => item.path) }
}

module.exports = { inspectZip, inspectImage, compareCatalogItems, parseDatAssignments, safeZipPath, validHash }
