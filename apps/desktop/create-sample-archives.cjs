const fs = require('node:fs')
const path = require('node:path')
const { once } = require('node:events')
const yazl = require('yazl')

const target = path.resolve(__dirname, '..', '..', 'scenarios', 'archive')
fs.mkdirSync(target, { recursive: true })

async function build(name, value) {
  const zip = new yazl.ZipFile()
  zip.addBuffer(Buffer.from(`DECL INT UNKNOWN_TEST_FIELD = ${value}\n`), 'MADA/CONFIG.DAT')
  zip.addBuffer(Buffer.from('Synthetic test archive. Not a KUKA backup.\n'), 'README.txt')
  const output = fs.createWriteStream(path.join(target, name))
  zip.outputStream.pipe(output)
  zip.end()
  await once(output, 'close')
}

;(async () => {
  await build('DEMO-V1.zip', 12)
  await build('DEMO-V2.zip', 13)
  fs.writeFileSync(path.join(target, 'TEST-IMAGE.bin'), Buffer.from([0, 1, 2, 3, 4]))
})().catch(error => { console.error(error); process.exitCode = 1 })
