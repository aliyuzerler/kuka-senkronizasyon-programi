import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Scenario = 'clear' | 'robot_robot' | 'robot_part' | 'robot_cell'
type Request = { schemaVersion: 1; command: 'check_reference_collision'; robotCount: 2 | 6; scenario: Scenario }
type Preview = { sampleTimeNs: number; robots: { robotId: string; chainPointsM: number[][] }[]; partCenterM: number[]; cellCenterM: number[] }
type Rejection = { kind: 'robot_robot' | 'robot_part' | 'robot_cell'; entities: string[]; classification: 'sample_overlap' | 'swept_possible';
  intervalStartNs: number; intervalEndNs: number; clearanceLowerBoundM: number }
type Result = { schemaVersion: 1; source: 'illustrative_capsule_sweep'; mode: 'reference_simulation'; scenario: Scenario; robotCount: number;
  modelSha256: string; layoutSha256: string; trajectoryFixtureSha256: string; jointInterpolation: string; linkCapsuleRadiusM: number;
  partBoundingSphereRadiusM: number; cellSphereRadiusM: number; checkedIntervals: number; result: 'accepted' | 'rejected';
  firstRejection: Rejection | null; minimumClearanceLowerBoundM: number; preview: Preview }
declare global { interface StudioAPI { runCollision: (request: Request) => Promise<Result> } }

const colors = [0x5ad8bf, 0x79a8ff, 0xffc271, 0xd698ff, 0x8ce090, 0xff818e]
const vec = (values: number[]) => new THREE.Vector3(values[0], values[1], values[2])
const seconds = (ns: number) => (ns / 1e9).toFixed(3) + ' s'
const names: Record<string, string> = { robot_robot: 'Robot–robot', robot_part: 'Robot–parça', robot_cell: 'Robot–hücre' }

function CollisionScene({ result, active }: { result: Result | null; active: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!active || !result || !hostRef.current) return
    const host = hostRef.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch (e) { setError(String(e)); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x0b1522)
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 1.4))
    const light = new THREE.DirectionalLight(0xffffff, 1.8); light.position.set(2, -2, 4); scene.add(light)
    const objects: THREE.Object3D[] = []
    const points: THREE.Vector3[] = []
    for (const [robotIndex, robot] of result.preview.robots.entries()) {
      const chain = robot.chainPointsM.map(vec)
      points.push(...chain)
      const hit = result.firstRejection?.entities.includes(robot.robotId)
      const color = hit ? 0xff7474 : colors[robotIndex]
      for (let i = 0; i < chain.length - 1; i++) {
        const direction = chain[i + 1].clone().sub(chain[i])
        const length = direction.length()
        if (length < 1e-7) continue
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(result.linkCapsuleRadiusM, result.linkCapsuleRadiusM, length, 10), new THREE.MeshStandardMaterial({ color }))
        rod.position.copy(chain[i].clone().add(chain[i + 1]).multiplyScalar(0.5))
        rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
        scene.add(rod); objects.push(rod)
      }
      for (const point of chain) {
        const joint = new THREE.Mesh(new THREE.SphereGeometry(result.linkCapsuleRadiusM, 10, 8), new THREE.MeshStandardMaterial({ color }))
        joint.position.copy(point); scene.add(joint); objects.push(joint)
      }
    }
    for (const [kind, center, radius, color] of [
      ['part', result.preview.partCenterM, result.partBoundingSphereRadiusM, 0xffc271],
      ['cell_obstacle', result.preview.cellCenterM, result.cellSphereRadiusM, 0x9aaeff]
    ] as const) {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), new THREE.MeshStandardMaterial({
        color: result.firstRejection?.entities.includes(kind) ? 0xff7474 : color, transparent: true, opacity: 0.45, wireframe: true
      }))
      sphere.position.copy(vec(center)); scene.add(sphere); objects.push(sphere); points.push(sphere.position)
    }
    const box = new THREE.Box3().setFromPoints(points)
    const target = box.getCenter(new THREE.Vector3())
    const distance = Math.max(box.getSize(new THREE.Vector3()).length() * 0.85, 1)
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100); camera.up.set(0, 0, 1)
    camera.position.copy(target.clone().add(new THREE.Vector3(distance, -distance, distance)))
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.target.copy(target); controls.update()
    const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight, false) }
    const observer = new ResizeObserver(resize); observer.observe(host); resize()
    let frame = 0
    const draw = () => { frame = requestAnimationFrame(draw); controls.update(); renderer.render(scene, camera) }
    draw()
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); controls.dispose()
      for (const object of objects) if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(material => material.dispose()) }
      renderer.dispose(); host.removeChild(renderer.domElement)
    }
  }, [result, active])
  return <><div className="collision-canvas" ref={hostRef} aria-label="Referans bağlantı kapsülleri, parça ve hücre engelinin 3B önizlemesi" />{error && <p role="alert">3B görünüm açılamadı: {error}</p>}</>
}

