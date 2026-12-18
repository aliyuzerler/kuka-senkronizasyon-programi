const NAME = '[A-Z][A-Z0-9_]{0,23}'
const number = '[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)'
const pointPattern = new RegExp(`^DECL\\s+E6POS\\s+(${NAME})\\s*=\\s*\\{\\s*X\\s+(${number})\\s*,\\s*Y\\s+(${number})\\s*,\\s*Z\\s+(${number})\\s*,\\s*A\\s+(${number})\\s*,\\s*B\\s+(${number})\\s*,\\s*C\\s+(${number})\\s*\\}$`, 'i')
const MAX_CHARS = 100_000
const MAX_COMMANDS = 500

function validName(value) { return typeof value === 'string' && new RegExp(`^${NAME}$`).test(value) }
function lines(text) { return text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).map((raw, index) => ({ line: index + 1, text: raw.split(';', 1)[0].trim() })).filter(item => item.text) }
function issue(file, line, message) { return { file, line, message } }

function analyzeKrl(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'dat,name,src' || !validName(value.name) ||
      typeof value.src !== 'string' || typeof value.dat !== 'string' ||
      value.src.length > MAX_CHARS || value.dat.length > MAX_CHARS ||
      value.src.includes('\0') || value.dat.includes('\0')) throw new Error('Invalid KRL document')
  const errors = []
  const srcLines = lines(value.src)
  const datLines = lines(value.dat)
  const points = new Map()
  const commands = []
  const name = value.name.toUpperCase()

  if (!srcLines.length || !new RegExp(`^DEF\\s+${NAME}\\s*\\(\\s*\\)$`, 'i').test(srcLines[0].text)) errors.push(issue('SRC', srcLines[0]?.line ?? 1, 'DEF NAME() gerekli'))
  else if (srcLines[0].text.match(/^DEF\s+([A-Z][A-Z0-9_]*)/i)?.[1].toUpperCase() !== name) errors.push(issue('SRC', srcLines[0].line, 'SRC adı belge adıyla eşleşmiyor'))
  if (srcLines.at(-1)?.text.toUpperCase() !== 'END') errors.push(issue('SRC', srcLines.at(-1)?.line ?? 1, 'END gerekli'))
  if (!datLines.length || !new RegExp(`^DEFDAT\\s+${NAME}$`, 'i').test(datLines[0].text)) errors.push(issue('DAT', datLines[0]?.line ?? 1, 'DEFDAT NAME gerekli'))
  else if (datLines[0].text.match(/^DEFDAT\s+([A-Z][A-Z0-9_]*)/i)?.[1].toUpperCase() !== name) errors.push(issue('DAT', datLines[0].line, 'DAT adı belge adıyla eşleşmiyor'))
  if (datLines.at(-1)?.text.toUpperCase() !== 'ENDDAT') errors.push(issue('DAT', datLines.at(-1)?.line ?? 1, 'ENDDAT gerekli'))

  for (const row of datLines.slice(1, -1)) {
    const match = row.text.match(pointPattern)
    if (!match) { errors.push(issue('DAT', row.line, 'Desteklenmeyen DAT ifadesi')); continue }
    const id = match[1].toUpperCase()
    if (points.has(id)) { errors.push(issue('DAT', row.line, `Tekrarlanan nokta ${id}`)); continue }
    const pose = Object.fromEntries(['X', 'Y', 'Z', 'A', 'B', 'C'].map((axis, i) => [axis, Number(match[i + 2])]))
    if (Object.values(pose).some(v => !Number.isFinite(v))) { errors.push(issue('DAT', row.line, 'Geçersiz sayı')); continue }
    points.set(id, { line: row.line, pose })
  }
  for (const row of srcLines.slice(1, -1)) {
    let match = row.text.match(new RegExp(`^(PTP|LIN)\\s+(${NAME})$`, 'i'))
    if (match) { commands.push({ line: row.line, type: match[1].toUpperCase(), targets: [match[2].toUpperCase()] }); continue }
    match = row.text.match(new RegExp(`^CIRC\\s+(${NAME})\\s*,\\s*(${NAME})$`, 'i'))
    if (match) { commands.push({ line: row.line, type: 'CIRC', targets: [match[1].toUpperCase(), match[2].toUpperCase()] }); continue }
    match = row.text.match(new RegExp(`^WAIT\\s+SEC\\s+(${number})$`, 'i'))
    if (match) {
      const seconds = Number(match[1])
      if (!Number.isFinite(seconds) || seconds < 0 || seconds > 3600) errors.push(issue('SRC', row.line, 'WAIT süresi 0–3600 saniye olmalı'))
      else commands.push({ line: row.line, type: 'WAIT', seconds })
      continue
    }
    errors.push(issue('SRC', row.line, 'Desteklenmeyen SRC ifadesi'))
  }
  if (commands.length > MAX_COMMANDS) errors.push(issue('SRC', 1, `En fazla ${MAX_COMMANDS} komut desteklenir`))
  for (const command of commands) for (const target of command.targets ?? []) {
    if (!points.has(target)) errors.push(issue('SRC', command.line, `DAT içinde ${target} noktası yok`))
  }
  return { schemaVersion: 1, mode: 'simulation', valid: errors.length === 0, errors,
    ast: { name, points: [...points].map(([id, data]) => ({ id, ...data })), commands } }
}

function previewKrl(value) {
  const analysis = analyzeKrl(value)
  if (!analysis.valid) return { ...analysis, trace: [] }
  let simTimeNs = 0
  const trace = analysis.ast.commands.map(command => {
    if (command.type === 'WAIT') simTimeNs += Math.round(command.seconds * 1e9)
    return { ...command, simTimeNs, physicalMotion: false }
  })
  return { ...analysis, trace, caveat: 'Sembolik sanal iz. Hareket süresi, yörünge ve fizik hesaplanmaz.' }
}

module.exports = { analyzeKrl, previewKrl, validName, MAX_CHARS }
