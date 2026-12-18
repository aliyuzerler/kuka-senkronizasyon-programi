import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Request = { schemaVersion: 1; command: 'plan_reference_fixture'; robotCount: number; requestedDurationNs: number | null }
type Sample = { sampleTimeNs: number; pathParameter: number; jointRadians: number[]; targetTcpM: number[]; achievedTcpM: number[] }
type Path = { robotId: string; kind: 'PTP' | 'LIN' | 'CIRC'; minimumDurationNs: number; commonDurationNs: number; pathLengthM: number | null; continuousLimitDomain: 'joint_rad' | 'tcp_translation_m'; continuousUpperBounds: { speed: number; acceleration: number; jerk: number }; jointDynamicsCertified: boolean; maxJointSampleJumpRad: number; maxSampledTcpErrorM: number; samples: Sample[] }
type Plan = { schemaVersion: 1; mode: 'reference_simulation'; source: 'public_reference_urdf'; modelSha256: string; robotCount: number; sampleCount: number; commonDurationNs: number; minimumCommonDurationNs: number; paths: Path[] }
type Layout = { layoutSha256: string; robots: { id: string; baseTranslationM: number[]; baseYawRadians: number; chainPointsM: number[][] }[] }
declare global { interface StudioAPI { runTrajectory: (request: Request) => Promise<Plan> } }

const colors = [0x5ad8bf, 0x79a8ff, 0xffc271, 0xd698ff, 0x8ce090, 0xff818e]
const seconds = (ns: number) => (ns / 1e9).toFixed(3) + ' s'
const world = (point: number[], base: Layout['robots'][number]) => {
  const c = Math.cos(base.baseYawRadians), s = Math.sin(base.baseYawRadians)
  return new THREE.Vector3(base.baseTranslationM[0] + c * point[0] - s * point[1],
    base.baseTranslationM[1] + s * point[0] + c * point[1], base.baseTranslationM[2] + point[2])
}
function clear(group: THREE.Group) {
  group.traverse(object => {
    if (object instanceof THREE.Line || object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach(material => material.dispose())
    }
  })
  group.clear()
}

function TrajectoryScene({ plan, layout, skeleton, index, pathIndex, viewMode, active }: { plan: Plan | null; layout: Layout | null; skeleton: Layout | null; index: number; pathIndex: number; viewMode: 'path' | 'robot'; active: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<THREE.Group | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const frameRef = useRef<{ path: Path; viewMode: string; pathIndex: number } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!active || !hostRef.current) return
    const host = hostRef.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) }
    catch (e) { setError(String(e)); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x0b1522)
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.001, 100)
    camera.up.set(0, 0, 1); camera.position.set(1, -1, 1); cameraRef.current = camera
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0, 0.5); controls.enableDamping = true; controlsRef.current = controls
    scene.add(new THREE.AmbientLight(0xffffff, 1.2))
    const light = new THREE.DirectionalLight(0xffffff, 2)
    light.position.set(2, -2, 4); scene.add(light)
    const group = new THREE.Group(); scene.add(group); groupRef.current = group
    const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight, false) }
    const observer = new ResizeObserver(resize); observer.observe(host); resize()
    let frame = 0
    const render = () => { frame = requestAnimationFrame(render); controls.update(); renderer.render(scene, camera) }
    render()
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); controls.dispose(); controlsRef.current = null; cameraRef.current = null; frameRef.current = null; clear(group); groupRef.current = null
      renderer.dispose(); host.removeChild(renderer.domElement)
    }
  }, [active])
  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    clear(group)
    if (!plan || !layout) return
    const path = plan.paths[pathIndex]
    const base = layout.robots[pathIndex]
    const points = path.samples.map(sample => world(sample.achievedTcpM, base))
    const joints = viewMode === 'robot' && skeleton ? skeleton.robots[pathIndex]?.chainPointsM.map(point => new THREE.Vector3(point[0], point[1], point[2])) : null
    const needsFrame = !frameRef.current || frameRef.current.path !== path || frameRef.current.viewMode !== viewMode || frameRef.current.pathIndex !== pathIndex
    if (needsFrame && (viewMode === 'path' || joints) && cameraRef.current && controlsRef.current) {
      const box = new THREE.Box3().setFromPoints(joints ? [...points, ...joints] : points)
      const center = box.getCenter(new THREE.Vector3())
      const distance = Math.max(box.getSize(new THREE.Vector3()).length() * (joints ? 0.9 : 1.5), joints ? 0.3 : 0.05)
      cameraRef.current.position.copy(center.clone().add(new THREE.Vector3(distance, -distance, distance)))
      controlsRef.current.target.copy(center); controlsRef.current.update(); frameRef.current = { path, viewMode, pathIndex }
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: colors[pathIndex] })))
    const radius = Math.max(new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3()).length() * 0.035, 0.0015)
    const marker = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), new THREE.MeshStandardMaterial({ color: colors[pathIndex], emissive: colors[pathIndex], emissiveIntensity: 0.2 }))
    marker.position.copy(points[index]); group.add(marker)
    const start = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.5, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }))
    start.position.copy(points[0]); group.add(start)
    if (joints) {
      for (let i = 0; i < joints.length - 1; i++) {
        const direction = joints[i + 1].clone().sub(joints[i])
        const length = direction.length()
        if (length < 1e-6) continue
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, length, 10), new THREE.MeshStandardMaterial({ color: colors[pathIndex], roughness: 0.6 }))
        rod.position.copy(joints[i].clone().add(joints[i + 1]).multiplyScalar(0.5))
        rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
        group.add(rod)
      }
      for (const point of joints.slice(0, -1)) {
        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshStandardMaterial({ color: colors[pathIndex] }))
        joint.position.copy(point); group.add(joint)
      }
    }
  }, [plan, layout, skeleton, index, pathIndex, viewMode, active])
  return <><div className="trajectory-canvas" ref={hostRef} data-skeleton={viewMode === 'robot' && Boolean(skeleton)} aria-label="Referans model TCP yolu ve eklem iskeletinin 3B önizlemesi" />{error && <p role="alert">3B önizleme açılamadı: {error}</p>}</>
}

