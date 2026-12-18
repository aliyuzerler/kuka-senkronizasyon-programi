import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
const yazl = require('yazl')
const { inspectZip, inspectImage, compareCatalogItems, safeZipPath } = require('../catalog.cjs')
const { openMetadata, listCatalogItems, getCatalogItem, saveCatalogItem } = require('../metadata.cjs')

async function makeZip(file: string, files: Record<string, string>) {
  const zip = new yazl.ZipFile()
  for (const [name, content] of Object.entries(files)) zip.addBuffer(Buffer.from(content), name)
  const output = createWriteStream(file)
  zip.outputStream.pipe(output)
  zip.end()
  await once(output, 'close')
}
const profile = { label: 'CELL_A', slot: 'R06', controllerFamily: 'KRC4', kssVersion: 'USER-ENTERED-V1', expectedSha256: '', textEncoding: 'utf-8' }

describe('read-only archive and image catalog', () => {
  it('hashes ZIP contents, preserves unknown DAT fields, persists versions and flags KSS mismatch', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-catalog-'))
    const firstPath = join(directory, 'first.zip'), secondPath = join(directory, 'second.zip'), db = join(directory, 'metadata.sqlite')
    try {
      await makeZip(firstPath, { 'MADA/CONFIG.DAT': 'DECL INT USER_UNKNOWN = 42\r\nDECL REAL AXIS_TEST = 1.5\r\n', 'README.txt': 'fixture' })
      await makeZip(secondPath, { 'MADA/CONFIG.DAT': 'DECL INT USER_UNKNOWN = 43\r\n', 'ADDED.txt': 'new' })
      const first = await inspectZip(firstPath)
      const second = await inspectZip(secondPath)
      expect(first.manifest.entries).toHaveLength(2)
      expect(first.manifest.madaFields).toContainEqual({ path: 'MADA/CONFIG.DAT', line: 1, name: 'USER_UNKNOWN', rawValue: '42', interpretation: 'unknown' })
      expect(first.sha256).toBe(createHash('sha256').update(readFileSync(firstPath)).digest('hex'))
      expect(first.expectedHashVerified).toBe(false)
      expect((await inspectZip(firstPath, first.sha256)).expectedHashVerified).toBe(true)
      await openMetadata(db)
      const savedA = await saveCatalogItem(db, profile, first)
      const savedB = await saveCatalogItem(db, { ...profile, kssVersion: 'USER-ENTERED-V2' }, second)
      expect([savedA.revision, savedB.revision]).toEqual([1, 2])
      await openMetadata(db)
      expect((await listCatalogItems(db)).length).toBe(2)
      expect((await getCatalogItem(db, savedA.id)).manifest.madaFields[0].rawValue).toBe('42')
      const comparison = compareCatalogItems(savedA, savedB)
      expect(comparison.kssVersionMatch).toBe(false)
      expect(comparison.profileMatch).toBe(false)
      expect(comparison.changed).toEqual(['MADA/CONFIG.DAT'])
      expect(comparison.added).toEqual(['ADDED.txt'])
      expect(comparison.removed).toEqual(['README.txt'])
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('rejects corrupt ZIP, traversal and expected hash mismatch before cataloging', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-catalog-invalid-'))
    const corrupt = join(directory, 'corrupt.zip'), unsafe = join(directory, 'unsafe.zip'), valid = join(directory, 'valid.zip')
    try {
      writeFileSync(corrupt, 'not a zip')
      await expect(inspectZip(corrupt)).rejects.toThrow()
      await makeZip(valid, { 'safe.txt': 'data' })
      await expect(inspectZip(valid, '0'.repeat(64))).rejects.toThrow('SHA-256 mismatch')
      const mutated = readFileSync(valid)
      const oldName = Buffer.from('safe.txt'), badName = Buffer.from('../a.txt')
      let replacements = 0
      for (let i = 0; i <= mutated.length - oldName.length; i++) {
        if (mutated.subarray(i, i + oldName.length).equals(oldName)) { badName.copy(mutated, i); replacements++ }
      }
      expect(replacements).toBe(2)
      writeFileSync(unsafe, mutated)
      await expect(inspectZip(unsafe)).rejects.toThrow()
      expect(() => safeZipPath('../a.txt')).toThrow()
      expect(() => safeZipPath('C:/file.dat')).toThrow()
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('catalogs an image by hash without interpreting its contents', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-image-'))
    const file = join(directory, 'backup.img')
    try {
      writeFileSync(file, Buffer.from([0, 1, 2, 3, 4]))
      const item = await inspectImage(file)
      expect(item.kind).toBe('image')
      expect(item.manifest.entries).toEqual([])
      expect(item.manifest.warnings[0]).toContain('yorumlanmadı')
      await expect(inspectImage(file, 'f'.repeat(64))).rejects.toThrow('SHA-256 mismatch')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})
