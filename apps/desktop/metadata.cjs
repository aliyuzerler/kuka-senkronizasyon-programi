const fs = require('node:fs')
const initSqlJs = require('sql.js')
const { robotIds, blankProfile, validateProfile } = require('./network-config.cjs')
const { analyzeKrl, validName } = require('./krl.cjs')
const { randomUUID, createHash } = require('node:crypto')
const { analyzeTelemetry } = require('./telemetry.cjs')

const createNetworkTable = `CREATE TABLE IF NOT EXISTS network_profiles (
  robot_id TEXT PRIMARY KEY, switch_port TEXT NOT NULL, ip_address TEXT NOT NULL,
  tcp_port INTEGER, tcp_service TEXT NOT NULL, profinet_role TEXT NOT NULL,
  device_name TEXT NOT NULL, verified INTEGER NOT NULL CHECK(verified = 0))`

async function createDb(dbPath) {
  const SQL = await initSqlJs({ locateFile: file => require.resolve('sql.js/dist/' + file) })
  return fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database()
}

async function openMetadata(dbPath) {
  const db = await createDb(dbPath)
  try {
    db.run('CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    db.run("INSERT OR IGNORE INTO metadata (key, value) VALUES ('schemaVersion', '1')")
    const rows = db.exec("SELECT value FROM metadata WHERE key = 'schemaVersion'")
    const version = rows[0]?.values[0]?.[0]
    if (version !== '1' && version !== '2' && version !== '3' && version !== '4' && version !== '5') throw new Error('Unsupported metadata schema')
    db.run(createNetworkTable)
    db.run(`CREATE TABLE IF NOT EXISTS krl_revisions (
      name TEXT NOT NULL, version INTEGER NOT NULL, src TEXT NOT NULL, dat TEXT NOT NULL,
      saved_at TEXT NOT NULL, PRIMARY KEY(name, version))`)
    db.run(`CREATE TABLE IF NOT EXISTS artifact_catalog (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, revision INTEGER NOT NULL, kind TEXT NOT NULL,
      slot TEXT, controller_family TEXT NOT NULL, kss_version TEXT NOT NULL,
      filename TEXT NOT NULL, size_bytes INTEGER NOT NULL, sha256 TEXT NOT NULL,
      expected_hash_verified INTEGER NOT NULL, manifest_json TEXT NOT NULL, created_at TEXT NOT NULL,
      UNIQUE(label, revision))`)
    db.run(`CREATE TABLE IF NOT EXISTS telemetry_sessions (
      id TEXT PRIMARY KEY, created_at TEXT NOT NULL, robot_count INTEGER NOT NULL,
      fault TEXT NOT NULL, sample_count INTEGER NOT NULL, records_json TEXT NOT NULL,
      sha256 TEXT NOT NULL)`)
    if (version !== '5') db.run("UPDATE metadata SET value = '5' WHERE key = 'schemaVersion'")
    fs.writeFileSync(dbPath, Buffer.from(db.export()))
    return 'ready'
  } finally { db.close() }
}

async function saveTelemetrySession(dbPath, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'fault,robotCount,samples' ||
      !Number.isInteger(value.robotCount) || value.robotCount < 1 || value.robotCount > 6 ||
      !['none', 'disconnect', 'stale', 'reconnect'].includes(value.fault) ||
      !Array.isArray(value.samples) || value.samples.length < 1 || value.samples.length > 600) throw new Error('Invalid telemetry session')
  const analysis = analyzeTelemetry(value.samples)
  const recordsJson = JSON.stringify(value.samples)
  const sha256 = createHash('sha256').update(recordsJson).digest('hex')
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const db = await createDb(dbPath)
  try {
    db.run('INSERT INTO telemetry_sessions(id,created_at,robot_count,fault,sample_count,records_json,sha256) VALUES (?,?,?,?,?,?,?)',
      [id, createdAt, value.robotCount, value.fault, value.samples.length, recordsJson, sha256])
    fs.writeFileSync(dbPath, Buffer.from(db.export()))
    return { schemaVersion: 1, id, createdAt, robotCount: value.robotCount, fault: value.fault,
      sampleCount: value.samples.length, sha256, samples: value.samples, analysis }
  } finally { db.close() }
}

async function listTelemetrySessions(dbPath) {
  const db = await createDb(dbPath)
  try {
    return (db.exec('SELECT id,created_at,robot_count,fault,sample_count,sha256 FROM telemetry_sessions ORDER BY created_at DESC, rowid DESC')[0]?.values ?? [])
      .map(row => ({ schemaVersion: 1, id: row[0], createdAt: row[1], robotCount: row[2], fault: row[3], sampleCount: row[4], sha256: row[5] }))
  } finally { db.close() }
}

