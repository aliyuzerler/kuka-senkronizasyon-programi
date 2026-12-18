import { describe, it, expect } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const { projectScenario, analyzeTelemetry, validSample } = require('../telemetry.cjs')
const { openMetadata, saveTelemetrySession, getTelemetrySession, listTelemetrySessions, saveCatalogItem, listCatalogItems } = require('../metadata.cjs')
const initSqlJs = require('sql.js')

function sample(sequence: number, receiveTimeNs = sequence * 100_000_000) {
  return { schemaVersion: 1, source: 'simulation', mode: 'simulation', robotId: 'R01', sequence,
    adapterSequence: sequence, sampleTimeNs: sequence * 100_000_000, receiveTimeNs,
    stage: 'first_tick', state: 'running', quality: 'good', jointRad: null, tcpPose: null,
    io: null, controllerMode: null, alarms: [] }
}

describe('versioned virtual telemetry', () => {
  it('projects 1, 3 and 6 virtual snapshots without inventing axes, TCP or I/O', () => {
    for (const count of [1, 3, 6]) {
      const robots = Array.from({ length: count }, (_, index) => ({ id: `R0${index + 1}`, source: 'simulation', state: 'running', quality: 'good', sequence: 1, simTimeNs: 100_000_000 }))
      const scenario = { schemaVersion: 1, mode: 'simulation', robotCount: count, fault: 'none',
        timeline: [{ stage: 'first_tick', simTimeNs: 100_000_000, robots }] }
      const projected = projectScenario(scenario)
      expect(projected).toHaveLength(count)
      expect(projected.every((s: { jointRad: unknown; tcpPose: unknown; io: unknown; controllerMode: unknown; source: string }) =>
        s.jointRad === null && s.tcpPose === null && s.io === null && s.controllerMode === null && s.source === 'simulation')).toBe(true)
      expect(analyzeTelemetry(projected).diagnostics).toEqual([])
    }
  })
  it('separates missing, out-of-order, duplicate, delayed and receive-time regression', () => {
    const records = [sample(1), sample(3, 600_000_000), sample(2, 700_000_000), sample(3, 650_000_000)]
    const result = analyzeTelemetry(records)
    expect(result.diagnostics.map((d: { kind: string }) => d.kind)).toEqual([
      'missing', 'delayed', 'out_of_order', 'delayed', 'duplicate', 'receive_time_regression', 'delayed'
    ])
    expect(result.diagnostics[0]).toMatchObject({ firstSequence: 2, lastSequence: 2 })
    expect(result.diagnostics[1]).toMatchObject({ delayNs: 300_000_000 })
  })
  it('preserves source quality as a separate diagnostic and rejects malformed samples', () => {
    const stale = { ...sample(1), quality: 'stale' }
    expect(analyzeTelemetry([stale]).diagnostics).toMatchObject([{ kind: 'quality', quality: 'stale' }])
    expect(() => validSample({ ...sample(1), jointRad: [1, 2, 3] })).toThrow()
    expect(() => validSample({ ...sample(1), robotId: 'R07' })).toThrow()
    expect(() => validSample({ ...sample(1), extra: true })).toThrow()
  })
  it('replays exactly saved records, preserves schema 4 data and detects tampering', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mrs-telemetry-'))
    const file = join(directory, 'metadata.sqlite')
    try {
      await openMetadata(file)
      await saveCatalogItem(file,
        { label: 'OLD_BACKUP', slot: 'R01', controllerFamily: 'unknown', kssVersion: '', expectedSha256: '', textEncoding: 'utf-8' },
        { schemaVersion: 1, kind: 'image', filename: 'old.img', sizeBytes: 5, sha256: 'a'.repeat(64), expectedHashVerified: false,
          manifest: { schemaVersion: 1, entries: [], madaFields: [], warnings: [] } })
      const SQL = await initSqlJs({ locateFile: (name: string) => require.resolve('sql.js/dist/' + name) })
      const old = new SQL.Database(readFileSync(file))
      old.run("UPDATE metadata SET value='4' WHERE key='schemaVersion'")
      writeFileSync(file, Buffer.from(old.export()))
      old.close()
      await openMetadata(file)
      expect((await listCatalogItems(file))[0].label).toBe('OLD_BACKUP')
      const records = [sample(1), sample(2)]
      const saved = await saveTelemetrySession(file, { robotCount: 1, fault: 'none', samples: records })
      await openMetadata(file)
      expect((await listTelemetrySessions(file))[0]).toMatchObject({ id: saved.id, sampleCount: 2 })
      const replay = await getTelemetrySession(file, saved.id)
      expect(replay.samples).toEqual(records)
      expect(replay.sha256).toBe(saved.sha256)
      const corrupted = new SQL.Database(readFileSync(file))
      corrupted.run('UPDATE telemetry_sessions SET records_json=? WHERE id=?', ['[]', saved.id])
      writeFileSync(file, Buffer.from(corrupted.export()))
      corrupted.close()
      await expect(getTelemetrySession(file, saved.id)).rejects.toThrow('SHA-256 mismatch')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
})
