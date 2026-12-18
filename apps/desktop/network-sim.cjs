// Phase 09: a deterministic, offline message-delivery model. No sockets are opened.
const PROFILES = Object.freeze(['clean', 'delay', 'jitter', 'loss', 'drift', 'reorder', 'combined'])
const PACKETS_PER_ROBOT = 10
const PERIOD_NS = 10_000_000
const BASE_DELAY_NS = 2_000_000

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,profile,robotCount,schemaVersion,seed' ||
      request.schemaVersion !== 1 || request.command !== 'network_experiment' ||
      !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
      !Number.isInteger(request.seed) || request.seed < 0 || request.seed > 0xffffffff ||
      !PROFILES.includes(request.profile)) throw new Error('Network experiment request rejected')
  return request
}

function runNetworkExperiment(input) {
  const request = validate(input)
  let state = request.seed >>> 0
  const next = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state }
  const uses = name => request.profile === name || request.profile === 'combined'
  const packets = []
  for (let robot = 1; robot <= request.robotCount; robot++) {
    const robotId = `R${String(robot).padStart(2, '0')}`
    const lostSequence = uses('loss') ? 4 + next() % 5 : null
    for (let sequence = 0; sequence < PACKETS_PER_ROBOT; sequence++) {
      const sendTimeNs = sequence * PERIOD_NS
      const jitterNs = uses('jitter') ? next() % 4_000_001 - 2_000_000 : 0
      const delayNs = BASE_DELAY_NS + (uses('delay') ? 6_000_000 : 0) + jitterNs +
        (uses('reorder') && sequence === 2 ? 15_000_000 : 0)
      const lost = sequence === lostSequence
      packets.push({ robotId, sequence, sendTimeNs,
        deviceTimeNs: sendTimeNs + (uses('drift') ? Math.round(sendTimeNs * 100 / 1_000_000) : 0),
        receiveTimeNs: lost ? null : sendTimeNs + delayNs,
        eventTimeNs: lost ? sendTimeNs : sendTimeNs + delayNs,
        delayNs: lost ? null : delayNs,
        disposition: lost ? 'lost' : 'pending' })
    }
  }
  packets.sort((a, b) => a.eventTimeNs - b.eventTimeNs || a.robotId.localeCompare(b.robotId) || a.sequence - b.sequence)
  const latest = Object.fromEntries(Array.from({ length: request.robotCount }, (_, i) => [`R${String(i + 1).padStart(2, '0')}`, -1]))
  for (const packet of packets) {
    if (packet.disposition === 'lost') continue
    packet.disposition = packet.sequence <= latest[packet.robotId] ? 'rejected_stale' : 'accepted'
    if (packet.disposition === 'accepted') latest[packet.robotId] = packet.sequence
  }
  const robots = Object.keys(latest).map(robotId => {
    const mine = packets.filter(packet => packet.robotId === robotId)
    const accepted = mine.filter(packet => packet.disposition === 'accepted')
    return { robotId, sent: PACKETS_PER_ROBOT, accepted: accepted.length,
      lost: mine.filter(packet => packet.disposition === 'lost').length,
      rejectedStale: mine.filter(packet => packet.disposition === 'rejected_stale').length,
      meanAcceptedDelayNs: accepted.length ? Math.round(accepted.reduce((sum, packet) => sum + packet.delayNs, 0) / accepted.length) : null,
      finalDeviceClockErrorNs: mine.find(packet => packet.sequence === PACKETS_PER_ROBOT - 1).deviceTimeNs - (PACKETS_PER_ROBOT - 1) * PERIOD_NS }
  })
  return { schemaVersion: 1, mode: 'simulation', source: 'illustrative_network_model',
    profile: request.profile, seed: request.seed, robotCount: request.robotCount,
    assumptions: { messagesPerRobot: PACKETS_PER_ROBOT, periodNs: PERIOD_NS, baseDelayNs: BASE_DELAY_NS,
      extraDelayNs: uses('delay') ? 6_000_000 : 0, jitterRangeNs: uses('jitter') ? [-2_000_000, 2_000_000] : [0, 0],
      lossCountPerRobot: uses('loss') ? 1 : 0, deviceDriftPpm: uses('drift') ? 100 : 0,
      reorderExtraDelayNs: uses('reorder') ? 15_000_000 : 0 },
    finalSimTimeNs: packets.at(-1).eventTimeNs, robots, events: packets }
}

module.exports = { PROFILES, validate, runNetworkExperiment }
