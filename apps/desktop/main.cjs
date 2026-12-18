const { app, BrowserWindow, ipcMain, session, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { spawn } = require('node:child_process')
const { registerStatus, registerScenario, registerNetwork, registerKrl, registerCatalog, registerTelemetry, registerKinematics, registerPhysics, registerReferenceTrace, registerNetworkExperiment, registerCoordination, registerTrajectory, registerPartGeometry, registerGrip, registerCollision, registerResilience, registerPerformance, registerFeasibility } = require('./ipc.cjs')
const { openMetadata, loadNetworkProfiles, saveNetworkProfile, listKrlDocuments, listKrlRevisions, getKrlRevision, saveKrlRevision, validateCatalogRequest, listCatalogItems, getCatalogItem, saveCatalogItem, saveTelemetrySession, listTelemetrySessions, getTelemetrySession } = require('./metadata.cjs')
const { probeTcpReadOnly } = require('./transports.cjs')
const { previewKrl } = require('./krl.cjs')
const { inspectZip, inspectImage, compareCatalogItems } = require('./catalog.cjs')
const { projectScenario } = require('./telemetry.cjs')
const { runReferenceKinematics } = require('./kinematics.cjs')
const { runPhysicsFixture } = require('./physics.cjs')
const { loadReferenceJointTrace } = require('./reference-trace.cjs')
const { runNetworkExperiment } = require('./network-sim.cjs')
const { runCoordination } = require('./coordination.cjs')
const { runTrajectory } = require('./trajectory.cjs')
const { runPartGeometry } = require('./part-geometry.cjs')
const { runGrip } = require('./grip.cjs')
const { runCollision } = require('./collision.cjs')
const { runResilience } = require('./resilience.cjs')
const { runPerformance } = require('./performance.cjs')
const { assess: assessFeasibility } = require('./feasibility.cjs')

if (process.env.MRS_TEST_USER_DATA) app.setPath('userData', process.env.MRS_TEST_USER_DATA)

let win
let databaseState = 'unavailable'
let metadataWriteQueue = Promise.resolve()
const htmlPath = path.join(__dirname, 'dist', 'index.html')
const expectedUrl = pathToFileURL(htmlPath).href

function probeCore() {
  const binary = path.resolve(__dirname, '..', '..', 'core', 'build-ninja', process.platform === 'win32' ? 'mrs_core.exe' : 'mrs_core')
  return new Promise(resolve => {
    if (!fs.existsSync(binary)) return resolve({ core: 'unavailable', coreDetail: 'C++ çekirdeği derlenmedi' })
    const child = spawn(binary, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const finish = value => { if (!settled) { settled = true; clearTimeout(timer); resolve(value) } }
    const timer = setTimeout(() => { child.kill(); finish({ core: 'unavailable', coreDetail: 'Çekirdek zaman aşımı' }) }, 2000)
    child.on('error', e => finish({ core: 'unavailable', coreDetail: e.message }))
    child.stdout.on('data', chunk => { output += chunk.toString(); if (output.length > 4096) child.kill() })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0 || reply.schemaVersion !== 1 || reply.status !== 'ready' || reply.mode !== 'simulation') throw new Error('Invalid core reply')
        finish({ core: 'ready', coreDetail: 'C++ çekirdeği yanıt verdi' })
      } catch (e) { finish({ core: 'unavailable', coreDetail: String(e.message || e) }) }
    })
    child.stdin.end('{"schemaVersion":1,"command":"health"}\n')
  })
}

