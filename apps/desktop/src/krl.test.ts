import { describe, it, expect } from 'vitest'
const { analyzeKrl, previewKrl } = require('../krl.cjs')
const dat = 'DEFDAT CELL\nDECL E6POS P1={X 0,Y 1,Z 2,A 3,B 4,C 5}\nDECL E6POS P2={X 2,Y 3,Z 4,A 0,B 0,C 0}\nENDDAT'
const src = 'DEF CELL()\nPTP P1\nLIN P2\nCIRC P1, P2\nWAIT SEC 0.25\nEND'

describe('restricted KRL analysis and symbolic preview', () => {
  it('pairs SRC/DAT, returns an AST and advances only WAIT virtual time', () => {
    const result = previewKrl({ name: 'CELL', src, dat })
    expect(result.valid).toBe(true)
    expect(result.ast.points.map((point: { id: string }) => point.id)).toEqual(['P1', 'P2'])
    expect(result.ast.commands.map((command: { type: string }) => command.type)).toEqual(['PTP', 'LIN', 'CIRC', 'WAIT'])
    expect(result.trace.map((item: { simTimeNs: number }) => item.simTimeNs)).toEqual([0, 0, 0, 250_000_000])
    expect(result.trace.every((item: { physicalMotion: boolean }) => item.physicalMotion === false)).toBe(true)
    expect(previewKrl({ name: 'CELL', src, dat })).toEqual(result)
  })
  it('rejects mismatched names, missing or duplicate points and unsupported motion', () => {
    expect(analyzeKrl({ name: 'CELL', src: src.replace('DEF CELL', 'DEF OTHER'), dat }).errors.some((e: { message: string }) => e.message.includes('eşleşmiyor'))).toBe(true)
    expect(analyzeKrl({ name: 'CELL', src, dat: dat.replace('DEFDAT CELL', 'DEFDAT OTHER') }).valid).toBe(false)
    expect(analyzeKrl({ name: 'CELL', src, dat: dat.replace('DECL E6POS P2=', 'DECL E6POS P1=') }).errors.some((e: { message: string }) => e.message.includes('Tekrarlanan'))).toBe(true)
    expect(analyzeKrl({ name: 'CELL', src: src.replace('P2', 'P3'), dat }).errors.some((e: { message: string }) => e.message.includes('P3'))).toBe(true)
    const unsupported = previewKrl({ name: 'CELL', src: src.replace('PTP P1', 'PTP {X 100}'), dat })
    expect(unsupported.valid).toBe(false)
    expect(unsupported.trace).toEqual([])
    expect(analyzeKrl({ name: 'CELL', src: src.replace('LIN P2', '$VEL.CP = 0.2'), dat }).valid).toBe(false)
  })
  it('rejects malformed WAIT and oversized or executable-shaped requests', () => {
    expect(analyzeKrl({ name: 'CELL', src: src.replace('0.25', '-1'), dat }).valid).toBe(false)
    expect(analyzeKrl({ name: 'CELL', src: src.replace('0.25', '3601'), dat }).valid).toBe(false)
    expect(() => analyzeKrl({ name: 'CELL', src: 'x'.repeat(100_001), dat })).toThrow()
    expect(() => analyzeKrl({ name: 'CELL', src, dat, command: 'move' })).toThrow()
  })
})
