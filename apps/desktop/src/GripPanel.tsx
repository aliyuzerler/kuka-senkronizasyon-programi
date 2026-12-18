import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Mode = 'rigid' | 'contact' | 'com_shift' | 'grip_loss' | 'overconstraint'
type Request = { schemaVersion: 1; command: 'grip_fixture'; gripCount: 2 | 6; mode: Mode }
type Frame = { step: number; physicsTimeNs: number; partPositionM: number[]; partQuaternionWxyz: number[]; partCenterDisplacementM: number;
  gripRelativePositionErrorM: number[]; maxGripRelativePositionErrorM: number; partOrientationChangeRad: number;
  contactCount: number; gripForceWorldN: number[][]; gripTorqueWorldNm: number[][]; gripVerticalForceN: number[];
  equalityConstraintRows: number; weldSolverMultipliers: (number[] | null)[] }
type Run = { schemaVersion: 1; source: 'illustrative_grip_fixture'; engine: 'MuJoCo'; engineVersion: string; fixtureSha256: string;
  gripCount: 2 | 6; mode: Mode; partMassKg: number; partHalfSizeM: number[]; comOffsetXM: number; timestepNs: number; lossStep: number | null; frames: Frame[] }
declare global { interface StudioAPI { runGrip: (request: Request) => Promise<Run> } }

const seconds = (ns: number) => (ns / 1e9).toFixed(2) + ' s'
const mm = (m: number) => (m * 1000).toFixed(2)

function GripScene({ run, frame, active }: { run: Run | null; frame: Frame | null; active: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!active || !run || !frame || !hostRef.current) return
    const host = hostRef.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch (e) { setError(String(e)); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x0b1522)
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 1.4))
    const light = new THREE.DirectionalLight(0xffffff, 1.8); light.position.set(1, -1, 2); scene.add(light)
    const objects: THREE.Object3D[] = []
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.01), new THREE.MeshStandardMaterial({ color: 0x273b50 }))
    floor.position.set(0, 0, -0.005); scene.add(floor); objects.push(floor)
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.1), new THREE.MeshStandardMaterial({ color: 0xffb967 }))
    part.position.set(frame.partPositionM[0], frame.partPositionM[1], frame.partPositionM[2])
    const [w, x, y, z] = frame.partQuaternionWxyz
    part.quaternion.set(x, y, z, w); scene.add(part); objects.push(part)
    const released = run.mode === 'grip_loss' && frame.step >= (run.lossStep ?? Infinity)
    const yPositions = run.gripCount === 2 ? [0] : [-0.06, 0, 0.06]
    let padIndex = 0
    for (const side of [-1, 1]) for (const padY of yPositions) {
      const color = released ? 0xff6f6f : run.mode === 'rigid' ? 0x79a8ff : padIndex < run.gripCount / 2 ? 0x5ad8bf : 0xd698ff
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.04, run.gripCount === 2 ? 0.14 : 0.056, 0.08),
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: released ? 0.4 : 0.8 }))
      pad.position.set(side * 0.1195, padY, 0.55); scene.add(pad); objects.push(pad); padIndex++
    }
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 20)
    camera.up.set(0, 0, 1); camera.position.set(0.8, -0.9, 0.85)
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.target.set(0, 0, 0.32); controls.update()
    const resize = () => { if (!host.clientWidth || !host.clientHeight) return; camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight, false) }
    const observer = new ResizeObserver(resize); observer.observe(host); resize()
    let handle = 0
    const draw = () => { handle = requestAnimationFrame(draw); controls.update(); renderer.render(scene, camera) }
    draw()
    return () => {
      cancelAnimationFrame(handle); observer.disconnect(); controls.dispose()
      for (const object of objects) if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(material => material.dispose()) }
      renderer.dispose(); host.removeChild(renderer.domElement)
    }
  }, [run, frame, active])
  return <><div className="grip-canvas" ref={hostRef} aria-label="MuJoCo parça ve kavrayıcı temaslarının 3B örnek görünümü" />{error && <p role="alert">3B görünüm açılamadı: {error}</p>}</>
}