async function getTelemetrySession(dbPath, id) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid telemetry session ID')
  const db = await createDb(dbPath)
  try {
    const row = db.exec('SELECT id,created_at,robot_count,fault,sample_count,records_json,sha256 FROM telemetry_sessions WHERE id=?', [id])[0]?.values[0]
    if (!row) throw new Error('Telemetry session not found')
    const calculated = createHash('sha256').update(row[5]).digest('hex')
    if (calculated !== row[6]) throw new Error('Telemetry recording SHA-256 mismatch')
    const samples = JSON.parse(row[5])
    if (!Array.isArray(samples) || samples.length !== row[4]) throw new Error('Telemetry recording sample count mismatch')
    return { schemaVersion: 1, id: row[0], createdAt: row[1], robotCount: row[2], fault: row[3],
      sampleCount: row[4], sha256: row[6], samples, analysis: analyzeTelemetry(samples) }
  } finally { db.close() }
}

function validateCatalogRequest(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'controllerFamily,expectedSha256,kssVersion,label,slot,textEncoding' ||
      !validName(value.label) || ![null, 'R01', 'R02', 'R03', 'R04', 'R05', 'R06'].includes(value.slot) ||
      !['unknown', 'KRC2', 'KRC4'].includes(value.controllerFamily) ||
      typeof value.kssVersion !== 'string' || value.kssVersion.length > 40 ||
      typeof value.expectedSha256 !== 'string' || !/^$|^[a-fA-F0-9]{64}$/.test(value.expectedSha256) ||
      !['utf-8', 'windows-1252'].includes(value.textEncoding)) throw new Error('Invalid catalog request')
  return value
}

function catalogRow(row) {
  return { id: row[0], label: row[1], revision: row[2], kind: row[3], slot: row[4],
    controllerFamily: row[5], kssVersion: row[6], filename: row[7], sizeBytes: row[8],
    sha256: row[9], expectedHashVerified: row[10] === 1, manifest: JSON.parse(row[11]), createdAt: row[12] }
}
const catalogColumns = 'id,label,revision,kind,slot,controller_family,kss_version,filename,size_bytes,sha256,expected_hash_verified,manifest_json,created_at'

async function listCatalogItems(dbPath) {
  const db = await createDb(dbPath)
  try { return (db.exec(`SELECT ${catalogColumns} FROM artifact_catalog ORDER BY created_at DESC, rowid DESC`)[0]?.values ?? []).map(catalogRow) }
  finally { db.close() }
}

async function getCatalogItem(dbPath, id) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid catalog ID')
  const db = await createDb(dbPath)
  try {
    const row = db.exec(`SELECT ${catalogColumns} FROM artifact_catalog WHERE id=?`, [id])[0]?.values[0]
    if (!row) throw new Error('Catalog item not found')
    return catalogRow(row)
  } finally { db.close() }
}

