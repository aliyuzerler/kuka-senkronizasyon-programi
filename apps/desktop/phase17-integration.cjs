const { _electron: electron } = require('playwright')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createServer } = require('node:net')
const assert = require('node:assert/strict')

async function run() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrs-phase17-'))
  const server = createServer()
  let connections = 0
  server.on('connection', socket => { connections++; socket.destroy() })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  let app
  try {
    app = await electron.launch({ executablePath: require('electron'), args: ['.'], cwd: __dirname,
      env: { ...process.env, MRS_TEST_USER_DATA: dataDir } })
    const page = await app.firstWindow()
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    await page.waitForSelector('#robot-grid .pendant')
    const profiles = await page.evaluate(() => window.studio.getNetworkProfiles())
    assert.equal(profiles.length, 6)
    await page.evaluate(profile => window.studio.saveNetworkProfile(profile), {
      ...profiles[0], ipAddress: '127.0.0.1', tcpPort: address.port, tcpService: 'test-only'
    })
    await page.reload()
    await page.waitForSelector('#robot-grid .pendant')
    await page.locator('#tab-feasibility').click()
    assert.equal(await page.locator('.studio-view:visible').count(), 1)
    assert.equal(await page.locator('.feasibility-inventory article').count(), 6)
    assert.match(await page.locator('.feasibility-inventory').innerText(), /127\.0\.0\.1/)
    await page.getByRole('button', { name: 'Eksikleri değerlendir' }).click()
    await page.locator('.feasibility-result').waitFor()
    assert.match(await page.locator('.feasibility-result').innerText(), /Gerçek adaptör bloke/)
    assert.match(await page.locator('.feasibility-result').innerText(), /TCP port yoklaması: Kayıtlı IP\/port ile mümkün/)
    assert.equal(connections, 0)
    await page.locator('.feasibility-fields label').nth(1).locator('select').selectOption('KRC4')
    await page.locator('.feasibility-fields label').nth(2).locator('input').fill('8.6')
    await page.locator('.feasibility-fields label').nth(3).locator('input').fill('KUKA.PROFINET -/S')
    await page.locator('.feasibility-fields label').nth(4).locator('input').fill('5.0')
    await page.locator('.feasibility-fields label').nth(5).locator('input').fill('test fixture')
    await page.locator('.feasibility-fields label').nth(6).locator('input').fill('test fixture')
    await page.getByRole('button', { name: 'Eksikleri değerlendir' }).click()
    await page.locator('.feasibility-result').waitFor()
    assert.match(await page.locator('.feasibility-result').innerText(), /KUKA.PROFINET -\/S 5.0/)
    assert.match(await page.locator('.feasibility-result').innerText(), /Robot yazma\/hareket: kapalı/)
    assert.equal(connections, 0)
    const request = { schemaVersion: 1, robotId: 'R01', controllerFamily: 'KRC4', kssVersion: '8.6', optionPackage: 'KUKA.PROFINET -/S', optionVersion: '5.0', protocolSpecRef: 'test fixture', engineerReviewRef: 'test fixture' }
    const result = await page.evaluate(value => window.studio.assessFeasibility(value), request)
    assert.equal(result.assessment, 'adapter_blocked')
    assert.equal(result.capabilities.motion, false)
    await assert.rejects(page.evaluate(value => window.studio.assessFeasibility(value), { ...request, robotId: 'R07' }))
    await assert.rejects(page.evaluate(value => window.studio.assessFeasibility(value), { ...request, command: 'move' }))
    assert.deepEqual(pageErrors, [])
    await page.screenshot({ path: path.resolve(__dirname, '..', '..', 'reports', 'FAZ-17-feasibility.png'), fullPage: true })
    console.log('PASS six slots, read-only feasibility UI and IPC, published example does not activate adapter, no TCP connection, R07/write rejection, no renderer errors')
  } finally {
    if (app) await app.close()
    await new Promise(resolve => server.close(resolve))
    const root = fs.realpathSync(os.tmpdir()) + path.sep
    const resolved = fs.realpathSync(dataDir)
    if (!resolved.startsWith(root)) throw new Error('Unexpected test directory')
    fs.rmSync(resolved, { recursive: true, force: true })
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
