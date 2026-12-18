export type KrlEncoding = 'utf-8' | 'windows-1252'

export function decodeKrlFile(name: string, bytes: ArrayBuffer, encoding: KrlEncoding) {
  if (bytes.byteLength > 100_000) throw new Error('Dosya 100 KB sınırını aşıyor')
  const match = name.match(/^([A-Za-z][A-Za-z0-9_]{0,23})\.(src|dat)$/i)
  if (!match) throw new Error('Dosya adı NAME.SRC veya NAME.DAT olmalı')
  const value = new TextDecoder(encoding, { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  if (value.includes('\0')) throw new Error('İkili dosya kabul edilmiyor')
  return { name: match[1].toUpperCase(), kind: match[2].toLowerCase() as 'src' | 'dat', text: value }
}
