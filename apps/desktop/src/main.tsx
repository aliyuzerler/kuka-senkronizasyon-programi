import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { virtualRobotScreen, type ScreenRobot } from './screens'
import { KrlStudio } from './KrlStudio'
import { ArtifactCatalog } from './ArtifactCatalog'
import { TelemetryPanel } from './TelemetryPanel'
import { KinematicsPanel } from './KinematicsPanel'
import { DigitalTwinPanel } from './DigitalTwinPanel'
import { NetworkExperimentPanel } from './NetworkExperimentPanel'
import { CoordinationPanel } from './CoordinationPanel'
import { TrajectoryPanel } from './TrajectoryPanel'
import { PartGeometryPanel } from './PartGeometryPanel'
import { GripPanel } from './GripPanel'
import { CollisionPanel } from './CollisionPanel'
import { ResiliencePanel } from './ResiliencePanel'
import { PerformancePanel } from './PerformancePanel'
import { FeasibilityPanel, type FeasibilityRequest, type FeasibilityResult } from './FeasibilityPanel'
import './style.css'

type Status = { schemaVersion: 1; metadataSchemaVersion: 5; mode: 'simulation'; core: 'ready' | 'unavailable'; database: 'ready' | 'unavailable'; coreDetail: string }
type Fault = 'none' | 'disconnect' | 'stale' | 'reconnect'
type Network = { version: 1; profinet: { configured: boolean; role: string | null; deviceName: string | null; gsdmlHash: string | null }; tcp: { configured: boolean; host: string | null; port: number | null; service: string | null } }
type Robot = ScreenRobot & { kssVersion: string; modelId: string; capabilities: Record<string, boolean | null>; network: Network; lastFreshNs: number }
type Step = { stage: string; simTimeNs: number; robots: Robot[] }
type Scenario = { schemaVersion: 1; mode: 'simulation'; robotCount: number; fault: Fault; simTimeNs: number; timeline: Step[] }
type NetworkProfile = { robotId: string; switchPort: string; ipAddress: string; tcpPort: number | null; tcpService: string; profinetRole: 'unknown' | 'io-device' | 'io-controller'; deviceName: string; verified: false }
type View = 'robots' | 'krl' | 'catalog' | 'telemetry' | 'kinematics' | 'twin' | 'network' | 'coordination' | 'trajectory' | 'geometry' | 'grip' | 'collision' | 'resilience' | 'performance' | 'feasibility'
const views: { id: View; label: string }[] = [
  { id: 'robots', label: 'Robotlar' }, { id: 'krl', label: 'KRL Studio' },
  { id: 'catalog', label: 'Arşiv ve imaj' }, { id: 'telemetry', label: 'Telemetri' },
  { id: 'kinematics', label: 'Kinematik' }, { id: 'twin', label: '3B hücre' },
  { id: 'network', label: 'Ağ deneyi' }, { id: 'coordination', label: 'Koordinasyon' },
  { id: 'trajectory', label: 'Yörünge' }, { id: 'geometry', label: 'Parça geometrisi' }, { id: 'grip', label: 'Taşıma fiziği' }, { id: 'collision', label: 'Çarpışma' }, { id: 'resilience', label: 'Dayanıklılık' }, { id: 'performance', label: 'Performans' }, { id: 'feasibility', label: 'Saha fizibilitesi' }
]
declare global { interface StudioAPI { getStatus: () => Promise<Status>; runScenario: (robotCount: number, fault: Fault) => Promise<Scenario>; getNetworkProfiles: () => Promise<NetworkProfile[]>; saveNetworkProfile: (profile: NetworkProfile) => Promise<NetworkProfile>; probeTcp: (robotId: string) => Promise<{ kind: 'tcp_ip'; state: 'reachable'; applicationProtocol: 'unknown' }>; assessFeasibility: (request: FeasibilityRequest) => Promise<FeasibilityResult>; runReferenceKinematics: (request: unknown) => Promise<unknown>; runPhysicsFixture: (request: unknown) => Promise<unknown>; getReferenceJointTrace: () => Promise<unknown> } interface Window { studio: StudioAPI } }
const blankProfile = (robotId: string): NetworkProfile => ({ robotId, switchPort: '', ipAddress: '', tcpPort: null, tcpService: '', profinetRole: 'unknown', deviceName: '', verified: false })

const stages: Record<string, string> = { initial: 'İlk durum', connected: 'Bağlandı', prepared: 'Hazırlandı', started: 'Başladı', first_tick: 'İlk saat adımı', fault_injected: 'Arıza uygulandı', after_fault: 'Arıza sonrası', completed: 'Tamamlandı', reconnected: 'Yeniden bağlandı' }
const states: Record<string, string> = { disconnected: 'Bağlantı yok', idle: 'Boşta', ready: 'Hazır', running: 'Çalışıyor', completed: 'Tamamlandı' }
const qualities: Record<string, string> = { good: 'Güncel', stale: 'Eski veri', disconnected: 'Bağlantı yok' }