export function GripPanel({ active = true }: { active?: boolean }) {
  const [count, setCount] = useState<2 | 6>(2)
  const [mode, setMode] = useState<Mode>('contact')
  const [run, setRun] = useState<Run | null>(null)
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const calculate = async () => {
    setBusy(true); setError(''); setRun(null)
    try {
      const result = await window.studio.runGrip({ schemaVersion: 1, command: 'grip_fixture', gripCount: count, mode })
      setRun(result); setIndex(result.frames.length - 1)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  const frame = run?.frames[index] ?? null
  const verticalSum = frame?.gripVerticalForceN.reduce((total, value) => total + value, 0) ?? 0
  return <section className="grip-panel" id="grip-panel">
    <h2>Faz 13 · Örnek parça taşıma fiziği</h2>
    <p>MuJoCo'da 1 kg örnek parçayı sabit kavrayıcı yüzeyleriyle deneyin. İdeal rijit bağ ve sürtünmeli esnek temas ayrı modellerdir; gerçek robot kollarının dinamiği veya kavrama geometrisi değildir.</p>
    <div className="grip-controls">
      <label>Kavrayıcı sayısı<select id="grip-count" value={count} onChange={e => setCount(Number(e.target.value) as 2 | 6)}><option value="2">2 kavrayıcı</option><option value="6">6 kavrayıcı</option></select></label>
      <label>Deney<select id="grip-mode" value={mode} onChange={e => setMode(e.target.value as Mode)}><option value="contact">Esnek sürtünmeli temas</option><option value="rigid">İdeal rijit bağ</option><option value="com_shift">Kütle merkezi +30 mm</option><option value="grip_loss">0.5 s'de tüm kavrayıcılar bırakır</option><option value="overconstraint">Uyumsuz rijit hedef · ret</option></select></label>
      <button id="grip-run" onClick={calculate} disabled={busy}>{busy ? 'Hesaplanıyor' : 'MuJoCo deneyini çalıştır'}</button>
    </div>
    {error && <p id="grip-error" role="alert">Deney reddedildi: {error}</p>}
    {run && frame && <>
      <div className="grip-facts" data-source={run.source}><span>MuJoCo {run.engineVersion}</span><span>{run.gripCount} kavrayıcı</span><span>t = {seconds(frame.physicsTimeNs)}</span><span>Parça Z = {frame.partPositionM[2].toFixed(4)} m</span><span>En büyük pad/parça referans farkı = {mm(frame.maxGripRelativePositionErrorM)} mm</span></div>
      <p className="grip-note">Temas modunda kuvvetler MuJoCo temas çözücüsünden gelir. Rijit modda temas yok; tabloda ayrı sütundaki eşitlik kısıtı çarpanları gösterilir. Bunlar robot tork sensörü veya saha yük paylaşımı ölçümü değildir.</p>
      <GripScene run={run} frame={frame} active={active} />
      <label className="grip-step">Fizik örneği: {seconds(frame.physicsTimeNs)} · adım {frame.step}<input id="grip-step" type="range" min="0" max={run.frames.length - 1} value={index} onChange={e => setIndex(Number(e.target.value))} /></label>
      <div className="grip-facts"><span>Temas sayısı: {frame.contactCount}</span><span>Eşitlik kısıtı satırı: {frame.equalityConstraintRows}</span><span>Dikey temas toplamı: {verticalSum.toFixed(3)} N</span><span>Ağırlık: {(run.partMassKg * 9.81).toFixed(3)} N</span></div>
      <div className="grip-table"><table id="grip-forces"><thead><tr><th>Kavrayıcı</th><th>Temas Fx (N)</th><th>Temas Fz (N)</th><th>Temas tork normu (Nm)</th><th>Pad/parça farkı (mm)</th><th>Rijit kısıt dikey çarpanı</th></tr></thead><tbody>{frame.gripForceWorldN.map((force, i) => <tr key={i}><td>G{i + 1}</td><td>{force[0].toFixed(3)}</td><td>{force[2].toFixed(3)}</td><td>{Math.hypot(...frame.gripTorqueWorldNm[i]).toFixed(3)}</td><td>{mm(frame.gripRelativePositionErrorM[i])}</td><td>{frame.weldSolverMultipliers[i]?.[2].toFixed(3) ?? '—'}</td></tr>)}</tbody></table></div>
      <div className="grip-table"><table id="grip-timeline"><thead><tr><th>Fizik zamanı</th><th>Parça Z (m)</th><th>En büyük pad/parça farkı (mm)</th><th>Temas</th><th>Toplam dikey temas (N)</th></tr></thead><tbody>{run.frames.map((item, itemIndex) => <tr key={item.step} data-selected={itemIndex === index} onClick={() => setIndex(itemIndex)}><td>{seconds(item.physicsTimeNs)}</td><td>{item.partPositionM[2].toFixed(4)}</td><td>{mm(item.maxGripRelativePositionErrorM)}</td><td>{item.contactCount}</td><td>{item.gripVerticalForceN.reduce((sum, value) => sum + value, 0).toFixed(3)}</td></tr>)}</tbody></table></div>
      <small>Fixture SHA-256: {run.fixtureSha256} · adım: {seconds(run.timestepNs)} · başlangıç parça Z: 0.5500 m</small>
    </>}
  </section>
}
