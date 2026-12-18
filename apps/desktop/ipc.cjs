const CHANNEL = 'studio:status:v1'
const SCENARIO_CHANNEL = 'studio:scenario:v1'
const NETWORK_GET_CHANNEL = 'studio:network:get:v1'
const NETWORK_SAVE_CHANNEL = 'studio:network:save:v1'
const TCP_PROBE_CHANNEL = 'studio:tcp-probe:v1'
const KRL_CHANNELS = Object.freeze({ list: 'studio:krl:list:v1', versions: 'studio:krl:versions:v1', get: 'studio:krl:get:v1', save: 'studio:krl:save:v1', preview: 'studio:krl:preview:v1' })
const CATALOG_CHANNELS = Object.freeze({ list: 'studio:catalog:list:v1', import: 'studio:catalog:import:v1', compare: 'studio:catalog:compare:v1' })
const TELEMETRY_CHANNELS = Object.freeze({ list: 'studio:telemetry:list:v1', record: 'studio:telemetry:record:v1', get: 'studio:telemetry:get:v1' })
const KINEMATICS_CHANNEL = 'studio:kinematics:reference:v1'
const PHYSICS_CHANNEL = 'studio:physics:fixture:v1'
const REFERENCE_TRACE_CHANNEL = 'studio:reference-trace:get:v1'
const NETWORK_EXPERIMENT_CHANNEL = 'studio:network-experiment:run:v1'
const COORDINATION_CHANNEL = 'studio:coordination:run:v1'
const TRAJECTORY_CHANNEL = 'studio:trajectory:run:v1'
const PART_GEOMETRY_CHANNEL = 'studio:part-geometry:run:v1'
const GRIP_CHANNEL = 'studio:grip:run:v1'
const COLLISION_CHANNEL = 'studio:collision:run:v1'
const RESILIENCE_CHANNEL = 'studio:resilience:run:v1'
const PERFORMANCE_CHANNEL = 'studio:performance:run:v1'
const FEASIBILITY_CHANNEL = 'studio:feasibility:assess:v1'
function validSender(event, mainWindow, expectedUrl) {
  return Boolean(mainWindow && event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame && event.senderFrame.url === expectedUrl)
}
function registerStatus(ipcMain, getWindow, expectedUrl, getStatus) {
  ipcMain.handle(CHANNEL, async (event, ...args) => {
    if (!validSender(event, getWindow(), expectedUrl) || args.length !== 0) throw new Error('IPC request rejected')
    return getStatus()
  })
}
function registerScenario(ipcMain, getWindow, expectedUrl, runScenario) {
  ipcMain.handle(SCENARIO_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length !== 0 ||
        !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).length !== 2 ||
        !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
        !['none', 'disconnect', 'stale', 'reconnect'].includes(request.fault)) throw new Error('IPC request rejected')
    return runScenario(request.robotCount, request.fault)
  })
}
function registerNetwork(ipcMain, getWindow, expectedUrl, load, save, probe) {
  ipcMain.handle(NETWORK_GET_CHANNEL, async (event, ...args) => {
    if (!validSender(event, getWindow(), expectedUrl) || args.length !== 0) throw new Error('IPC request rejected')
    return load()
  })
  ipcMain.handle(NETWORK_SAVE_CHANNEL, async (event, profile, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length !== 0) throw new Error('IPC request rejected')
    return save(profile)
  })
  ipcMain.handle(TCP_PROBE_CHANNEL, async (event, robotId, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length !== 0 || typeof robotId !== 'string' || !/^R0[1-6]$/.test(robotId)) throw new Error('IPC request rejected')
    return probe(robotId)
  })
}
function registerKrl(ipcMain, getWindow, expectedUrl, service) {
  const trusted = event => validSender(event, getWindow(), expectedUrl)
  ipcMain.handle(KRL_CHANNELS.list, async (event, ...args) => {
    if (!trusted(event) || args.length) throw new Error('IPC request rejected')
    return service.list()
  })
  ipcMain.handle(KRL_CHANNELS.versions, async (event, name, ...extra) => {
    if (!trusted(event) || extra.length || typeof name !== 'string' || !/^[A-Z][A-Z0-9_]{0,23}$/.test(name)) throw new Error('IPC request rejected')
    return service.versions(name)
  })
  ipcMain.handle(KRL_CHANNELS.get, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'name,version' || !/^[A-Z][A-Z0-9_]{0,23}$/.test(request.name) ||
        !Number.isInteger(request.version) || request.version < 1) throw new Error('IPC request rejected')
    return service.get(request.name, request.version)
  })
  ipcMain.handle(KRL_CHANNELS.save, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'dat,expectedVersion,name,src' ||
        !/^[A-Z][A-Z0-9_]{0,23}$/.test(request.name) || !Number.isInteger(request.expectedVersion) || request.expectedVersion < 0 ||
        typeof request.src !== 'string' || typeof request.dat !== 'string' || request.src.length > 100_000 || request.dat.length > 100_000) throw new Error('IPC request rejected')
    return service.save(request)
  })
  ipcMain.handle(KRL_CHANNELS.preview, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'dat,name,src' ||
        !/^[A-Z][A-Z0-9_]{0,23}$/.test(request.name) || typeof request.src !== 'string' || typeof request.dat !== 'string' ||
        request.src.length > 100_000 || request.dat.length > 100_000) throw new Error('IPC request rejected')
    return service.preview(request)
  })
}
function registerCatalog(ipcMain, getWindow, expectedUrl, service) {
  const { validateCatalogRequest } = require('./metadata.cjs')
  const trusted = event => validSender(event, getWindow(), expectedUrl)
  ipcMain.handle(CATALOG_CHANNELS.list, async (event, ...args) => {
    if (!trusted(event) || args.length) throw new Error('IPC request rejected')
    return service.list()
  })
  ipcMain.handle(CATALOG_CHANNELS.import, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'kind,profile' || !['archive', 'image'].includes(request.kind)) throw new Error('IPC request rejected')
    try { validateCatalogRequest(request.profile) } catch { throw new Error('IPC request rejected') }
    return service.import(request.kind, request.profile)
  })
  ipcMain.handle(CATALOG_CHANNELS.compare, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'leftId,rightId' ||
        !/^[a-f0-9-]{36}$/.test(request.leftId) || !/^[a-f0-9-]{36}$/.test(request.rightId) ||
        request.leftId === request.rightId) throw new Error('IPC request rejected')
    return service.compare(request.leftId, request.rightId)
  })
}
function registerTelemetry(ipcMain, getWindow, expectedUrl, service) {
  const trusted = event => validSender(event, getWindow(), expectedUrl)
  ipcMain.handle(TELEMETRY_CHANNELS.list, async (event, ...args) => {
    if (!trusted(event) || args.length) throw new Error('IPC request rejected')
    return service.list()
  })
  ipcMain.handle(TELEMETRY_CHANNELS.record, async (event, request, ...extra) => {
    if (!trusted(event) || extra.length || !request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).sort().join(',') !== 'fault,robotCount' ||
        !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
        !['none', 'disconnect', 'stale', 'reconnect'].includes(request.fault)) throw new Error('IPC request rejected')
    return service.record(request.robotCount, request.fault)
  })
  ipcMain.handle(TELEMETRY_CHANNELS.get, async (event, id, ...extra) => {
    if (!trusted(event) || extra.length || typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('IPC request rejected')
    return service.get(id)
  })
}
function registerKinematics(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(KINEMATICS_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./kinematics.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerPhysics(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(PHYSICS_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./physics.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerReferenceTrace(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(REFERENCE_TRACE_CHANNEL, async (event, ...args) => {
    if (!validSender(event, getWindow(), expectedUrl) || args.length) throw new Error('IPC request rejected')
    return service()
  })
}
function registerNetworkExperiment(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(NETWORK_EXPERIMENT_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./network-sim.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerCoordination(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(COORDINATION_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./coordination.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerTrajectory(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(TRAJECTORY_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./trajectory.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerPartGeometry(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(PART_GEOMETRY_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./part-geometry.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerGrip(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(GRIP_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./grip.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerCollision(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(COLLISION_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./collision.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerResilience(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(RESILIENCE_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./resilience.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerPerformance(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(PERFORMANCE_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./performance.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
function registerFeasibility(ipcMain, getWindow, expectedUrl, service) {
  ipcMain.handle(FEASIBILITY_CHANNEL, async (event, request, ...extra) => {
    if (!validSender(event, getWindow(), expectedUrl) || extra.length) throw new Error('IPC request rejected')
    try { require('./feasibility.cjs').validate(request) } catch { throw new Error('IPC request rejected') }
    return service(request)
  })
}
module.exports = { CHANNEL, SCENARIO_CHANNEL, NETWORK_GET_CHANNEL, NETWORK_SAVE_CHANNEL, TCP_PROBE_CHANNEL, KRL_CHANNELS, CATALOG_CHANNELS, TELEMETRY_CHANNELS, KINEMATICS_CHANNEL, PHYSICS_CHANNEL, REFERENCE_TRACE_CHANNEL, NETWORK_EXPERIMENT_CHANNEL, COORDINATION_CHANNEL, TRAJECTORY_CHANNEL, PART_GEOMETRY_CHANNEL, GRIP_CHANNEL, COLLISION_CHANNEL, RESILIENCE_CHANNEL, PERFORMANCE_CHANNEL, FEASIBILITY_CHANNEL, validSender, registerStatus, registerScenario, registerNetwork, registerKrl, registerCatalog, registerTelemetry, registerKinematics, registerPhysics, registerReferenceTrace, registerNetworkExperiment, registerCoordination, registerTrajectory, registerPartGeometry, registerGrip, registerCollision, registerResilience, registerPerformance, registerFeasibility }