function Pendant({ robot, saved, onExpand, large = false }: { robot: Robot; saved?: NetworkProfile; onExpand?: () => void; large?: boolean }) {
  const screen = virtualRobotScreen(robot)
  return <article className={'pendant ' + screen.quality + (large ? ' large' : '')} data-source={screen.source} data-robot={screen.robotId}>
    <div className="pendant-head"><span>SANAL PENDANT</span><b>{screen.robotId}</b></div>
    <div className="pendant-screen">
      <div className="screen-top"><strong>{screen.controllerFamily} profili</strong><small>KSS ve model bilinmiyor</small></div>
      <p className="screen-state">{states[screen.state] ?? screen.state}</p>
      <div className="screen-data"><span>{qualities[screen.quality] ?? screen.quality}</span><span>Sıra {screen.sequence}</span></div>
      <small>Sanal saat {(screen.simTimeNs / 1e9).toFixed(1)} s</small>
    </div>
    <div className="network-tags"><span>PROFINET IO · {saved && (saved.profinetRole !== 'unknown' || saved.deviceName) ? 'Bilgi kayıtlı' : 'Bilgi bekleniyor'}</span><span>TCP/IP · {saved && (saved.ipAddress || saved.tcpPort) ? 'Bilgi kayıtlı' : 'Bilgi bekleniyor'}</span></div>
    {onExpand && <button className="expand" onClick={onExpand} aria-label={screen.robotId + ' panelini büyüt'}>Büyüt</button>}
    {large && <div className="screen-note">Gerçek ekran kaynağı salt okunur tasarlandı. Bu robot için ekran protokolü ve ağ bilgileri doğrulanmadığı için etkin değil.</div>}
  </article>
}

