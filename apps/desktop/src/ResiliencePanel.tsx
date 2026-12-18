import { useState } from 'react'

type Scenario = 'normal' | 'coordinator_crash' | 'link_loss' | 'controller_freeze' | 'data_corruption'
type OperatorAction = 'none' | 'acknowledge' | 'restart'
type Request = { schemaVersion: 1; command: 'run_virtual_resilience'; robotCount: number; scenario: Scenario; operatorAction: OperatorAction }
type Robot = { id: string; state: string; health: string }
type Event = { eventSeq: number; simTimeNs: number; action: string; outcome: string; robotId: string | null; groupState: string;
  coordinatorState: string; restartLocked: boolean; runEpoch: number; robots: Robot[] }
type Result = { schemaVersion: 1; mode: 'simulation'; source: 'virtual_supervisor_model'; robotCount: number; scenario: Scenario;
  operatorAction: OperatorAction; groupState: string; restartLocked: boolean; runEpoch: number; cancelReason: string | null;
  faultDetectedTimeNs: number | null; cancelTimeNs: number | null; firstStartTimeNs: number; restartTimeNs: number | null;
  affectedRobotId: string | null; checksumValid: boolean | null; timeline: Event[] }
declare global { interface StudioAPI { runResilience: (request: Request) => Promise<Result> } }

const scenarios: Record<Scenario, string> = {
  normal: 'Normal sanal çalışma', coordinator_crash: 'Sanal koordinatör çökmesi', link_loss: 'Son robot bağlantı kopması',
  controller_freeze: 'Son robot donması', data_corruption: 'Son robot veri bozulması'
}
const actions: Record<OperatorAction, string> = {
  none: 'Elle işlem yok', acknowledge: 'Arıza giderildi + operatör onayı', restart: 'Onaydan sonra açıkça yeniden başlat'
}
const eventNames: Record<string, string> = {
  created: 'Grup oluşturuldu', ready: 'Robot hazır', barrier: 'Hazır bariyeri açıldı', start: 'Grup başladı', complete: 'Grup tamamlandı',
  coordinator_crash_injected: 'Koordinatör çökmesi enjekte edildi', link_loss_injected: 'Bağlantı kopması enjekte edildi',
  controller_freeze_injected: 'Kontrolör donması enjekte edildi', data_corruption_injected: 'Bozuk veri enjekte edildi',
  supervisor_heartbeat_timeout: 'Gözetmen heartbeat zaman aşımı', link_timeout: 'Bağlantı zaman aşımı',
  controller_heartbeat_timeout: 'Kontrolör heartbeat zaman aşımı', checksum_mismatch: 'Checksum uyuşmazlığı',
  group_cancelled: 'Grup iptal edildi', automatic_restart_attempt: 'Otomatik yeniden başlama denemesi',
  fault_clear_injected: 'Arıza giderildi varsayımı', operator_acknowledged: 'Operatör onayı',
  manual_restart_requested: 'Elle yeniden başlatma isteği'
}
const stateNames: Record<string, string> = { waiting: 'Bekliyor', ready: 'Hazır', running: 'Çalışıyor', completed: 'Tamamlandı', cancelled: 'İptal' }
const healthNames: Record<string, string> = { healthy: 'Sağlıklı', disconnected: 'Bağlantı yok', frozen: 'Dondu', corrupt_data: 'Bozuk veri' }
const groupNames: Record<string, string> = { preparing: 'Hazırlanıyor', scheduled: 'Planlandı', running: 'Çalışıyor', completed: 'Tamamlandı', cancelled: 'İptal' }
const outcomeNames: Record<string, string> = { accepted: 'Kabul', released: 'Açıldı', heartbeat_stopped: 'Heartbeat kesildi',
  messages_stopped: 'Mesajlar kesildi', checksum_invalid: 'Checksum geçersiz', fault_detected: 'Arıza algılandı',
  restart_locked: 'Yeniden başlatma kilitlendi', blocked_by_interlock: 'Kilit engelledi',
  conditions_restored: 'Koşullar düzeldi varsayıldı', interlock_released: 'Kilit açıldı' }
const ms = (ns: number | null) => ns === null ? '—' : `${(ns / 1e6).toFixed(0)} ms`

