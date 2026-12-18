import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type RobotFrame = { id: string; baseTranslationM: number[]; baseYawRadians: number; jointRadians: number[]; chainPointsM: number[][]; tcpWorldM: number[] }
type CellSnapshot = { schemaVersion: 1; mode: 'reference_simulation'; modelSha256: string; layoutSha256: string; robotCount: number; layoutKind: 'illustrative_cell_layout'; floorWidthM: number; floorDepthM: number; robots: RobotFrame[] }
type PhysicsFrame = { step: number; physicsTimeNs: number; partPositionM: number[]; partQuaternionWxyz: number[]; contactCount: number }
type PhysicsRun = { schemaVersion: 1; source: 'illustrative_physics_fixture'; engine: 'MuJoCo'; engineVersion: string; fixtureSha256: string; timestepNs: number; partSizeM: number[]; partMassKg: number; frames: PhysicsFrame[] }
type TraceSample = { sequence: number; sampleTimeNs: number; jointRadiansByRobot: number[][] }
type ReferenceTrace = { schemaVersion: 1; source: 'illustrative_joint_samples'; modelId: string; robotCount: 6; traceSha256: string; samples: TraceSample[] }
const modelId = 'reference-kr6r900sixx'
const colors = [0x5ad8bf, 0x79a8ff, 0xffc271, 0xd698ff, 0x8ce090, 0xff818e]
const vec = (values: number[]) => new THREE.Vector3(values[0], values[1], values[2])

function addRobot(group: THREE.Group, robot: RobotFrame, index: number) {
  const material = new THREE.MeshStandardMaterial({ color: colors[index], roughness: 0.55, metalness: 0.15 })
  const points = robot.chainPointsM.map(vec)
  for (let i = 0; i < points.length - 1; i++) {
    const direction = points[i + 1].clone().sub(points[i])
    const length = direction.length()
    if (length < 1e-6) continue
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, length, 10), material)
    rod.position.copy(points[i].clone().add(points[i + 1]).multiplyScalar(0.5))
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    group.add(rod)
  }
  for (const point of points.slice(0, -1)) {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), material)
    joint.position.copy(point)
    group.add(joint)
  }
  const tcp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffe37a, emissive: 0x553600 }))
  tcp.position.copy(points.at(-1)!)
  group.add(tcp)
  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 128; labelCanvas.height = 64
  const context = labelCanvas.getContext('2d')!
  context.fillStyle = '#122033'; context.fillRect(0, 0, 128, 64)
  context.fillStyle = '#ffffff'; context.font = 'bold 32px sans-serif'; context.textAlign = 'center'; context.fillText(robot.id, 64, 43)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(labelCanvas), depthTest: false }))
  sprite.position.copy(points[0]).add(new THREE.Vector3(0, 0, 0.16))
  sprite.scale.set(0.32, 0.16, 1)
  group.add(sprite)
}

function clearRobotGroup(group: THREE.Group) {
  group.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach(material => material.dispose())
    } else if (object instanceof THREE.Sprite) {
      object.material.map?.dispose()
      object.material.dispose()
    }
  })
  group.clear()
}