function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [networkProfiles, setNetworkProfiles] = useState<NetworkProfile[]>([])
  const [draft, setDraft] = useState<NetworkProfile | null>(null)
  const [saveMessage, setSaveMessage] = useState('')
  const [probeMessage, setProbeMessage] = useState('')
  const [count, setCount] = useState(6)
  const [fault, setFault] = useState<Fault>('none')
  const [stepIndex, setStepIndex] = useState(0)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeView, setActiveView] = useState<View>('robots')
  const [openedViews, setOpenedViews] = useState<View[]>(['robots'])
  const openView = (view: View) => {
    setOpenedViews(current => current.includes(view) ? current : [...current, view])
    setActiveView(view)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  const navigateTabs = (event: React.KeyboardEvent<HTMLButtonElement>, current: View) => {
    const index = views.findIndex(view => view.id === current)
    const next = event.key === 'ArrowRight' ? (index + 1) % views.length
      : event.key === 'ArrowLeft' ? (index + views.length - 1) % views.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 : -1
    if (next < 0) return
    event.preventDefault()
    openView(views[next].id)
    document.getElementById('tab-' + views[next].id)?.focus()
  }
  const run = (n: number, f: Fault) => {
    setLoading(true)
    setError('')
    window.studio.runScenario(n, f).then(result => {
      setScenario(result)
      setStepIndex(result.timeline.length - 1)
    }).catch(e => setError(String(e))).finally(() => setLoading(false))
  }
  useEffect(() => {
    window.studio.getStatus().then(setStatus).catch(e => setError(String(e)))
    window.studio.getNetworkProfiles().then(setNetworkProfiles).catch(e => setError(String(e)))
    run(6, 'none')
  }, [])
  const step = scenario?.timeline[stepIndex]
  const expanded = step?.robots.find(robot => robot.id === expandedId)
  useEffect(() => { if (expandedId && !expanded) setExpandedId(null) }, [expandedId, expanded])
  const bad = step?.robots.filter(robot => robot.quality !== 'good').length ?? 0
  const openPanel = (robotId: string) => {
    setExpandedId(robotId)
    setDraft({ ...(networkProfiles.find(profile => profile.robotId === robotId) ?? blankProfile(robotId)) })
    setSaveMessage('')
    setProbeMessage('')
  }
  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!draft) return
    try {
      const saved = await window.studio.saveNetworkProfile(draft)
      setNetworkProfiles(current => current.some(profile => profile.robotId === saved.robotId) ? current.map(profile => profile.robotId === saved.robotId ? saved : profile) : [...current, saved])
      setSaveMessage('Yerel envantere kaydedildi. Robot bağlantısı doğrulanmadı.')
    } catch (e) { setSaveMessage('Kaydedilemedi. ' + String(e)) }
  }
  const probe = async () => {
    if (!draft) return
    setProbeMessage('TCP portu yoklanıyor')
    try {
      await window.studio.probeTcp(draft.robotId)
      setProbeMessage('TCP portu erişilebilir. Robot servisi ve protokolü doğrulanmadı.')
    } catch (e) { setProbeMessage('TCP portuna erişilemedi. ' + String(e)) }
  }
  return <main>
    <header><strong>◈ Multi Robot Studio</strong><span>SİMÜLASYON 0.1.0 · EN FAZLA 6 ROBOT</span></header>
    <nav className="studio-nav" role="tablist" aria-label="Uygulama bölümleri">
      {views.map(view => <button key={view.id} type="button" role="tab" id={'tab-' + view.id}
        aria-selected={activeView === view.id} aria-controls={'panel-' + view.id} tabIndex={activeView === view.id ? 0 : -1}
        onClick={() => openView(view.id)} onKeyDown={event => navigateTabs(event, view.id)}>{view.label}</button>)}
    </nav>
    <div className="studio-view" id="panel-robots" role="tabpanel" aria-labelledby="tab-robots" hidden={activeView !== 'robots'}>
    <h1>Robot panelleri</h1>
    <p>En fazla 6 sanal robotun durumunu aynı ekranda inceleyin. Paneller KUKA kontrolör ekranı değildir.</p>
    <section className="health">
      <article><h2>Çalışma ortamı</h2><strong>Simülasyon</strong><small>Gerçek kontrolör bağlantısı yok</small></article>
      <article><h2>C++ çekirdeği</h2><strong>{status ? status.core === 'ready' ? 'Hazır' : 'Kullanılamıyor' : 'Kontrol ediliyor'}</strong><small>{status?.coreDetail}</small></article>
      <article><h2>SQLite metadata</h2><strong>{status ? status.database === 'ready' ? 'Hazır' : 'Kullanılamıyor' : 'Kontrol ediliyor'}</strong><small>Şema sürümü {status?.metadataSchemaVersion ?? '—'}</small></article>
    </section>
    <div className="controls">
      <label>Robot sayısı<select value={count} onChange={e => setCount(Number(e.target.value))} id="robot-count">{[1,2,3,4,5,6].map(value => <option value={value} key={value}>{value}</option>)}</select></label>
      <label>Deney<select value={fault} onChange={e => setFault(e.target.value as Fault)} id="fault"><option value="none">Normal</option><option value="disconnect">Son robotun bağlantısı kopar</option><option value="stale">Son robotun verisi eskir</option><option value="reconnect">Son robot yeniden bağlanır</option></select></label>
      <button onClick={() => run(count, fault)} disabled={loading} id="run-scenario">{loading ? 'Hesaplanıyor' : 'Senaryoyu çalıştır'}</button>
    </div>
    {error && <p role="alert">Senaryo çalıştırılamadı. {error}</p>}
    {scenario && step && <>
      <div className="summary"><span><b>{scenario.robotCount}</b><small>Sanal robot</small></span><span><b>{(step.simTimeNs / 1e9).toFixed(1)} s</b><small>Sanal saat</small></span><span><b>{bad}</b><small>Güncel olmayan veri</small></span></div>
      <label className="step-label">Deney adımı<select value={stepIndex} onChange={e => setStepIndex(Number(e.target.value))} id="stage">{scenario.timeline.map((item, index) => <option value={index} key={index}>{index + 1}. {stages[item.stage] ?? item.stage} · {(item.simTimeNs / 1e9).toFixed(1)} s</option>)}</select></label>
      <div className="pendant-grid" id="robot-grid">{step.robots.map(robot => <Pendant key={robot.id} robot={robot} saved={networkProfiles.find(profile => profile.robotId === robot.id)} onExpand={() => openPanel(robot.id)} />)}</div>
    </>}
    {expanded && draft && <div className="overlay" role="dialog" aria-modal="true" aria-label={expanded.id + ' sanal pendant'}>
      <div className="dialog-content"><button className="close" onClick={() => setExpandedId(null)} aria-label="Büyük paneli kapat">Kapat ×</button><Pendant robot={expanded} saved={draft} large />
        <form className="network-form" onSubmit={saveProfile}><h2>{draft.robotId} ağ envanteri</h2><p>Bilgiler bu bilgisayarda saklanır. Kaydetmek bağlantı başlatmaz.</p>
          <div className="form-grid">
            <label>Switch üzerindeki fiziksel port<input value={draft.switchPort} onChange={e => setDraft({ ...draft, switchPort: e.target.value })} maxLength={32} placeholder="Örnek 1/6" /></label>
            <label>Robot IPv4 adresi<input value={draft.ipAddress} onChange={e => setDraft({ ...draft, ipAddress: e.target.value })} placeholder="Doğrulanmış adres" /></label>
            <label>TCP servis portu<input type="number" min="1" max="65535" value={draft.tcpPort ?? ''} onChange={e => setDraft({ ...draft, tcpPort: e.target.value ? Number(e.target.value) : null })} /></label>
            <label>TCP servis adı<input value={draft.tcpService} onChange={e => setDraft({ ...draft, tcpService: e.target.value })} maxLength={60} placeholder="Protokol belgesindeki ad" /></label>
            <label>PROFINET rolü<select value={draft.profinetRole} onChange={e => setDraft({ ...draft, profinetRole: e.target.value as NetworkProfile['profinetRole'] })}><option value="unknown">Bilinmiyor</option><option value="io-device">IO Device</option><option value="io-controller">IO Controller</option></select></label>
            <label>PROFINET cihaz adı<input value={draft.deviceName} onChange={e => setDraft({ ...draft, deviceName: e.target.value })} maxLength={63} /></label>
          </div><button type="submit" id="save-network">Envantere kaydet</button><button type="button" className="secondary" id="probe-tcp" disabled={!Boolean(networkProfiles.find(profile => profile.robotId === draft.robotId)?.ipAddress && networkProfiles.find(profile => profile.robotId === draft.robotId)?.tcpPort)} onClick={probe}>Kayıtlı TCP portunu yokla</button><small role="status">{saveMessage}</small><small role="status">{probeMessage}</small>
        </form>
      </div>
    </div>}
    </div>
    <div className="studio-view" id="panel-krl" role="tabpanel" aria-labelledby="tab-krl" hidden={activeView !== 'krl'}>{openedViews.includes('krl') && <KrlStudio />}</div>
    <div className="studio-view" id="panel-catalog" role="tabpanel" aria-labelledby="tab-catalog" hidden={activeView !== 'catalog'}>{openedViews.includes('catalog') && <ArtifactCatalog />}</div>
    <div className="studio-view" id="panel-telemetry" role="tabpanel" aria-labelledby="tab-telemetry" hidden={activeView !== 'telemetry'}>{openedViews.includes('telemetry') && <TelemetryPanel active={activeView === 'telemetry'} />}</div>
    <div className="studio-view" id="panel-kinematics" role="tabpanel" aria-labelledby="tab-kinematics" hidden={activeView !== 'kinematics'}>{openedViews.includes('kinematics') && <KinematicsPanel />}</div>
    <div className="studio-view" id="panel-twin" role="tabpanel" aria-labelledby="tab-twin" hidden={activeView !== 'twin'}>{openedViews.includes('twin') && <DigitalTwinPanel active={activeView === 'twin'} />}</div>
    <div className="studio-view" id="panel-network" role="tabpanel" aria-labelledby="tab-network" hidden={activeView !== 'network'}>{openedViews.includes('network') && <NetworkExperimentPanel />}</div>
    <div className="studio-view" id="panel-coordination" role="tabpanel" aria-labelledby="tab-coordination" hidden={activeView !== 'coordination'}>{openedViews.includes('coordination') && <CoordinationPanel />}</div>
    <div className="studio-view" id="panel-trajectory" role="tabpanel" aria-labelledby="tab-trajectory" hidden={activeView !== 'trajectory'}>{openedViews.includes('trajectory') && <TrajectoryPanel active={activeView === 'trajectory'} />}</div>
    <div className="studio-view" id="panel-geometry" role="tabpanel" aria-labelledby="tab-geometry" hidden={activeView !== 'geometry'}>{openedViews.includes('geometry') && <PartGeometryPanel active={activeView === 'geometry'} />}</div>
    <div className="studio-view" id="panel-grip" role="tabpanel" aria-labelledby="tab-grip" hidden={activeView !== 'grip'}>{openedViews.includes('grip') && <GripPanel active={activeView === 'grip'} />}</div>
    <div className="studio-view" id="panel-collision" role="tabpanel" aria-labelledby="tab-collision" hidden={activeView !== 'collision'}>{openedViews.includes('collision') && <CollisionPanel active={activeView === 'collision'} />}</div>
    <div className="studio-view" id="panel-resilience" role="tabpanel" aria-labelledby="tab-resilience" hidden={activeView !== 'resilience'}>{openedViews.includes('resilience') && <ResiliencePanel />}</div>
    <div className="studio-view" id="panel-performance" role="tabpanel" aria-labelledby="tab-performance" hidden={activeView !== 'performance'}>{openedViews.includes('performance') && <PerformancePanel />}</div>
    <div className="studio-view" id="panel-feasibility" role="tabpanel" aria-labelledby="tab-feasibility" hidden={activeView !== 'feasibility'}>{openedViews.includes('feasibility') && <FeasibilityPanel profiles={networkProfiles} />}</div>
    <footer>Simülasyon ve örnek veriler gösterilir. IP/port kaydı ve TCP yoklaması gerçek robot haberleşmesini doğrulamaz.</footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App />)
