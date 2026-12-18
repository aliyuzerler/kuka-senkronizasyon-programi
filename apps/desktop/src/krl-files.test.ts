import { describe, it, expect } from 'vitest'
import { decodeKrlFile } from './krl-files'

describe('KRL file decoding', () => {
  it('reads UTF-8 BOM and CRLF without changing content after decode', () => {
    const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('DEF CELL()\r\n; ş\r\nEND')])
    expect(decodeKrlFile('cell.src', bytes.buffer, 'utf-8')).toEqual({ name: 'CELL', kind: 'src', text: 'DEF CELL()\r\n; ş\r\nEND' })
  })
  it('requires explicit Windows-1252 decoding and rejects invalid UTF-8', () => {
    const bytes = Uint8Array.from([0x44, 0x45, 0x46, 0x44, 0x41, 0x54, 0x20, 0x43, 0x45, 0x4c, 0x4c, 0x0a, 0x3b, 0x20, 0xe4])
    expect(() => decodeKrlFile('CELL.DAT', bytes.buffer, 'utf-8')).toThrow()
    expect(decodeKrlFile('CELL.DAT', bytes.buffer, 'windows-1252').text).toContain('ä')
  })
  it('rejects unpaired names and binary content', () => {
    expect(() => decodeKrlFile('bad.txt', new ArrayBuffer(0), 'utf-8')).toThrow()
    expect(() => decodeKrlFile('CELL.src', Uint8Array.from([0]).buffer, 'utf-8')).toThrow()
  })
})
