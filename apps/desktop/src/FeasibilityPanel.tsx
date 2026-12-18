import React, { useState } from 'react'

export type FeasibilityRequest = {
  schemaVersion: 1
  robotId: string
  controllerFamily: 'unknown' | 'KRC2' | 'KRC4'
  kssVersion: string
  optionPackage: string
  optionVersion: string
  protocolSpecRef: string
  engineerReviewRef: string
}
export type FeasibilityResult = {
  schemaVersion: 1
  mode: 'feasibility_only'
  robotId: string
  inventory: { ipAddress: string | null; tcpPort: number | null; profinetRole: string }
  missing: string[]
  publishedExamples: { label: string; url: string }[]
  assessment: 'adapter_blocked'
  note: string
  capabilities: { tcpPortProbe: boolean; applicationTelemetry: false; profinetIo: false; robotWrite: false; motion: false }
}

const blank = (): FeasibilityRequest => ({ schemaVersion: 1, robotId: 'R01', controllerFamily: 'unknown', kssVersion: '', optionPackage: '', optionVersion: '', protocolSpecRef: '', engineerReviewRef: '' })

export function FeasibilityPanel({ profiles }: { profiles: { robotId: string; ipAddress: string; tcpPort: number | null }[] }) {
  const [draft, setDraft] = useState<FeasibilityRequest>(blank)
  const [result, setResult] = useState<FeasibilityResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const edit = <K extends keyof FeasibilityRequest>(key: K, value: FeasibilityRequest[K]) => {
    setDraft(current => ({ ...current, [key]: value }))
    setResult(null)
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    window.studio.assessFeasibility(draft).then(setResult).catch(e => setError(String(e))).finally(() => setLoading(false))
  }
  return <section className="feasibility-panel">
    <h1>Gerçek kontrolör fizibilitesi</h1>
    <p>Bu ekran her robot için bağlantı kanıtlarını toplar ve eksikleri gösterir. Değerlendirme kontrolöre bağlanmaz. Gerçek veri okuma, PROFINET IO, yazma ve hareket adaptörleri kapalıdır.</p>
    <div className="feasibility-inventory" aria-label="Altı robotun yerel ağ envanteri">
      {Array.from({ length: 6 }, (_, i) => `R0${i + 1}`).map(id => {
        const profile = profiles.find(item => item.robotId === id)
        return <article key={id}><strong>{id}</strong><small>{profile?.ipAddress && profile?.tcpPort ? `${profile.ipAddress}:${profile.tcpPort} · kayıtlı, doğrulanmamış` : 'IP/port eksik'}</small></article>
      })}
    </div>
    <form onSubmit={submit} className="feasibility-form">
      <h2>Kontrolör kanıtlarını değerlendir</h2>
      <div className="feasibility-fields">
        <label>Robot<select value={draft.robotId} onChange={e => edit('robotId', e.target.value)}>{Array.from({ length: 6 }, (_, i) => `R0${i + 1}`).map(id => <option key={id} value={id}>{id}</option>)}</select></label>
        <label>Kontrolör<select value={draft.controllerFamily} onChange={e => edit('controllerFamily', e.target.value as FeasibilityRequest['controllerFamily'])}><option value="unknown">Bilinmiyor</option><option value="KRC2">KR C2</option><option value="KRC4">KR C4</option></select></label>
        <label>KSS sürümü<input value={draft.kssVersion} onChange={e => edit('kssVersion', e.target.value)} maxLength={160} placeholder="Kontrolörden doğrulanmış sürüm" /></label>
        <label>Kurulu opsiyon paketi<input value={draft.optionPackage} onChange={e => edit('optionPackage', e.target.value)} maxLength={160} placeholder="Kontrolör envanterindeki ad" /></label>
        <label>Opsiyon sürümü<input value={draft.optionVersion} onChange={e => edit('optionVersion', e.target.value)} maxLength={160} placeholder="Kurulu sürüm" /></label>
        <label>TCP servis/protokol belgesi<input value={draft.protocolSpecRef} onChange={e => edit('protocolSpecRef', e.target.value)} maxLength={160} placeholder="Belge adı ve sürümü" /></label>
        <label>Yetkili mühendis inceleme kaydı<input value={draft.engineerReviewRef} onChange={e => edit('engineerReviewRef', e.target.value)} maxLength={160} placeholder="İnceleme kaydı kimliği" /></label>
      </div>
      <button type="submit" disabled={loading}>{loading ? 'Değerlendiriliyor' : 'Eksikleri değerlendir'}</button>
      <small>Alanlara yazılan bilgiler kalıcı olarak saklanmaz. Girilmiş bir belge adı veya kayıt kimliği tek başına doğrulama sayılmaz.</small>
    </form>
    {error && <p role="alert">Değerlendirme başarısız: {error}</p>}
    {result && <section className="feasibility-result" aria-live="polite" data-assessment={result.assessment}>
      <h2>{result.robotId}: Gerçek adaptör bloke</h2>
      <p>{result.note}</p>
      <p>Yerel ağ kaydı: {result.inventory.ipAddress && result.inventory.tcpPort ? `${result.inventory.ipAddress}:${result.inventory.tcpPort}` : 'Eksik'} · PROFINET rolü: {result.inventory.profinetRole}</p>
      <h3>Eksik kanıtlar</h3>
      {result.missing.length ? <ul>{result.missing.map(item => <li key={item}>{item}</li>)}</ul> : <p>Form alanları doldurulmuş. Belgeler ve saha yetkisi bağımsız olarak doğrulanmadı; adaptör hâlâ kapalı.</p>}
      <h3>Mevcut yetenekler</h3>
      <p>TCP port yoklaması: {result.capabilities.tcpPortProbe ? 'Kayıtlı IP/port ile mümkün' : 'IP/port bekleniyor'} · Uygulama telemetrisi: kapalı · PROFINET IO: kapalı · Robot yazma/hareket: kapalı</p>
      {result.publishedExamples.length > 0 && <><h3>Genel üretici belgeleri</h3><ul>{result.publishedExamples.map(item => <li key={item.url}>{item.label}<small className="feasibility-source">{item.url}</small></li>)}</ul><small>Bu belgeler yalnızca yayımlanmış örneklerdir; R01–R06 üzerinde kurulum kanıtı değildir.</small></>}
    </section>}
  </section>
}
