import { useState } from 'react'

type Request = { schemaVersion: 1; command: 'benchmark_virtual'; robotCount: 1 | 3 | 6; sessionCount: 1; iterations: 100 | 200 | 500 }
type Stats = { count: number; p50: number; p95: number; p99: number; max: number }
type Memory = { iteration: number; rssBytes: number; heapUsedBytes: number }
type Physics = { source: 'phase13_six_pad_fixture_replicas'; replicaCount: number; stepsPerReplica: number;
  physicsTimestepNs: number; physicsTimeNsPerReplica: number; measuredWallNs: number; processCpuNs: number;
  stepLatencyNs: Stats; rssSamples: { step: number; rssBytes: number }[] }
type Result = { schemaVersion: 1; mode: 'simulation'; source: 'measured_host_virtual_sessions'; robotCountPerSession: number;
  independentSessionCount: number; totalVirtualRobotInstances: number; iterations: number; repetitionsPerSample: number;
  measuredWallNs: number; processCpuNs: number; eventCount: number; workloadLatencyNs: Stats; rssSamples: Memory[]; physics: Physics }
declare global { interface StudioAPI { runPerformance: (request: Request) => Promise<Result> } }

const millis = (ns: number) => (ns / 1e6).toFixed(3)
const micros = (ns: number) => (ns / 1e3).toFixed(1)
const mib = (bytes: number) => (bytes / 1048576).toFixed(2)
function summarize(values: number[]): Stats {
  const sorted = [...values].sort((a, b) => a - b)
  const rank = (percent: number) => sorted[Math.ceil(sorted.length * percent / 100) - 1]
  return { count: values.length, p50: rank(50), p95: rank(95), p99: rank(99), max: sorted.at(-1)! }
}

export function PerformancePanel() {
  const [count, setCount] = useState<1 | 3 | 6>(6)
  const [iterations, setIterations] = useState<100 | 200 | 500>(200)
  const [result, setResult] = useState<Result | null>(null)
  const [ipcStats, setIpcStats] = useState<Stats | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError(''); setResult(null); setIpcStats(null)
    try {
      const measured = await window.studio.runPerformance({ schemaVersion: 1, command: 'benchmark_virtual', robotCount: count, sessionCount: 1, iterations })
      const samples: number[] = []
      for (let index = 0; index < 100; index++) {
        const before = performance.now()
        await window.studio.runCoordination({ schemaVersion: 1, command: 'coordinate_virtual', robotCount: count, scenario: 'normal' })
        samples.push((performance.now() - before) * 1e6)
      }
      setResult(measured); setIpcStats(summarize(samples))
    } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }
  return <section className="performance-panel" id="performance-panel">
    <h2>Faz 16 · Ölçülmüş yazılım performansı</h2>
    <p>Bu bilgisayarda sanal koordinasyon/arıza hesaplamasını, renderer–Electron IPC turunu ve ayrı altı pad MuJoCo örneğinin fizik adımını ölçün. Robot sayısı uygulamada en fazla 6'dır.</p>
    <div className="performance-controls">
      <label>Robot sayısı<select id="performance-count" value={count} onChange={e => setCount(Number(e.target.value) as 1 | 3 | 6)}><option value="1">1 robot</option><option value="3">3 robot</option><option value="6">6 robot</option></select></label>
      <label>Ölçüm örneği<select id="performance-iterations" value={iterations} onChange={e => setIterations(Number(e.target.value) as 100 | 200 | 500)}><option value="100">100</option><option value="200">200</option><option value="500">500</option></select></label>
      <button id="performance-run" onClick={run} disabled={busy}>{busy ? 'Ölçülüyor' : 'Bu bilgisayarda ölç'}</button>
    </div>
    {error && <p id="performance-error" role="alert">Ölçüm başarısız: {error}</p>}
    {result && ipcStats && <>
      <div className="performance-facts" data-source={result.source}><strong>{result.robotCountPerSession} sanal robot</strong><span>{result.iterations} iş yükü örneği × {result.repetitionsPerSample} tekrar</span><span>Ana süreç CPU süresi {millis(result.processCpuNs)} ms</span><span>Ana süreç duvar süresi {millis(result.measuredWallNs)} ms</span><span>RSS başlangıç/son {mib(result.rssSamples[0].rssBytes)}/{mib(result.rssSamples.at(-1)!.rssBytes)} MiB</span></div>
      <div className="performance-table"><table id="performance-latency"><thead><tr><th>Ölçüm</th><th>Adet</th><th>p50</th><th>p95</th><th>p99</th><th>Maksimum</th></tr></thead><tbody>
        <tr data-kind="workload"><td>50 tekrar sanal hesaplama (ms)</td><td>{result.workloadLatencyNs.count}</td><td>{millis(result.workloadLatencyNs.p50)}</td><td>{millis(result.workloadLatencyNs.p95)}</td><td>{millis(result.workloadLatencyNs.p99)}</td><td>{millis(result.workloadLatencyNs.max)}</td></tr>
        <tr data-kind="ipc"><td>Renderer–ana süreç IPC + koordinasyon (ms)</td><td>{ipcStats.count}</td><td>{millis(ipcStats.p50)}</td><td>{millis(ipcStats.p95)}</td><td>{millis(ipcStats.p99)}</td><td>{millis(ipcStats.max)}</td></tr>
        <tr data-kind="physics"><td>MuJoCo altı pad fizik adımı (µs)</td><td>{result.physics.stepLatencyNs.count}</td><td>{micros(result.physics.stepLatencyNs.p50)}</td><td>{micros(result.physics.stepLatencyNs.p95)}</td><td>{micros(result.physics.stepLatencyNs.p99)}</td><td>{micros(result.physics.stepLatencyNs.max)}</td></tr>
      </tbody></table></div>
      <p className="performance-note">Fizik model adımı {millis(result.physics.physicsTimestepNs)} ms; üstteki µs değerleri hesaplama süresidir. Fizik sahnesi hareketli robot içermez. CPU ve RSS değerleri süreç ölçümüdür; kısa Windows ölçümlerinde CPU zamanının çözünürlüğü kabadır ve duvar süresinden büyük görünebilir. IPC turu koordinasyon hesaplamasını da içerir. Bu sayılar gerçek zamanlılık, PROFINET çevrimi veya gerçek altı robot senkronu kanıtlamaz.</p>
      <div className="performance-table"><table id="performance-memory"><thead><tr><th>Örnek</th><th>Ana süreç RSS (MiB)</th><th>JS heap (MiB)</th></tr></thead><tbody>{result.rssSamples.map(point => <tr key={point.iteration}><td>{point.iteration}</td><td>{mib(point.rssBytes)}</td><td>{mib(point.heapUsedBytes)}</td></tr>)}</tbody></table></div>
    </>}
  </section>
}
