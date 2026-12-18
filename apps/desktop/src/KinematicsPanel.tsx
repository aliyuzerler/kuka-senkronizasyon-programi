import React, { useEffect, useState } from 'react'

type Pose = { translationM: number[]; rotationMatrix: number[][] }
type ModelReply = { jointNames: string[]; jointLimits: { lowerRadians: number[]; upperRadians: number[] }; modelSha256: string; reachUpperBoundM: number }
type FkReply = { baseToTool0: Pose; singularity: { sigmaMin: number; nearSingular: boolean }; modelSha256: string }
type IkReply = { status: 'solved' | 'unreachable' | 'no_solution_found'; jointRadians?: number[]; residual?: number; reason?: string }
const base = { schemaVersion: 1, modelId: 'reference-kr6r900sixx' }
const toRad = (degrees: number) => degrees * Math.PI / 180
const toDeg = (radians: number) => radians * 180 / Math.PI

export function KinematicsPanel() {
  const [model, setModel] = useState<ModelReply | null>(null)
  const [angles, setAngles] = useState<number[]>([0, 0, 0, 0, 0, 0])
  const [fk, setFk] = useState<FkReply | null>(null)
  const [ik, setIk] = useState<IkReply | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    window.studio.runReferenceKinematics({ ...base, command: 'model' }).then(value => setModel(value as ModelReply)).catch(e => setError(String(e)))
  }, [])
  const calculate = async () => {
    setBusy(true); setError(''); setIk(null)
    try {
      const reply = await window.studio.runReferenceKinematics({ ...base, command: 'fk', jointRadians: angles.map(toRad) })
      setFk(reply as FkReply)
    } catch (e) { setError(String(e)); setFk(null) }
    finally { setBusy(false) }
  }
  const solve = async () => {
    if (!fk || !model) return
    setBusy(true); setError('')
    try {
      const offsets = [5, -5, 5, 5, -5, 5]
      const seed = angles.map((angle, index) => Math.max(model.jointLimits.lowerRadians[index] + 0.001,
        Math.min(model.jointLimits.upperRadians[index] - 0.001, toRad(angle + offsets[index]))))
      const reply = await window.studio.runReferenceKinematics({ ...base, command: 'ik',
        targetBaseToTool0: fk.baseToTool0, seedRadians: seed })
      setIk(reply as IkReply)
    } catch (e) { setError(String(e)); setIk(null) }
    finally { setBusy(false) }
  }
  return <section className="kinematics" id="kinematics">
    <h2>Faz 07 · Model tabanlı kinematik</h2>
    <p>Bu deney sabit bir <strong>KR 6 R900 sixx referans URDF</strong> kullanır. Envanterdeki R01–R06 robotlarına ait model, baz ve takım ölçüleri henüz doğrulanmadı. Hesaplar robota komut göndermez.</p>
    {model && <div className="kin-model"><span>Model: referans KR 6 R900 sixx</span><span>Eksen: 6</span><span>Birim: m ve rad (girişler °)</span><small>URDF SHA-256: {model.modelSha256}</small></div>}
    <div className="kin-joints">{angles.map((value, index) => <label key={index}>A{index + 1} (°)
      <input type="number" step="1" value={value} onChange={e => {
        const next = [...angles]; next[index] = Number(e.target.value); setAngles(next); setFk(null); setIk(null)
      }} aria-label={'A' + (index + 1) + ' derece'} />
      {model && <small>{toDeg(model.jointLimits.lowerRadians[index]).toFixed(0)}° … {toDeg(model.jointLimits.upperRadians[index]).toFixed(0)}°</small>}
    </label>)}</div>
    <div className="kin-actions"><button id="kin-fk" disabled={busy || !model} onClick={calculate}>İleri kinematik hesapla</button>
      <button id="kin-ik" className="secondary" disabled={busy || !fk} onClick={solve}>Aynı hedef için ters kinematik çöz</button></div>
    {error && <p role="alert">Hesaplama başarısız: {error}</p>}
    {fk && <div className="kin-result"><h3>base_link → tool0</h3>
      <p>Konum: X {fk.baseToTool0.translationM[0].toFixed(6)} m · Y {fk.baseToTool0.translationM[1].toFixed(6)} m · Z {fk.baseToTool0.translationM[2].toFixed(6)} m</p>
      <p>Jacobian σmin: {fk.singularity.sigmaMin.toExponential(3)} · {fk.singularity.nearSingular ? 'Sayısal tekillik eşiğinde' : 'Eşiğin üzerinde'}</p>
      <small>Eşik 1×10⁻⁶; karışık metre/radyan Jacobian için sayısal göstergedir.</small>
      <details><summary>Yönelim matrisi</summary><pre>{fk.baseToTool0.rotationMatrix.map(row => row.map(v => v.toFixed(6)).join('   ')).join('\n')}</pre></details>
    </div>}
    {ik && <div className="kin-result" id="kin-ik-result"><h3>Ters kinematik sonucu</h3>
      <p>{ik.status === 'solved' ? 'Çözüm bulundu' : ik.status === 'unreachable' ? 'Hedef erişilemez' : 'Yerel çözücü çözüm bulamadı'}</p>
      {ik.jointRadians && <p>Eksenler: {ik.jointRadians.map(v => toDeg(v).toFixed(3) + '°').join(' · ')}</p>}
      {ik.residual !== undefined && <p>SE(3) artık normu: {ik.residual.toExponential(3)}</p>}
    </div>}
  </section>
}
