import { describe, it, expect } from 'vitest'
import { UnconfiguredRealScreenAdapter, virtualRobotScreen } from './screens'

describe('virtual pendant source', () => {
  it('labels a simulated frame and keeps its virtual timestamp', () => {
    const frame = virtualRobotScreen({ id: 'R06', controllerFamily: 'KRC4', source: 'simulation', state: 'idle', quality: 'good', sequence: 3, simTimeNs: 1_100_000_000 })
    expect(frame).toMatchObject({ source: 'simulation', robotId: 'R06', state: 'idle', simTimeNs: 1_100_000_000 })
  })
  it('does not provide a frame for an unconfigured real screen', async () => {
    const adapter = new UnconfiguredRealScreenAdapter()
    expect(adapter.source).toBe('real-readonly')
    expect(adapter.configured).toBe(false)
    expect(await adapter.readFrame()).toBeNull()
    expect('write' in adapter).toBe(false)
    adapter.close()
  })
})