export function ResiliencePanel() {
  const [count, setCount] = useState(6)
  const [scenario, setScenario] = useState<Scenario>('coordinator_crash')
  const [action, setAction] = useState<OperatorAction>('none')
  const [result, setResult] = useState<Result | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError(''); setResult(null)
    try {
      const reply = await window.studio.runResilience({ schemaVersion: 1, command: 'run_virtual_resilience', robotCount: count, scenario, operatorAction: action })
      setResult(reply); setSelected(reply.timeline.length - 1)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  const event = result?.timeline[selected]
  return <section className="resilience-panel" id="resilience-panel">
    <h2>Faz 15 · Sanal arıza ve yeniden başlatma kilidi</h2>
    <p>Örnek gözetmen bir arızayı algıladığında sanal grubun tamamını iptal eder. Otomatik yeniden başlatma o deneyde kilitlenir. Her çalıştırma bağımsız sanal deneydir; bu ekran kontrolörlere durdurma ya da hareket komutu göndermez.</p>
    <div className="resilience-controls">
      <label>Robot sayısı<select id="resilience-count" value={count} onChange={e => setCount(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Arıza<select id="resilience-scenario" value={scenario} onChange={e => { const next = e.target.value as Scenario; setScenario(next); if (next === 'normal') setAction('none') }}>{Object.entries(scenarios).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Örnek elle işlem<select id="resilience-action" value={action} disabled={scenario === 'normal'} onChange={e => setAction(e.target.value as OperatorAction)}>{Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button id="resilience-run" onClick={run} disabled={busy}>{busy ? 'Hesaplanıyor' : 'Arıza deneyini çalıştır'}</button>
    </div>
    {error && <p id="resilience-error" role="alert">Deney çalışmadı: {error}</p>}
    {result && event && <>
      <div className="resilience-facts" data-state={result.groupState} data-lock={String(result.restartLocked)} data-source={result.source}>
        <strong>{result.groupState === 'cancelled' ? 'Grup iptal edildi' : 'Grup tamamlandı'}</strong>
        <span>Kilit: {result.restartLocked ? 'Kapalı, yeniden başlatma engelli' : 'Açık'}</span>
        <span>{result.robotCount} sanal robot</span><span>Başlangıç: {ms(result.firstStartTimeNs)}</span>
        <span>Arıza algısı: {ms(result.faultDetectedTimeNs)}</span><span>İptal: {ms(result.cancelTimeNs)}</span>
        <span>İkinci başlangıç: {ms(result.restartTimeNs)}</span>
      </div>
      <p className="resilience-note">Arıza ve arızanın giderilmesi bu modelde enjekte edilir. Koordinatör çökmesini örnek gözetmen 20 ms sanal heartbeat süresinden sonra algılar. Gerçek KRC2/KRC4 duruşu, PROFINET davranışı veya bağımsız emniyet sistemi doğrulanmadı.</p>
      <label className="resilience-step">Olay {selected + 1}/{result.timeline.length}<input id="resilience-step" type="range" min="0" max={result.timeline.length - 1} value={selected} onChange={e => setSelected(Number(e.target.value))} /></label>
      <p id="resilience-detail">{ms(event.simTimeNs)} · {eventNames[event.action] ?? event.action} · {outcomeNames[event.outcome] ?? event.outcome} · dönem {event.runEpoch} · kilit {event.restartLocked ? 'kapalı' : 'açık'}</p>
      <div className="resilience-robots" id="resilience-robots">{event.robots.map(robot => <article key={robot.id} data-state={robot.state}><strong>{robot.id}</strong><span>{stateNames[robot.state] ?? robot.state}</span><small>{healthNames[robot.health] ?? robot.health}</small></article>)}</div>
      <div className="resilience-table"><table id="resilience-events"><thead><tr><th>#</th><th>Sanal saat</th><th>Olay</th><th>Robot</th><th>Sonuç</th><th>Grup</th><th>Kilit</th></tr></thead><tbody>{result.timeline.map(item => <tr key={item.eventSeq} data-action={item.action}><td>{item.eventSeq}</td><td>{ms(item.simTimeNs)}</td><td>{eventNames[item.action] ?? item.action}</td><td>{item.robotId ?? 'Grup'}</td><td>{outcomeNames[item.outcome] ?? item.outcome}</td><td>{groupNames[item.groupState] ?? item.groupState}</td><td>{item.restartLocked ? 'Kapalı' : 'Açık'}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
