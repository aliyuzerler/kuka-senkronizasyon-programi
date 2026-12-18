import { useState } from 'react'

type Scenario = 'normal' | 'delayed_ready' | 'missing_ready' | 'duplicate_ready' | 'timeout' | 'group_cancel'
type Request = { schemaVersion: 1; command: 'coordinate_virtual'; robotCount: number; scenario: Scenario }
type Robot = { id: string; state: 'waiting' | 'ready' | 'running' | 'completed' | 'cancelled' }
type TimelineItem = { simTimeNs: number; action: string; robotId: string | null; outcome: string; groupState: string; readyCount: number; robots: Robot[] }
type Result = { schemaVersion: 1; mode: 'simulation'; source: 'virtual_barrier_model'; robotCount: number; scenario: Scenario; assumptions: { readyDeadlineNs: number; startDelayNs: number; runDurationNs: number; baselineReadyFirstNs: number; baselineReadySpacingNs: number }; groupState: string; readyRobotIds: string[]; barrierTimeNs: number | null; scheduledStartTimeNs: number | null; commonStartTimeNs: number | null; completionTimeNs: number | null; cancelTimeNs: number | null; cancelReason: string | null; finalSimTimeNs: number; robots: Robot[]; timeline: TimelineItem[] }
declare global { interface StudioAPI { runCoordination: (request: Request) => Promise<Result> } }

const names: Record<Scenario, string> = { normal: 'Normal', delayed_ready: 'Geciken hazır sinyali', missing_ready: 'Eksik hazır sinyali', duplicate_ready: 'Tekrar hazır mesajı', timeout: 'Zaman aşımı', group_cancel: 'Grup iptali' }
const stateNames: Record<string, string> = { waiting: 'Hazır bekliyor', ready: 'Hazır', running: 'Çalışıyor', completed: 'Tamamladı', cancelled: 'İptal' }
const actionNames: Record<string, string> = { created: 'Grup oluşturuldu', ready: 'Hazır sinyali', barrier: 'Bariyer açıldı', start_scheduled: 'Başlangıç planlandı', start: 'Ortak başlatma', complete: 'Grup tamamlandı', deadline: 'Hazır süresi doldu', cancel: 'Grup iptali' }
const outcomeNames: Record<string, string> = { accepted: 'Kabul', released: 'Açıldı', group_cancelled: 'Grup iptal edildi', duplicate_ignored: 'Tekrar yok sayıldı', ignored_after_cancel: 'İptal sonrası yok sayıldı', ignored_after_barrier: 'Bariyer sonrası yok sayıldı' }
const ms = (ns: number | null) => ns === null ? '—' : (ns / 1_000_000).toFixed(0) + ' ms'