export function DigitalTwinPanel({ active = true }: { active?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const robotsRef = useRef<THREE.Group | null>(null)
  const partRef = useRef<THREE.Mesh | null>(null)
  const [robotCount, setRobotCount] = useState(6)
  const [axis1Degrees, setAxis1Degrees] = useState(0)
  const [cell, setCell] = useState<CellSnapshot | null>(null)
  const [physics, setPhysics] = useState<PhysicsRun | null>(null)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [renderError, setRenderError] = useState('')
  const [visualClock, setVisualClock] = useState({ seconds: 0, frames: 0 })
  const [trace, setTrace] = useState<ReferenceTrace | null>(null)
  const [traceIndex, setTraceIndex] = useState(0)
  const [traceActive, setTraceActive] = useState(false)

  useEffect(() => {
    if (!active) return
    const host = hostRef.current
    if (!host) return
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) }
    catch (e) { setRenderError(String(e)); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x0b1522)
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 100)
    camera.up.set(0, 0, 1)
    camera.position.set(3.3, -4.1, 3.1)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0, 0.45)
    controls.enableDamping = true
    scene.add(new THREE.AmbientLight(0xffffff, 1.1))
    const light = new THREE.DirectionalLight(0xffffff, 2)
    light.position.set(2, -2, 4); scene.add(light)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ color: 0x1a3444, side: THREE.DoubleSide, roughness: 1 }))
    floor.position.z = -0.006; scene.add(floor)
    const grid = new THREE.GridHelper(4, 20, 0x547080, 0x345064)
    grid.rotation.x = Math.PI / 2; scene.add(grid)
    const axes = new THREE.AxesHelper(0.4); axes.position.set(-1.8, -1.8, 0.01); scene.add(axes)
    const robots = new THREE.Group(); scene.add(robots); robotsRef.current = robots
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0xf3a23d, roughness: 0.6 }))
    part.position.set(0, 0, 1); scene.add(part); partRef.current = part
    const resize = () => { const width = host.clientWidth; const height = host.clientHeight; if (!width || !height) return; camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false) }
    const observer = new ResizeObserver(resize); observer.observe(host); resize()
    const started = performance.now()
    let renderFrames = 0
    let requestId = 0
    const render = () => {
      requestId = requestAnimationFrame(render)
      controls.update(); renderer.render(scene, camera)
      renderFrames++
      if (renderFrames % 30 === 0) setVisualClock({ seconds: (performance.now() - started) / 1000, frames: renderFrames })
    }
    render()
    return () => {
      cancelAnimationFrame(requestId); observer.disconnect(); controls.dispose()
      clearRobotGroup(robots); floor.geometry.dispose(); (floor.material as THREE.Material).dispose(); grid.geometry.dispose(); (grid.material as THREE.Material).dispose()
      axes.geometry.dispose(); (axes.material as THREE.Material).dispose(); part.geometry.dispose(); (part.material as THREE.Material).dispose()
      renderer.dispose(); host.removeChild(renderer.domElement); robotsRef.current = null; partRef.current = null
    }
  }, [active])

  useEffect(() => {
    const group = robotsRef.current
    if (!group || !cell) return
    clearRobotGroup(group)
    cell.robots.forEach((robot, index) => addRobot(group, robot, index))
  }, [cell, active])

  const frame = physics?.frames[step]
  useEffect(() => {
    const part = partRef.current
    if (!part || !frame) return
    part.position.copy(vec(frame.partPositionM))
    const [w, x, y, z] = frame.partQuaternionWxyz
    part.quaternion.set(x, y, z, w)
  }, [frame, active])

  useEffect(() => { if (!active) setPlaying(false) }, [active])

  useEffect(() => {
    if (!playing || !physics) return
    const start = performance.now() - step * physics.timestepNs / 1e6
    let requestId = 0
    const advance = () => {
      const next = Math.min(physics.frames.length - 1, Math.floor((performance.now() - start) * 1e6 / physics.timestepNs))
      setStep(next)
      if (next === physics.frames.length - 1) setPlaying(false)
      else requestId = requestAnimationFrame(advance)
    }
    requestId = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(requestId)
  }, [playing, physics])

  const load = async (count = robotCount, angle = axis1Degrees) => {
    setBusy(true); setError(''); setPlaying(false); setTraceActive(false)
    try {
      const [cellResult, physicsResult] = await Promise.all([
        window.studio.runReferenceKinematics({ schemaVersion: 1, modelId, command: 'scene', robotCount: count, jointRadians: [angle * Math.PI / 180, 0, 0, 0, 0, 0] }),
        window.studio.runPhysicsFixture({ schemaVersion: 1, command: 'drop_fixture', steps: 200 })
      ])
      setCell(cellResult as CellSnapshot); setPhysics(physicsResult as PhysicsRun); setStep(0)
    } catch (e) { setError(String(e)) }
    finally { setBusy(false) }
  }
  useEffect(() => { void load(6, 0) }, [])

  const applyTraceSample = async (sourceTrace: ReferenceTrace, index: number, sourcePhysics: PhysicsRun) => {
    const sample = sourceTrace.samples[index]
    const physicsIndex = sample.sampleTimeNs / sourcePhysics.timestepNs
    if (!Number.isInteger(physicsIndex) || physicsIndex < 0 || physicsIndex >= sourcePhysics.frames.length) throw new Error('Eklem ve fizik örnek zamanları eşleşmiyor')
    const result = await window.studio.runReferenceKinematics({ schemaVersion: 1, modelId, command: 'scene_samples', robotCount,
      jointRadiansByRobot: sample.jointRadiansByRobot.slice(0, robotCount) })
    setCell(result as CellSnapshot); setStep(physicsIndex); setTraceIndex(index); setTraceActive(true)
  }
  const loadTrace = async () => {
    setBusy(true); setError(''); setPlaying(false)
    try {
      const [sourceTrace, sourcePhysics] = await Promise.all([
        window.studio.getReferenceJointTrace(),
        physics ? Promise.resolve(physics) : window.studio.runPhysicsFixture({ schemaVersion: 1, command: 'drop_fixture', steps: 200 })
      ])
      const loadedTrace = sourceTrace as ReferenceTrace
      const loadedPhysics = sourcePhysics as PhysicsRun
      setTrace(loadedTrace); setPhysics(loadedPhysics)
      await applyTraceSample(loadedTrace, 0, loadedPhysics)
    } catch (e) { setError(String(e)) }
    finally { setBusy(false) }
  }
  const selectTraceSample = async (index: number) => {
    if (!trace || !physics) return
    setBusy(true); setError(''); setPlaying(false)
    try { await applyTraceSample(trace, index, physics) }
    catch (e) { setError(String(e)) }
    finally { setBusy(false) }
  }

  return <section className="digital-twin" id="digital-twin">
    <h2>Faz 08 · 3B referans hücre</h2>
    <p>Renkli iskeletler kaynak URDF'nin eklem merkezleri ve tool0/TCP noktalarıdır. Daire yerleşimi örnektir. Turuncu 0,1 m parça, ayrı MuJoCo sürecinde 1 kg örnek cisim olarak düşer; robotlarla fiziksel etkileşimi modellenmez.</p>
    <div className="twin-controls">
      <label>Referans kol sayısı<select id="twin-count" value={robotCount} onChange={e => setRobotCount(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map(n => <option value={n} key={n}>{n}</option>)}</select></label>
      <label>Ortak A1 açısı (°)<input id="twin-a1" type="number" min="-170" max="170" value={axis1Degrees} onChange={e => setAxis1Degrees(Number(e.target.value))} /></label>
      <button id="twin-load" onClick={() => load()} disabled={busy}>{busy ? 'Hesaplanıyor' : 'Sahneyi hesapla'}</button>
    </div>
    {error && <p role="alert">Sahne hesaplanamadı: {error}</p>}
    {renderError && <p role="alert">3B çizim kullanılamıyor: {renderError}</p>}
    <div className="twin-canvas" ref={hostRef} aria-label="Örnek altı robotlu 3B hücre" />
    <div className="twin-clocks"><span>Fizik saati: {frame ? (frame.physicsTimeNs / 1e9).toFixed(2) : '—'} s</span><span>Görüntü saati: {visualClock.seconds.toFixed(2)} s</span><span>Çizilen kare: {visualClock.frames}</span><span>Temas sayısı: {frame?.contactCount ?? '—'}</span></div>
    <div className="twin-playback"><button id="twin-play" disabled={!physics} onClick={() => { setTraceActive(false); setStep(0); setPlaying(true) }}>Düşüşü oynat</button>
      <button className="secondary" id="twin-pause" disabled={!playing} onClick={() => setPlaying(false)}>Duraklat</button>
      <label>Fizik adımı <input id="twin-step" type="range" min="0" max={physics ? physics.frames.length - 1 : 0} value={step} onChange={e => { setPlaying(false); setTraceActive(false); setStep(Number(e.target.value)) }} /></label>
      <span>{step} / {physics ? physics.frames.length - 1 : '—'}</span></div>
    <div className="twin-trace"><h3>Referans eklem izini 3B görünümde sınayın</h3>
      <p>Üç hazırlanmış eklem örneği robot başına ayrı açı taşır. Kaynak <strong>illustrative_joint_samples</strong>; KRC2/KRC4 ölçümü değildir.</p>
      <div className="twin-trace-actions"><button id="twin-trace-load" disabled={busy} onClick={loadTrace}>Referans eklem izini yükle</button>
        {trace && <label>Örnek zamanı<select id="twin-trace-step" value={traceIndex} disabled={busy} onChange={e => void selectTraceSample(Number(e.target.value))}>
          {trace.samples.map((sample, index) => <option value={index} key={sample.sequence}>{(sample.sampleTimeNs / 1e9).toFixed(0)} s · sıra {sample.sequence}</option>)}</select></label>}</div>
      {traceActive && trace && cell && <><small>İz SHA-256: {trace.traceSha256} · Kaynak: {trace.source} · Örnek zamanı {(trace.samples[traceIndex].sampleTimeNs / 1e9).toFixed(0)} s</small>
        <div className="twin-trace-table-wrap"><table id="twin-trace-table"><thead><tr><th>Robot</th><th>A1 (°)</th><th>tool0 dünya X (m)</th><th>Y (m)</th><th>Z (m)</th></tr></thead><tbody>
          {cell.robots.map(robot => <tr key={robot.id}><td>{robot.id}</td><td>{(robot.jointRadians[0] * 180 / Math.PI).toFixed(1)}</td><td>{robot.tcpWorldM[0].toFixed(3)}</td><td>{robot.tcpWorldM[1].toFixed(3)}</td><td>{robot.tcpWorldM[2].toFixed(3)}</td></tr>)}
        </tbody></table></div></>}
    </div>
    {cell && physics && <div className="twin-metadata"><span>{cell.robotCount} referans kol</span><span>{physics.engine} {physics.engineVersion}</span><span>Fizik adımı {(physics.timestepNs / 1e6).toFixed(0)} ms</span><small>URDF: {cell.modelSha256} · Yerleşim: {cell.layoutSha256} · Fizik: {physics.fixtureSha256}</small></div>}
    <p className="twin-note">Gerçek robotların kol modeli, baz/takım yerleşimi, kütle/atalet ve çarpışma geometrisi doğrulanmadı. Bu ekran gerçek hücrenin dijital ikizi veya senkron robot hareketinin kanıtı değildir.</p>
  </section>
}