async function saveCatalogItem(dbPath, request, inspected) {
  validateCatalogRequest(request)
  if (!inspected || inspected.schemaVersion !== 1 || !['archive', 'image'].includes(inspected.kind) ||
      !/^[a-f0-9]{64}$/.test(inspected.sha256)) throw new Error('Invalid inspected artifact')
  const db = await createDb(dbPath)
  try {
    const revision = (db.exec('SELECT MAX(revision) FROM artifact_catalog WHERE label=?', [request.label])[0]?.values[0][0] ?? 0) + 1
    const id = randomUUID()
    const createdAt = new Date().toISOString()
    db.run(`INSERT INTO artifact_catalog (${catalogColumns}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, request.label, revision, inspected.kind, request.slot, request.controllerFamily,
        request.kssVersion, inspected.filename, inspected.sizeBytes, inspected.sha256,
        inspected.expectedHashVerified ? 1 : 0, JSON.stringify(inspected.manifest), createdAt])
    fs.writeFileSync(dbPath, Buffer.from(db.export()))
    return { id, label: request.label, revision, kind: inspected.kind, slot: request.slot,
      controllerFamily: request.controllerFamily, kssVersion: request.kssVersion,
      filename: inspected.filename, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256,
      expectedHashVerified: inspected.expectedHashVerified, manifest: inspected.manifest, createdAt }
  } finally { db.close() }
}

async function listKrlDocuments(dbPath) {
  const db = await createDb(dbPath)
  try {
    return (db.exec(`SELECT r.name,r.version,r.saved_at FROM krl_revisions r
      INNER JOIN (SELECT name,MAX(version) AS latest FROM krl_revisions GROUP BY name) h
      ON r.name=h.name AND r.version=h.latest ORDER BY r.name`)[0]?.values ?? [])
      .map(row => ({ name: row[0], version: row[1], savedAt: row[2] }))
  } finally { db.close() }
}

async function getKrlRevision(dbPath, name, version) {
  if (!validName(name) || !Number.isInteger(version) || version < 1) throw new Error('Invalid KRL revision request')
  const db = await createDb(dbPath)
  try {
    const row = db.exec('SELECT name,version,src,dat,saved_at FROM krl_revisions WHERE name=? AND version=?', [name, version])[0]?.values[0]
    if (!row) throw new Error('KRL revision not found')
    return { name: row[0], version: row[1], src: row[2], dat: row[3], savedAt: row[4] }
  } finally { db.close() }
}

async function listKrlRevisions(dbPath, name) {
  if (!validName(name)) throw new Error('Invalid KRL name')
  const db = await createDb(dbPath)
  try {
    return (db.exec('SELECT version,saved_at FROM krl_revisions WHERE name=? ORDER BY version DESC', [name])[0]?.values ?? [])
      .map(row => ({ version: row[0], savedAt: row[1] }))
  } finally { db.close() }
}

async function saveKrlRevision(dbPath, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'dat,expectedVersion,name,src' ||
      !Number.isInteger(value.expectedVersion) || value.expectedVersion < 0) throw new Error('Invalid KRL save request')
  const { name, src, dat } = value
  const analysis = analyzeKrl({ name, src, dat })
  if (!analysis.valid) throw new Error('KRL validation failed: ' + JSON.stringify(analysis.errors))
  const db = await createDb(dbPath)
  try {
    const latest = db.exec('SELECT MAX(version) FROM krl_revisions WHERE name=?', [name])[0]?.values[0][0] ?? 0
    if (latest !== value.expectedVersion) throw new Error('KRL revision conflict')
    const version = latest + 1
    const savedAt = new Date().toISOString()
    db.run('INSERT INTO krl_revisions(name,version,src,dat,saved_at) VALUES (?,?,?,?,?)', [name, version, src, dat, savedAt])
    fs.writeFileSync(dbPath, Buffer.from(db.export()))
    return { name, version, src, dat, savedAt }
  } finally { db.close() }
}

async function loadNetworkProfiles(dbPath) {
  const db = await createDb(dbPath)
  try {
    const found = new Map()
    for (const row of db.exec('SELECT robot_id,switch_port,ip_address,tcp_port,tcp_service,profinet_role,device_name,verified FROM network_profiles')[0]?.values ?? []) {
      found.set(row[0], { robotId: row[0], switchPort: row[1], ipAddress: row[2], tcpPort: row[3], tcpService: row[4], profinetRole: row[5], deviceName: row[6], verified: row[7] === 1 })
    }
    return robotIds.map(id => found.get(id) ?? blankProfile(id))
  } finally { db.close() }
}

async function saveNetworkProfile(dbPath, value) {
  const profile = validateProfile(value)
  const db = await createDb(dbPath)
  try {
    db.run(`INSERT INTO network_profiles
      (robot_id,switch_port,ip_address,tcp_port,tcp_service,profinet_role,device_name,verified)
      VALUES (?,?,?,?,?,?,?,0)
      ON CONFLICT(robot_id) DO UPDATE SET switch_port=excluded.switch_port,
      ip_address=excluded.ip_address,tcp_port=excluded.tcp_port,tcp_service=excluded.tcp_service,
      profinet_role=excluded.profinet_role,device_name=excluded.device_name,verified=0`,
      [profile.robotId, profile.switchPort, profile.ipAddress, profile.tcpPort, profile.tcpService, profile.profinetRole, profile.deviceName])
    fs.writeFileSync(dbPath, Buffer.from(db.export()))
    return profile
  } finally { db.close() }
}

module.exports = { openMetadata, loadNetworkProfiles, saveNetworkProfile, listKrlDocuments, getKrlRevision, listKrlRevisions, saveKrlRevision, validateCatalogRequest, listCatalogItems, getCatalogItem, saveCatalogItem, saveTelemetrySession, listTelemetrySessions, getTelemetrySession }