export function CollisionPanel({ active = true }: { active?: boolean }) {
  const [count, setCount] = useState<2 | 6>(2)
  const [scenario, setScenario] = useState<Scenario>('clear')
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const check = async () => {
    setBusy(true); setError(''); setResult(null)
    try { setResult(await window.studio.runCollision({ schemaVersion: 1, command: 'check_reference_collision', robotCount: count, scenario })) }
    catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  return <section className="collision-panel" id="collision-panel">
    <h2>Faz 14 · Örnek çarpışma taraması</h2>
    <p>Kaynak URDF eklem zincirlerinin çevresine örnek kapsüller koyup Faz 11'in eklem örnekleri arasındaki tanımlı doğrusal geçişi tarayın. Parça ve hücre engeli muhafazakâr kürelerle temsil edilir.</p>
    <div className="collision-controls">
      <label>Referans robot sayısı<select id="collision-count" value={count} onChange={e => setCount(Number(e.target.value) as 2 | 6)}><option value="2">2 robot</option><option value="6">6 robot</option></select></label>
      <label>Deney<select id="collision-scenario" value={scenario} onChange={e => setScenario(e.target.value as Scenario)}><option value="clear">Açık örnek yol</option><option value="robot_robot">R02 bazını R01 ile çakıştır</option><option value="robot_part">Parçayı R01 yoluna koy</option><option value="robot_cell">Hücre engelini R01 yoluna koy</option></select></label>
      <button id="collision-run" onClick={check} disabled={busy}>{busy ? 'Taranıyor' : 'Süpürülen hacmi tara'}</button>
    </div>
    {error && <p id="collision-error" role="alert">Tarama çalışmadı: {error}</p>}
    {result && <>
      <div className="collision-facts" data-source={result.source} data-decision={result.result}><strong>{result.result === 'accepted' ? 'Örnek modelde kabul' : 'Plan reddedildi'}</strong><span>{result.robotCount} referans robot</span><span>{result.checkedIntervals}/20 aralık tarandı</span><span>En küçük alt açıklık: {result.minimumClearanceLowerBoundM.toFixed(3)} m</span></div>
      {result.firstRejection && <p className="collision-rejection" id="collision-rejection">{names[result.firstRejection.kind]} · {result.firstRejection.entities.join(' / ')} · {result.firstRejection.classification === 'sample_overlap' ? 'Örnekte örtüşme' : 'Süpürmede olası örtüşme'} · {seconds(result.firstRejection.intervalStartNs)}–{seconds(result.firstRejection.intervalEndNs)}</p>}
      <p className="collision-note">Kabul yalnız 25 mm yarıçaplı örnek bağlantı kapsülleri, 150 mm parça sınır küresi, 100 mm hücre küresi ve örnekler arası eklem doğrusal geçişi içindir. Gerçek robot mesh'i, takım, kendi kendine çarpışma veya gerçek hareket güvenliği doğrulanmadı. Olası örtüşme reddedilir.</p>
      <CollisionScene result={result} active={active} />
      <small>Önizleme zamanı: {seconds(result.preview.sampleTimeNs)} · model SHA-256: {result.modelSha256} · yerleşim SHA-256: {result.layoutSha256} · yol SHA-256: {result.trajectoryFixtureSha256}</small>
    </>}
  </section>
}
