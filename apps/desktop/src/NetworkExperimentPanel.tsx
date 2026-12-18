import { useState } from 'react'

type Profile = 'clean' | 'delay' | 'jitter' | 'loss' | 'drift' | 'reorder' | 'combined'
type Request = { schemaVersion: 1; command: 'network_experiment'; robotCount: number; seed: number; profile: Profile }
type Event = { robotId: string; sequence: number; sendTimeNs: number; deviceTimeNs: number; receiveTimeNs: number | null; eventTimeNs: number; delayNs: number | null; disposition: 'accepted' | 'lost' | 'rejected_stale' }
type Robot = { robotId: string; sent: number; accepted: number; lost: number; rejectedStale: number; meanAcceptedDelayNs: number | null; finalDeviceClockErrorNs: number }
type Result = { schemaVersion: 1; mode: 'simulation'; source: 'illustrative_network_model'; profile: Profile; seed: number; robotCount: number; finalSimTimeNs: number; robots: Robot[]; events: Event[]; assumptions: { messagesPerRobot: number; periodNs: number; baseDelayNs: number; extraDelayNs: number; jitterRangeNs: number[]; lossCountPerRobot: number; deviceDriftPpm: number; reorderExtraDelayNs: number } }
declare global { interface StudioAPI { runNetworkExperiment: (request: Request) => Promise<Result> } }

const names: Record<Profile, string> = { clean: 'Temiz hat', delay: 'Gecikme', jitter: 'Jitter', loss: 'Mesaj kaybı', drift: 'Cihaz saati kayması', reorder: 'Yeniden sıralama', combined: 'Birleşik kusurlar' }
const ms = (ns: number | null) => ns === null ? '—' : (ns / 1_000_000).toFixed(3)

export function NetworkExperimentPanel() {
  const [robotCount, setRobotCount] = useState(6)
  const [profile, setProfile] = useState<Profile>('clean')
  const [seed, setSeed] = useState(42)
  const [result, setResult] = useState<Result | null>(null)
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true); setError('')
    try {
      const next = await window.studio.runNetworkExperiment({ schemaVersion: 1, command: 'network_experiment', robotCount, seed, profile })
      setResult(next); setSelected(0)
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  const event = result?.events[selected]
  return <section className="network-experiment" id="network-experiment">
    <h2>Faz 09 · Sanal saat ve ağ kusurları</h2>
    <p>Bu deney, soyut telemetri mesajlarının iletimini sanal saatte hesaplar. Gerçek TCP/IP, PROFINET veya KUKA kontrolörüyle haberleşmez. Süreler ve hata oranları ölçüm değil, açıkça seçilmiş örnek varsayımlardır.</p>
    <div className="network-experiment-controls">
      <label>Robot sayısı<select id="net-count" value={robotCount} onChange={e => setRobotCount(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Ağ profili<select id="net-profile" value={profile} onChange={e => setProfile(e.target.value as Profile)}>{Object.entries(names).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
      <label>Seed<input id="net-seed" type="number" min="0" max="4294967295" step="1" value={seed} onChange={e => setSeed(Number(e.target.value))} /></label>
      <button id="net-run" onClick={run} disabled={busy}>Deneyi çalıştır</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {result && <>
      <div className="network-experiment-facts" data-source={result.source}><span>Kaynak: örnek ağ modeli</span><span>Seed: {result.seed}</span><span>Profil: {names[result.profile]}</span><span>Sanal bitiş: {ms(result.finalSimTimeNs)} ms</span></div>
      <p className="network-experiment-note">Robot başına {result.assumptions.messagesPerRobot} mesaj; dönem {ms(result.assumptions.periodNs)} ms; temel gecikme {ms(result.assumptions.baseDelayNs)} ms; ek gecikme {ms(result.assumptions.extraDelayNs)} ms; jitter {ms(result.assumptions.jitterRangeNs[0])}…{ms(result.assumptions.jitterRangeNs[1])} ms; kayıp {result.assumptions.lossCountPerRobot}/robot; cihaz saati {result.assumptions.deviceDriftPpm} ppm; yeniden sıralama ek gecikmesi {ms(result.assumptions.reorderExtraDelayNs)} ms.</p>
      <div className="network-experiment-table"><table id="net-summary"><thead><tr><th>Robot</th><th>Gönderilen</th><th>Kabul</th><th>Kayıp</th><th>Eski diye ret</th><th>Ortalama kabul gecikmesi ms</th><th>Son saat farkı µs</th></tr></thead><tbody>{result.robots.map(robot => <tr key={robot.robotId}><td>{robot.robotId}</td><td>{robot.sent}</td><td>{robot.accepted}</td><td>{robot.lost}</td><td>{robot.rejectedStale}</td><td>{ms(robot.meanAcceptedDelayNs)}</td><td>{(robot.finalDeviceClockErrorNs / 1000).toFixed(3)}</td></tr>)}</tbody></table></div>
      <label className="network-experiment-slider">Olay {selected + 1}/{result.events.length}<input id="net-event" type="range" min="0" max={result.events.length - 1} value={selected} onChange={e => setSelected(Number(e.target.value))} /></label>
      {event && <p id="net-event-detail">Sanal saat {ms(event.eventTimeNs)} ms · {event.robotId} · sıra {event.sequence} · gönderim {ms(event.sendTimeNs)} ms · cihaz damgası {ms(event.deviceTimeNs)} ms · alım {ms(event.receiveTimeNs)} ms · {event.disposition === 'accepted' ? 'kabul' : event.disposition === 'lost' ? 'kayıp' : 'eski veri reddedildi'}</p>}
      <div className="network-experiment-table network-experiment-events"><table id="net-events"><thead><tr><th>Sanal saat ms</th><th>Robot</th><th>Sıra</th><th>Gönderim ms</th><th>Alım ms</th><th>Sonuç</th></tr></thead><tbody>{result.events.map((item, i) => <tr key={`${item.robotId}-${item.sequence}`} data-disposition={item.disposition} data-selected={i === selected}><td>{ms(item.eventTimeNs)}</td><td>{item.robotId}</td><td>{item.sequence}</td><td>{ms(item.sendTimeNs)}</td><td>{ms(item.receiveTimeNs)}</td><td>{item.disposition === 'accepted' ? 'Kabul' : item.disposition === 'lost' ? 'Kayıp' : 'Eski veri reddi'}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