export function CoordinationPanel() {
  const [robotCount, setRobotCount] = useState(6)
  const [scenario, setScenario] = useState<Scenario>('normal')
  const [result, setResult] = useState<Result | null>(null)
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true); setError('')
    try {
      const reply = await window.studio.runCoordination({ schemaVersion: 1, command: 'coordinate_virtual', robotCount, scenario })
      setResult(reply); setSelected(reply.timeline.length - 1)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  const snapshot = result?.timeline[selected]
  const maxTimeNs = Math.max(result?.finalSimTimeNs ?? 0, 1)
  const position = (ns: number) => `${ns / maxTimeNs * 100}%`
  return <section className="coordination" id="coordination">
    <h2>Faz 10 · Sanal koordinasyon</h2>
    <p>Hazır sinyalleri toplanır; tüm sanal robotlar hazır olmadan bariyer açılmaz. Ortak başlangıç tek sanal zaman damgasında uygulanır. Bu deney gerçek kontrolöre komut göndermez.</p>
    <div className="coordination-controls">
      <label>Robot sayısı<select id="coord-count" value={robotCount} onChange={e => setRobotCount(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Senaryo<select id="coord-scenario" value={scenario} onChange={e => setScenario(e.target.value as Scenario)}>{Object.entries(names).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <button id="coord-run" onClick={run} disabled={busy}>Zaman çizelgesini hesapla</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {result && snapshot && <>
      <div className="coordination-facts" data-source={result.source}><span>{result.robotCount} sanal robot</span><span>Senaryo: {names[result.scenario]}</span><span>Son durum: {result.groupState === 'completed' ? 'Tamamlandı' : 'İptal edildi'}</span><span>Bariyer: {ms(result.barrierTimeNs)}</span><span>Ortak başlangıç: {ms(result.commonStartTimeNs)}</span><span>{result.cancelTimeNs === null ? `Tamamlama: ${ms(result.completionTimeNs)}` : `İptal: ${ms(result.cancelTimeNs)}`}</span></div>
      <p className="coordination-note">Örnek varsayımlar: hazır son tarihi {ms(result.assumptions.readyDeadlineNs)}, bariyerden sonra başlangıç {ms(result.assumptions.startDelayNs)}, sanal çalışma süresi {ms(result.assumptions.runDurationNs)}. Kontrolör veya ağ ölçümü değildir.</p>
      <div className="coordination-chart" aria-label="Robotların ortak sanal zaman çizelgesi">
        {result.robots.map(robot => {
          const ready = result.timeline.find(item => item.action === 'ready' && item.robotId === robot.id && item.outcome === 'accepted')
          return <div className="coordination-chart-row" key={robot.id}><strong>{robot.id}</strong><div className="coordination-track">
            {ready && <span className="coordination-marker ready" style={{ left: position(ready.simTimeNs) }} title={`${robot.id} hazır: ${ms(ready.simTimeNs)}`} />}
            {result.commonStartTimeNs !== null && <span className="coordination-marker start" style={{ left: position(result.commonStartTimeNs) }} title={`${robot.id} ortak başlangıç: ${ms(result.commonStartTimeNs)}`} />}
            {result.completionTimeNs !== null && <span className="coordination-marker complete" style={{ left: position(result.completionTimeNs) }} title={`${robot.id} tamamlandı: ${ms(result.completionTimeNs)}`} />}
            {result.cancelTimeNs !== null && <span className="coordination-marker cancel" style={{ left: position(result.cancelTimeNs) }} title={`${robot.id} iptal: ${ms(result.cancelTimeNs)}`} />}
          </div></div>
        })}
        <div className="coordination-legend">● Hazır &nbsp; ◆ Ortak başlatma &nbsp; ■ Tamamla &nbsp; × İptal</div>
      </div>
      <label className="coordination-step">Olay {selected + 1}/{result.timeline.length}<input id="coord-step" type="range" min="0" max={result.timeline.length - 1} value={selected} onChange={e => setSelected(Number(e.target.value))} /></label>
      <p id="coord-detail">Sanal saat {ms(snapshot.simTimeNs)} · {actionNames[snapshot.action]}{snapshot.robotId ? ` · ${snapshot.robotId}` : ''} · {outcomeNames[snapshot.outcome]} · hazır {snapshot.readyCount}/{result.robotCount}</p>
      <div className="coordination-robots" id="coord-robots">{snapshot.robots.map(robot => <article key={robot.id} data-state={robot.state}><strong>{robot.id}</strong><span>{stateNames[robot.state]}</span></article>)}</div>
      <div className="coordination-table"><table id="coord-events"><thead><tr><th>Sanal saat</th><th>Olay</th><th>Robot</th><th>Sonuç</th><th>Hazır</th></tr></thead><tbody>{result.timeline.map((item, index) => <tr key={index} data-action={item.action}><td>{ms(item.simTimeNs)}</td><td>{actionNames[item.action]}</td><td>{item.robotId ?? 'Grup'}</td><td>{outcomeNames[item.outcome]}</td><td>{item.readyCount}/{result.robotCount}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
