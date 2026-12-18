import { useEffect, useMemo, useState } from 'react'

type Fault = 'none' | 'disconnect' | 'stale' | 'reconnect'
type Sample = { schemaVersion: 1; source: 'simulation'; mode: 'simulation'; robotId: string; sequence: number; adapterSequence: number; sampleTimeNs: number; receiveTimeNs: number; stage: string; state: string; quality: 'good' | 'stale' | 'disconnected'; jointRad: null; tcpPose: null; io: null; controllerMode: null; alarms: [] }
type Diagnostic = { index: number; robotId: string; kind: string; sequence?: number; quality?: string; delayNs?: number; firstSequence?: number; lastSequence?: number }
type SessionSummary = { schemaVersion: 1; id: string; createdAt: string; robotCount: number; fault: Fault; sampleCount: number; sha256: string }
type Session = SessionSummary & { samples: Sample[]; analysis: { schemaVersion: 1; source: 'simulation'; sampleCount: number; diagnostics: Diagnostic[] } }
declare global { interface StudioAPI {
  listTelemetrySessions: () => Promise<SessionSummary[]>;
  recordTelemetry: (robotCount: number, fault: Fault) => Promise<Session>;
  getTelemetrySession: (id: string) => Promise<Session>;
} }

const stageNames: Record<string, string> = { initial: 'İlk durum', connected: 'Bağlandı', prepared: 'Hazırlandı', started: 'Başladı', first_tick: 'İlk saat adımı', fault_injected: 'Arıza uygulandı', after_fault: 'Arıza sonrası', completed: 'Tamamlandı', reconnected: 'Yeniden bağlandı' }
const stateNames: Record<string, string> = { disconnected: 'Bağlantı yok', idle: 'Boşta', ready: 'Hazır', running: 'Çalışıyor', completed: 'Tamamlandı' }
const qualityNames: Record<string, string> = { good: 'Güncel', stale: 'Eski veri', disconnected: 'Bağlantı yok' }
const diagNames: Record<string, string> = { missing: 'Eksik sıra', duplicate: 'Yinelenen örnek', out_of_order: 'Sırasız örnek', delayed: 'Gecikmiş örnek', receive_time_regression: 'Alma zamanı geri gitti', quality: 'Veri kalitesi' }

