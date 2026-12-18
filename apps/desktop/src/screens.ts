export type VirtualRobotScreen = {
  source: 'simulation'
  robotId: string
  controllerFamily: 'KRC2' | 'KRC4'
  state: string
  quality: string
  sequence: number
  simTimeNs: number
}

export type ScreenRobot = {
  id: string
  controllerFamily: 'KRC2' | 'KRC4'
  source: 'simulation'
  state: string
  quality: string
  sequence: number
  simTimeNs: number
}

export function virtualRobotScreen(robot: ScreenRobot): VirtualRobotScreen {
  if (robot.source !== 'simulation') throw new Error('Unknown screen source')
  return { source: 'simulation', robotId: robot.id, controllerFamily: robot.controllerFamily,
    state: robot.state, quality: robot.quality, sequence: robot.sequence, simTimeNs: robot.simTimeNs }
}

export interface IReadOnlyScreenAdapter {
  readonly source: 'real-readonly'
  readonly configured: boolean
  readFrame(): Promise<Uint8Array | null>
  close(): void
}

export class UnconfiguredRealScreenAdapter implements IReadOnlyScreenAdapter {
  readonly source = 'real-readonly' as const
  readonly configured = false
  async readFrame(): Promise<null> { return null }
  close(): void { }
}