export function TrajectoryPanel({ active = true }: { active?: boolean }) {
  const [robotCount, setRobotCount] = useState(6)
  const [duration, setDuration] = useState<'auto' | '1' | '2' | '3'>('auto')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  const [skeleton, setSkeleton] = useState<Layout | null>(null)
  const [step, setStep] = useState(0)
  const [pathIndex, setPathIndex] = useState(0)
  const [viewMode, setViewMode] = useState<'path' | 'robot'>('path')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError(''); setPlan(null); setLayout(null); setSkeleton(null)
    try {
      const requestedDurationNs = duration === 'auto' ? null : Number(duration) * 1_000_000_000
      const reply = await window.studio.runTrajectory({ schemaVersion: 1, command: 'plan_reference_fixture', robotCount, requestedDurationNs })
      const scene = await window.studio.runReferenceKinematics({ schemaVersion: 1, modelId: 'reference-kr6r900sixx',
        command: 'scene_samples', robotCount, jointRadiansByRobot: reply.paths.map(path => path.samples[0].jointRadians) }) as Layout
      if (scene.layoutSha256 !== 'af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce' || scene.robots.length !== robotCount) throw new Error('Referans yerleşim uyuşmuyor')
      setPlan(reply); setLayout(scene); setSkeleton(scene); setStep(0); setPathIndex(0)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  useEffect(() => {
    if (!plan || !layout) return
    if (step === 0) { setSkeleton(layout); return }
    let cancelled = false
    setSkeleton(null)
    window.studio.runReferenceKinematics({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'scene_samples',
      robotCount: plan.robotCount, jointRadiansByRobot: plan.paths.map(path => path.samples[step].jointRadians) })
      .then(value => {
        const next = value as Layout
        if (next.layoutSha256 !== layout.layoutSha256 || next.robots.length !== plan.robotCount) throw new Error('Referans yerleşim uyuşmuyor')
        if (!cancelled) setSkeleton(next)
      }).catch(e => { if (!cancelled) setError(String(e)) })
    return () => { cancelled = true }
  }, [plan, layout, step])
  return <section className="trajectory" id="trajectory">
    <h2>Faz 11 · Referans yörünge planı</h2>
    <p>Kaynaklı KR 6 R900 sixx modeliyle hazırlanmış PTP, LIN ve CIRC örneklerini ortak sanal süreye yeniden zamanlayın. Çizgiler örnek TCP hedeflerinin önizlemesidir; gerçek KRC2/KRC4 robotlarına gönderilmez.</p>
    <div className="trajectory-controls">
      <label>Referans kol sayısı<select id="trajectory-count" value={robotCount} onChange={e => setRobotCount(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label>
      <label>İstenen ortak süre<select id="trajectory-duration" value={duration} onChange={e => setDuration(e.target.value as typeof duration)}><option value="auto">Sınırlardan hesapla</option><option value="1">1 s · kısa, ret deneyi</option><option value="2">2 s</option><option value="3">3 s</option></select></label>
      <button id="trajectory-run" onClick={run} disabled={busy}>{busy ? 'Hesaplanıyor' : 'Yolları planla'}</button>
    </div>
    {error && <p role="alert" id="trajectory-error">Plan reddedildi: {error}</p>}
    {plan && layout && <>
      <div className="trajectory-facts" data-source={plan.source}><span>{plan.robotCount} referans kol</span><span>Ortak süre: {seconds(plan.commonDurationNs)}</span><span>En kısa izinli ortak süre: {seconds(plan.minimumCommonDurationNs)}</span><span>Örnek: {plan.sampleCount}</span></div>
      <p className="trajectory-note">PTP hız/ivme/jerk sınırları eklem uzayında sürekli denetlendi. LIN/CIRC sınırları yalnız TCP öteleme yolu içindir; eklem hedefleri örneklendi, sürekli eklem dinamiği veya çarpışmasız hareket kanıtlanmadı.</p>
      <div className="trajectory-preview-controls"><label>3B önizlemede robot<select id="trajectory-view-robot" value={pathIndex} onChange={e => setPathIndex(Number(e.target.value))}>{plan.paths.map((path, index) => <option key={path.robotId} value={index}>{path.robotId} · {path.kind}</option>)}</select></label>
        <label>Görünüm<select id="trajectory-view-mode" value={viewMode} onChange={e => setViewMode(e.target.value as typeof viewMode)}><option value="path">TCP yolu yakın plan</option><option value="robot">Referans eklem iskeleti</option></select></label></div>
      <TrajectoryScene plan={plan} layout={layout} skeleton={skeleton} index={step} pathIndex={pathIndex} viewMode={viewMode} active={active} />
      <label className="trajectory-step">Ortak örnek zamanı: {seconds(plan.paths[0].samples[step].sampleTimeNs)}<input id="trajectory-step" type="range" min="0" max={plan.sampleCount - 1} value={step} onChange={e => setStep(Number(e.target.value))} /></label>
      <div className="trajectory-table"><table id="trajectory-paths"><thead><tr><th>Robot</th><th>Yol</th><th>Asgari süre</th><th>Sınır uzayı</th><th>Üst hız</th><th>Üst ivme</th><th>Üst jerk</th><th>En büyük IK/TCP örnek hatası</th></tr></thead><tbody>{plan.paths.map(path => <tr key={path.robotId}><td>{path.robotId}</td><td>{path.kind}</td><td>{seconds(path.minimumDurationNs)}</td><td>{path.continuousLimitDomain === 'joint_rad' ? 'eklem rad' : 'TCP m'}</td><td>{path.continuousUpperBounds.speed.toFixed(4)}</td><td>{path.continuousUpperBounds.acceleration.toFixed(4)}</td><td>{path.continuousUpperBounds.jerk.toFixed(4)}</td><td>{path.maxSampledTcpErrorM.toExponential(2)} m</td></tr>)}</tbody></table></div>
      <div className="trajectory-table"><table id="trajectory-samples"><thead><tr><th>Robot</th><th>Yol</th><th>A1 (°)</th><th>Hedef TCP X (m)</th><th>Y (m)</th><th>Z (m)</th><th>Örnek hatası (m)</th></tr></thead><tbody>{plan.paths.map(path => {
        const sample = path.samples[step]
        const errorM = Math.hypot(...sample.achievedTcpM.map((value, index) => value - sample.targetTcpM[index]))
        return <tr key={path.robotId}><td>{path.robotId}</td><td>{path.kind}</td><td>{(sample.jointRadians[0] * 180 / Math.PI).toFixed(2)}</td><td>{sample.targetTcpM[0].toFixed(4)}</td><td>{sample.targetTcpM[1].toFixed(4)}</td><td>{sample.targetTcpM[2].toFixed(4)}</td><td>{errorM.toExponential(2)}</td></tr>
      })}</tbody></table></div>
      <small>Model SHA-256: {plan.modelSha256} · Örnek yerleşim SHA-256: {layout.layoutSha256}</small>
    </>}
  </section>
}