function runScenario(robotCount, fault) {
  const binary = path.resolve(__dirname, '..', '..', 'core', 'build-ninja', process.platform === 'win32' ? 'mrs_core.exe' : 'mrs_core')
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(binary)) return reject(new Error('C++ çekirdeği derlenmedi'))
    const child = spawn(binary, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
    const timer = setTimeout(() => { child.kill(); finish(new Error('Çekirdek zaman aşımı')) }, 5000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 1_000_000) { child.kill(); finish(new Error('Çekirdek yanıtı çok büyük')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0 || reply.schemaVersion !== 1 || reply.mode !== 'simulation' ||
            reply.robotCount !== robotCount || reply.fault !== fault || !Array.isArray(reply.timeline) ||
            reply.timeline.length < 7 || reply.timeline.some(step => !Array.isArray(step.robots) || step.robots.length !== robotCount)) {
          throw new Error('Geçersiz çekirdek yanıtı')
        }
        finish(null, reply)
      } catch (e) { finish(e) }
    })
    child.stdin.end(JSON.stringify({ schemaVersion: 1, command: 'scenario', robotCount, fault }) + '\n')
  })
}

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath('userData'), 'metadata.sqlite')
  try { databaseState = await openMetadata(dbPath) } catch (e) { console.error('Metadata error:', e) }
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
  registerStatus(ipcMain, () => win, expectedUrl, async () => ({ schemaVersion: 1, metadataSchemaVersion: 5, mode: 'simulation', database: databaseState, ...(await probeCore()) }))
  registerScenario(ipcMain, () => win, expectedUrl, runScenario)
  registerNetwork(ipcMain, () => win, expectedUrl,
    () => loadNetworkProfiles(dbPath),
    profile => {
      const next = metadataWriteQueue.then(() => saveNetworkProfile(dbPath, profile))
      metadataWriteQueue = next.catch(() => {})
      return next
    },
    async robotId => {
      const profile = (await loadNetworkProfiles(dbPath)).find(item => item.robotId === robotId)
      if (!profile?.ipAddress || !profile.tcpPort) throw new Error('TCP adresi ve portu kayıtlı değil')
      return probeTcpReadOnly({ host: profile.ipAddress, port: profile.tcpPort })
    })
  registerKrl(ipcMain, () => win, expectedUrl, {
    list: () => listKrlDocuments(dbPath),
    versions: name => listKrlRevisions(dbPath, name),
    get: (name, version) => getKrlRevision(dbPath, name, version),
    save: request => {
      const next = metadataWriteQueue.then(() => saveKrlRevision(dbPath, request))
      metadataWriteQueue = next.catch(() => {})
      return next
    },
    preview: previewKrl
  })
  registerCatalog(ipcMain, () => win, expectedUrl, {
    list: () => listCatalogItems(dbPath),
    import: async (kind, profile) => {
      validateCatalogRequest(profile)
      const picked = await dialog.showOpenDialog(win, { title: kind === 'archive' ? 'ZIP arşivi seçin' : 'Çevrimdışı imaj dosyası seçin',
        properties: ['openFile'], filters: kind === 'archive' ? [{ name: 'ZIP arşivi', extensions: ['zip'] }] : undefined })
      if (picked.canceled || picked.filePaths.length !== 1) return { cancelled: true }
      const inspected = kind === 'archive'
        ? await inspectZip(picked.filePaths[0], profile.expectedSha256, profile.textEncoding)
        : await inspectImage(picked.filePaths[0], profile.expectedSha256)
      const next = metadataWriteQueue.then(() => saveCatalogItem(dbPath, profile, inspected))
      metadataWriteQueue = next.catch(() => {})
      return next
    },
    compare: async (leftId, rightId) => compareCatalogItems(await getCatalogItem(dbPath, leftId), await getCatalogItem(dbPath, rightId))
  })
  registerTelemetry(ipcMain, () => win, expectedUrl, {
    list: () => listTelemetrySessions(dbPath),
    get: id => getTelemetrySession(dbPath, id),
    record: async (robotCount, fault) => {
      const scenario = await runScenario(robotCount, fault)
      const samples = projectScenario(scenario)
      const next = metadataWriteQueue.then(() => saveTelemetrySession(dbPath, { robotCount, fault, samples }))
      metadataWriteQueue = next.catch(() => {})
      return next
    }
  })
  registerKinematics(ipcMain, () => win, expectedUrl, runReferenceKinematics)
  registerPhysics(ipcMain, () => win, expectedUrl, runPhysicsFixture)
  registerReferenceTrace(ipcMain, () => win, expectedUrl, loadReferenceJointTrace)
  registerNetworkExperiment(ipcMain, () => win, expectedUrl, runNetworkExperiment)
  registerCoordination(ipcMain, () => win, expectedUrl, runCoordination)
  registerTrajectory(ipcMain, () => win, expectedUrl, runTrajectory)
  registerPartGeometry(ipcMain, () => win, expectedUrl, runPartGeometry)
  registerGrip(ipcMain, () => win, expectedUrl, runGrip)
  registerCollision(ipcMain, () => win, expectedUrl, runCollision)
  registerResilience(ipcMain, () => win, expectedUrl, runResilience)
  registerPerformance(ipcMain, () => win, expectedUrl, runPerformance)
  registerFeasibility(ipcMain, () => win, expectedUrl, async request => {
    const profiles = await loadNetworkProfiles(dbPath)
    return assessFeasibility(request, profiles.find(profile => profile.robotId === request.robotId))
  })
  win = new BrowserWindow({ width: 1120, height: 800, minWidth: 780, minHeight: 560,
    icon: path.resolve(__dirname, '..', '..', 'release', 'assets', 'robot-studio.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  await win.loadFile(htmlPath)
})
app.on('window-all-closed', () => app.quit())
