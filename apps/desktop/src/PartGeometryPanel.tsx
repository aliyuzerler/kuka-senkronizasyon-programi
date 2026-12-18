import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Pose = { translationM: number[]; rotationMatrix: number[][] }
type Robot = { robotId: string; baseWorldPose: Pose; partToTcp: Pose; targetBaseToTcp: Pose; desiredWorldToTcp: Pose; jointRadians: number[];
  nominalWorldToTcp: Pose; nominalError: { positionM: number; orientationRad: number }; perturbedWorldToTcp: Pose;
  perturbedError: { positionM: number; orientationRad: number } }
type Result = { schemaVersion: 1; source: 'illustrative_part_geometry'; modelSha256: string; layoutSha256: string;
  robotCount: number; worldToPart: Pose; calibrationError: null | { robotId: string; worldTranslationM: number[]; yawRadians: number }; robots: Robot[] }
type Request = { schemaVersion: 1; command: 'coordinate_reference_fixture'; robotCount: 2 | 6;
  calibrationMode: 'none' | 'r02_shift_5mm' | 'r02_yaw_2deg' }
declare global { interface StudioAPI { runPartGeometry: (request: Request) => Promise<Result> } }

const colors = [0x5ad8bf, 0x79a8ff, 0xffc271, 0xd698ff, 0x8ce090, 0xff818e]
const vec = (values: number[]) => new THREE.Vector3(values[0], values[1], values[2])
const xyz = (values: number[]) => values.map(value => value.toFixed(3)).join(', ')
const deg = (value: number) => (value * 180 / Math.PI).toFixed(3)

function GeometryScene({ result, active }: { result: Result | null; active: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!active || !result || !hostRef.current) return
    const host = hostRef.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch (e) { setError(String(e)); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x0b1522)
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xffffff, 1.3))
    const light = new THREE.DirectionalLight(0xffffff, 2); light.position.set(2, -2, 4); scene.add(light)
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100); camera.up.set(0, 0, 1)
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true
    const tracked: THREE.Object3D[] = []
    const partPose = result.worldToPart
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), new THREE.MeshStandardMaterial({ color: 0xffc271, transparent: true, opacity: 0.65 }))
    part.position.copy(vec(partPose.translationM))
    const r = partPose.rotationMatrix
    part.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(r[0][0], r[0][1], r[0][2], 0, r[1][0], r[1][1], r[1][2], 0, r[2][0], r[2][1], r[2][2], 0, 0, 0, 0, 1))
    scene.add(part); tracked.push(part)
    const axes = new THREE.AxesHelper(0.25); axes.position.copy(part.position); axes.quaternion.copy(part.quaternion); scene.add(axes); tracked.push(axes)
    const framePoints: THREE.Vector3[] = [part.position]
    for (const [index, robot] of result.robots.entries()) {
      const base = vec(robot.baseWorldPose.translationM)
      const target = vec(robot.desiredWorldToTcp.translationM)
      framePoints.push(base, target)
      const baseMarker = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: colors[index] }))
      baseMarker.position.copy(base); scene.add(baseMarker); tracked.push(baseMarker)
      const targetMarker = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshStandardMaterial({ color: colors[index], emissive: colors[index], emissiveIntensity: 0.3 }))
      targetMarker.position.copy(target); scene.add(targetMarker); tracked.push(targetMarker)
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([base, target]), new THREE.LineBasicMaterial({ color: colors[index], transparent: true, opacity: 0.65 }))
      scene.add(line); tracked.push(line)
      if (robot.perturbedError.positionM > 1e-5) {
        const actual = vec(robot.perturbedWorldToTcp.translationM)
        const errorLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([target, actual]), new THREE.LineBasicMaterial({ color: 0xff5555 }))
        scene.add(errorLine); tracked.push(errorLine)
        const errorMarker = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff5555 }))
        errorMarker.position.copy(actual); scene.add(errorMarker); tracked.push(errorMarker)
      }
    }
    const box = new THREE.Box3().setFromPoints(framePoints)
    const center = box.getCenter(new THREE.Vector3())
    const distance = Math.max(box.getSize(new THREE.Vector3()).length() * 0.68, 1)
    camera.position.copy(center.clone().add(new THREE.Vector3(distance, -distance, distance * 0.9)))
    controls.target.copy(center); controls.update()
    const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight, false) }
    const observer = new ResizeObserver(resize); observer.observe(host); resize()
    let frame = 0
    const draw = () => { frame = requestAnimationFrame(draw); controls.update(); renderer.render(scene, camera) }
    draw()
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); controls.dispose()
      for (const object of tracked) {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(material => material.dispose())
        }
        if (object instanceof THREE.AxesHelper) object.geometry.dispose()
      }
      renderer.dispose(); host.removeChild(renderer.domElement)
    }
  }, [result, active])
  return <><div ref={hostRef} className="part-geometry-canvas" aria-label="Dünya, örnek parça ve referans TCP hedeflerinin 3B görünümü" />{error && <p role="alert">3B görünüm açılamadı: {error}</p>}</>
}

