const { _electron: electron } = require('../apps/desktop/node_modules/playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

async function run() {
  const root = path.resolve(process.argv[2] || '')
  if (!fs.existsSync(path.join(root, 'release-manifest.json'))) throw new Error('Installed manifest missing')
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'mrs-phase19-user-'))
  let app
  try {
    app = await electron.launch({ executablePath: path.join(root, 'runtime', 'electron', 'electron.exe'),
      args: [path.join(root, 'apps', 'desktop')], cwd: path.join(root, 'apps', 'desktop'),
      env: { ...process.env, MRS_TEST_USER_DATA: userData } })
    const page = await app.firstWindow()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.locator('#robot-grid .pendant').first().waitFor()
    assert.equal(await page.locator('#robot-grid .pendant').count(), 6)
    assert.match(await page.locator('header').innerText(), /SİMÜLASYON 0\.1\.0/)
    const status = await page.evaluate(() => window.studio.getStatus())
    assert.equal(status.mode, 'simulation')
    assert.equal(status.core, 'ready')
    assert.equal(status.database, 'ready')
    const scenario = await page.evaluate(() => window.studio.runScenario(6, 'none'))
    assert.equal(scenario.robotCount, 6)
    assert.equal(scenario.timeline.at(-1).robots.length, 6)
    const fk = await page.evaluate(() => window.studio.runReferenceKinematics({
      schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'fk', jointRadians: [0, 0, 0, 0, 0, 0]
    }))
    assert.equal(fk.mode, 'reference_simulation')
    assert(Math.abs(fk.baseToTool0.translationM[0] - 0.98) < 1e-10)
    const physics = await page.evaluate(() => window.studio.runPhysicsFixture({ schemaVersion: 1, command: 'drop_fixture', steps: 10 }))
    assert.equal(physics.frames.length, 11)
    assert.equal(physics.source, 'illustrative_physics_fixture')
    const feasibility = await page.evaluate(() => window.studio.assessFeasibility({
      schemaVersion: 1, robotId: 'R01', controllerFamily: 'unknown', kssVersion: '',
      optionPackage: '', optionVersion: '', protocolSpecRef: '', engineerReviewRef: ''
    }))
    assert.equal(feasibility.assessment, 'adapter_blocked')
    assert.equal(feasibility.capabilities.motion, false)
    assert.equal(feasibility.capabilities.robotWrite, false)
    assert.deepEqual(errors, [])
    await page.screenshot({ path: path.resolve(__dirname, '..', 'reports', 'FAZ-19-installed-demo.png') })
    console.log('PASS installed offline Electron: six virtual panels, C++ core, SQLite, Pinocchio FK, MuJoCo fixture, blocked real adapter, no renderer errors')
  } finally {
    if (app) await app.close()
    const tempRoot = fs.realpathSync(os.tmpdir()) + path.sep
    const resolved = fs.realpathSync(userData)
    if (!resolved.startsWith(tempRoot)) throw new Error('Unexpected test user-data directory')
    fs.rmSync(resolved, { recursive: true, force: true })
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