export function TelemetryPanel({ active = true }: { active?: boolean }) {
  const [robotCount, setRobotCount] = useState(6)
  const [fault, setFault] = useState<Fault>('stale')
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { if (!active) setPlaying(false) }, [active])
  useEffect(() => { window.studio.listTelemetrySessions().then(setSessions).catch(e => setMessage(String(e))) }, [])
  const stages = useMemo(() => {
    if (!session) return []
    const result: Sample[][] = []
    for (const sample of session.samples) {
      if (!result.length || result.at(-1)?.[0].sequence !== sample.sequence) result.push([])
      result.at(-1)!.push(sample)
    }
    return result
  }, [session])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setStepIndex(index => {
      if (index >= stages.length - 1) { setPlaying(false); return index }
      return index + 1
    }), 700)
    return () => window.clearInterval(timer)
  }, [playing, stages.length])
  const current = stages[stepIndex] ?? []
  const currentDiagnostics = session?.analysis.diagnostics.filter(item => current.some(sample => sample.robotId === item.robotId && session.samples[item.index] === sample)) ?? []

  const record = async () => {
    setBusy(true); setPlaying(false)
    try {
      const saved = await window.studio.recordTelemetry(robotCount, fault)
      setSession(saved); setStepIndex(0)
      setSessions(await window.studio.listTelemetrySessions())
      setMessage(`${saved.robotCount} sanal robot için ${saved.sampleCount} örnek kaydedildi. Gerçek kontrolör verisi yok.`)
    } catch (e) { setMessage('Kayıt oluşturulamadı. ' + String(e)) }
    finally { setBusy(false) }
  }
  const load = async (id: string) => {
    setPlaying(false)
    if (!id) { setSession(null); return }
    setBusy(true)
    try {
      const loaded = await window.studio.getTelemetrySession(id)
      setSession(loaded); setStepIndex(0)
      setMessage(`Kayıtlı ${loaded.sampleCount} örnek bütünlük kontrolünden sonra açıldı. Tekrar oynatma kayıtlı veriyi kullanır.`)
    } catch (e) { setMessage('Kayıt açılamadı. ' + String(e)) }
    finally { setBusy(false) }
  }
  return <section className="telemetry" aria-label="Telemetri ve teşhis">
    <h1>Telemetri ve teşhis</h1>
    <p>Bu bölüm C++ sanal senaryolarının durum anlık görüntülerini kaydeder. Eksen, TCP, I/O, gerçek kontrolör modu ve gerçek alarm verisi henüz bulunmadığı için boş gösterilir. Zaman damgaları sanal saattedir.</p>
    <div className="telemetry-controls">
      <label>Robot sayısı<select id="telemetry-count" value={robotCount} onChange={e => setRobotCount(Number(e.target.value))}>{[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <label>Senaryo<select id="telemetry-fault" value={fault} onChange={e => setFault(e.target.value as Fault)}><option value="none">Normal</option><option value="stale">Son robotun verisi eskir</option><option value="disconnect">Son robotun bağlantısı kopar</option><option value="reconnect">Son robot yeniden bağlanır</option></select></label>
      <button id="telemetry-record" disabled={busy} onClick={() => void record()}>Sanal oturumu kaydet</button>
      <label>Kayıtlı oturum<select id="telemetry-session" value={session?.id ?? ''} onChange={e => void load(e.target.value)}><option value="">Oturum seçin</option>{sessions.map(item => <option key={item.id} value={item.id}>{item.createdAt} · {item.robotCount} robot · {item.fault}</option>)}</select></label>
    </div>
    <p role="status" id="telemetry-message">{message}</p>
    {session && <div className="telemetry-recording">
      <div className="telemetry-summary"><span><b>{session.sampleCount}</b> kayıtlı örnek</span><span><b>{session.analysis.diagnostics.length}</b> teşhis olayı</span><span><b>{session.robotCount}</b> sanal robot</span></div>
      <p>SHA-256 <code>{session.sha256}</code></p>
      <div className="telemetry-playback">
        <label>Tekrar oynatma adımı<select id="telemetry-step" value={stepIndex} onChange={e => { setPlaying(false); setStepIndex(Number(e.target.value)) }}>{stages.map((group, index) => <option key={index} value={index}>{index + 1}. {stageNames[group[0].stage] ?? group[0].stage} · {(group[0].sampleTimeNs / 1e9).toFixed(1)} s</option>)}</select></label>
        <button id="telemetry-play" className="secondary" onClick={() => { if (stepIndex >= stages.length - 1) setStepIndex(0); setPlaying(true) }} disabled={playing || stages.length < 2}>Oynat</button>
        <button id="telemetry-pause" className="secondary" onClick={() => setPlaying(false)} disabled={!playing}>Duraklat</button>
      </div>
      <h2>{current[0] ? stageNames[current[0].stage] ?? current[0].stage : '—'}</h2>
      <div className="telemetry-table-wrap"><table><thead><tr><th>Robot</th><th>Durum</th><th>Kalite</th><th>Örnek sıra</th><th>Adaptör sıra</th><th>Sanal örnek zamanı</th><th>Eksen / TCP / I/O</th></tr></thead><tbody>{current.map(sample => <tr key={sample.robotId} data-quality={sample.quality}><td>{sample.robotId}</td><td>{stateNames[sample.state] ?? sample.state}</td><td>{qualityNames[sample.quality] ?? sample.quality}</td><td>{sample.sequence}</td><td>{sample.adapterSequence}</td><td>{(sample.sampleTimeNs / 1e9).toFixed(3)} s</td><td>Bilinmiyor</td></tr>)}</tbody></table></div>
      <h3>Bu adımın teşhisleri</h3>
      {currentDiagnostics.length ? <ul>{currentDiagnostics.map((item, index) => <li key={index}>{item.robotId}: {diagNames[item.kind] ?? item.kind}{item.quality ? ` · ${qualityNames[item.quality] ?? item.quality}` : ''}{item.delayNs !== undefined ? ` · ${item.delayNs} ns` : ''}</li>)}</ul> : <p>Sıra veya kalite uyarısı yok.</p>}
    </div>}
  </section>
}
