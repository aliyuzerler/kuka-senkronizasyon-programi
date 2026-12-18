import { describe, it, expect } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const { openMetadata, loadNetworkProfiles, saveNetworkProfile } = require('../metadata.cjs')
const { blankProfile } = require('../network-config.cjs')
const initSqlJs = require('sql.js')

describe('SQLite metadata', () => {
  it('creates a versioned SQLite file and reopens it', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-metadata-'))
    const db = join(directory, 'metadata.sqlite')
    try {
      expect(await openMetadata(db)).toBe('ready')
      expect(readFileSync(db).subarray(0, 16).toString()).toBe('SQLite format 3\0')
      expect(await openMetadata(db)).toBe('ready')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('rejects a database with a different schema version', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-metadata-'))
    const file = join(directory, 'metadata.sqlite')
    try {
      await openMetadata(file)
      const SQL = await initSqlJs({ locateFile: (name: string) => require.resolve('sql.js/dist/' + name) })
      const db = new SQL.Database(readFileSync(file))
      db.run("UPDATE metadata SET value = '6' WHERE key = 'schemaVersion'")
      require('node:fs').writeFileSync(file, Buffer.from(db.export()))
      db.close()
      await expect(openMetadata(file)).rejects.toThrow('Unsupported metadata schema')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('migrates a version 1 file and persists six unverified network slots', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-network-'))
    const file = join(directory, 'metadata.sqlite')
    try {
      const SQL = await initSqlJs({ locateFile: (name: string) => require.resolve('sql.js/dist/' + name) })
      const old = new SQL.Database()
      old.run('CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
      old.run("INSERT INTO metadata VALUES ('schemaVersion','1')")
      require('node:fs').writeFileSync(file, Buffer.from(old.export()))
      old.close()
      expect(await openMetadata(file)).toBe('ready')
      expect((await loadNetworkProfiles(file)).length).toBe(6)
      const saved = { ...blankProfile('R06'), switchPort: '1/6', ipAddress: '192.168.10.6', tcpPort: 7000, tcpService: 'documented-service' }
      await saveNetworkProfile(file, saved)
      expect((await loadNetworkProfiles(file))[5]).toEqual(saved)
      expect(() => require('../network-config.cjs').validateProfile({ ...saved, robotId: 'R07' })).toThrow()
      expect(() => require('../network-config.cjs').validateProfile({ ...saved, verified: true })).toThrow()
      expect(() => require('../network-config.cjs').validateProfile({ ...saved, ipAddress: 'not-an-ip' })).toThrow()
      expect(() => require('../network-config.cjs').validateProfile({ ...saved, tcpPort: 70000 })).toThrow()
      const current = new SQL.Database(readFileSync(file))
      expect(current.exec("SELECT value FROM metadata WHERE key='schemaVersion'")[0].values[0][0]).toBe('5')
      current.close()
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})

describe('KRL revision persistence', () => {
  const src = 'DEF CELL()\nPTP P1\nEND'
  const dat = 'DEFDAT CELL\nDECL E6POS P1={X 0,Y 0,Z 0,A 0,B 0,C 0}\nENDDAT'
  it('migrates a version 2 database and keeps immutable history across reopen', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-krl-'))
    const file = join(directory, 'metadata.sqlite')
    const { listKrlDocuments, listKrlRevisions, getKrlRevision, saveKrlRevision } = require('../metadata.cjs')
    try {
      const SQL = await initSqlJs({ locateFile: (name: string) => require.resolve('sql.js/dist/' + name) })
      const old = new SQL.Database()
      old.run('CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
      old.run("INSERT INTO metadata VALUES ('schemaVersion','2')")
      require('node:fs').writeFileSync(file, Buffer.from(old.export()))
      old.close()
      await openMetadata(file)
      const first = await saveKrlRevision(file, { name: 'CELL', src, dat, expectedVersion: 0 })
      expect(first.version).toBe(1)
      const second = await saveKrlRevision(file, { name: 'CELL', src: src.replace('PTP', 'LIN'), dat, expectedVersion: 1 })
      expect(second.version).toBe(2)
      await expect(saveKrlRevision(file, { name: 'CELL', src, dat, expectedVersion: 1 })).rejects.toThrow('conflict')
      await expect(saveKrlRevision(file, { name: 'CELL', src: 'DEF CELL()\nHALT\nEND', dat, expectedVersion: 2 })).rejects.toThrow('validation')
      await openMetadata(file)
      expect((await listKrlDocuments(file))[0].version).toBe(2)
      expect((await listKrlRevisions(file, 'CELL')).map((r: { version: number }) => r.version)).toEqual([2, 1])
      expect((await getKrlRevision(file, 'CELL', 1)).src).toBe(src)
      const restored = await saveKrlRevision(file, { name: 'CELL', src: first.src, dat: first.dat, expectedVersion: 2 })
      expect(restored.version).toBe(3)
      expect((await getKrlRevision(file, 'CELL', 2)).src).toBe(second.src)
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('preserves an existing phase 04 revision when migrating schema 3 to 4', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-krl-upgrade-'))
    const file = join(directory, 'metadata.sqlite')
    try {
      await openMetadata(file)
      const { saveKrlRevision, getKrlRevision, listCatalogItems } = require('../metadata.cjs')
      await saveKrlRevision(file, { name: 'CELL', src, dat, expectedVersion: 0 })
      const SQL = await initSqlJs({ locateFile: (name: string) => require.resolve('sql.js/dist/' + name) })
      const prior = new SQL.Database(readFileSync(file))
      prior.run("UPDATE metadata SET value='3' WHERE key='schemaVersion'")
      require('node:fs').writeFileSync(file, Buffer.from(prior.export()))
      prior.close()
      await openMetadata(file)
      expect((await getKrlRevision(file, 'CELL', 1)).src).toBe(src)
      expect(await listCatalogItems(file)).toEqual([])
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})