export function PartGeometryPanel({ active = true }: { active?: boolean }) {
  const [count, setCount] = useState<2 | 6>(2)
  const [mode, setMode] = useState<Request['calibrationMode']>('none')
  const [result, setResult] = useState<Result | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError(''); setResult(null)
    try {
      const answer = await window.studio.runPartGeometry({ schemaVersion: 1, command: 'coordinate_reference_fixture', robotCount: count, calibrationMode: mode })
      setResult(answer); setSelected(0)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  const picked = result?.robots[selected]
  return <section className="part-geometry" id="part-geometry">
    <h2>Faz 12 · Ortak parça geometrisi</h2>
    <p>Örnek parçanın dünya pozu ve her robotun parçaya göre TCP kavrama pozu ile baz çerçevesindeki hedefi hesaplayın. Referans URDF ve örnek hücre yerleşimi kullanılır; gerçek KRC2/KRC4 robotlarına komut gönderilmez.</p>
    <div className="part-geometry-controls">
      <label>Referans kol sayısı<select id="geometry-count" value={count} onChange={e => setCount(Number(e.target.value) as 2 | 6)}><option value="2">2 kol · ilk deney</option><option value="6">6 kol</option></select></label>
      <label>Baz kalibrasyon deneyi<select id="geometry-mode" value={mode} onChange={e => setMode(e.target.value as Request['calibrationMode'])}><option value="none">Hata yok</option><option value="r02_shift_5mm">R02 dünya X +5 mm</option><option value="r02_yaw_2deg">R02 baz açısı +2°</option></select></label>
      <button id="geometry-run" onClick={run} disabled={busy}>{busy ? 'Hesaplanıyor' : 'TCP hedeflerini hesapla'}</button>
    </div>
    {error && <p id="geometry-error" role="alert">Geometri hesaplanamadı: {error}</p>}
    {result && <>
      <div className="part-geometry-facts" data-source={result.source}><span>{result.robotCount} referans kol</span><span>Parça dünya XYZ: {xyz(result.worldToPart.translationM)} m</span><span>R02 hata deneyi: {mode === 'none' ? 'yok' : mode === 'r02_shift_5mm' ? '+5 mm' : '+2°'}</span></div>
      <p className="part-geometry-note">Hedef: BᵢTₜ꜀ₚ = (WTBᵢ)⁻¹ · WTP · PTₜ꜀ₚᵢ. Kırmızı işaret varsa yalnız enjekte edilen baz hatasının öngörülen TCP etkisini gösterir. Ekrandaki küp gerçek parçanın şekli değildir.</p>
      <GeometryScene result={result} active={active} />
      <div className="part-geometry-table"><table id="geometry-robots"><thead><tr><th>Robot</th><th>Baz dünya XYZ (m)</th><th>Baz yaw (°)</th><th>Hedef baz TCP XYZ (m)</th><th>Nominal konum hatası (mm)</th><th>Enjekte konum hatası (mm)</th><th>Enjekte yönelim hatası (°)</th></tr></thead><tbody>{result.robots.map(robot => <tr key={robot.robotId}><td>{robot.robotId}</td><td>{xyz(robot.baseWorldPose.translationM)}</td><td>{deg(Math.atan2(robot.baseWorldPose.rotationMatrix[1][0], robot.baseWorldPose.rotationMatrix[0][0]))}</td><td>{xyz(robot.targetBaseToTcp.translationM)}</td><td>{(robot.nominalError.positionM * 1000).toFixed(6)}</td><td>{(robot.perturbedError.positionM * 1000).toFixed(3)}</td><td>{deg(robot.perturbedError.orientationRad)}</td></tr>)}</tbody></table></div>
      <label>Çerçeve ayrıntısı<select id="geometry-selected" value={selected} onChange={e => setSelected(Number(e.target.value))}>{result.robots.map((robot, index) => <option key={robot.robotId} value={index}>{robot.robotId}</option>)}</select></label>
      {picked && <div className="part-geometry-detail"><p>{picked.robotId} hedef dünya TCP XYZ: {xyz(picked.desiredWorldToTcp.translationM)} m · IK eklemleri: {picked.jointRadians.map(value => deg(value)).join(', ')}°</p><details><summary>Hedef baz TCP yönelim matrisi</summary><pre>{JSON.stringify(picked.targetBaseToTcp.rotationMatrix, null, 2)}</pre></details></div>}
      <small>URDF SHA-256: {result.modelSha256} · Örnek yerleşim SHA-256: {result.layoutSha256}</small>
    </>}
  </section>
}
