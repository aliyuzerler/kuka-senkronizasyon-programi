import { useEffect, useState } from 'react'

type CatalogProfile = { label: string; slot: string | null; controllerFamily: 'unknown' | 'KRC2' | 'KRC4'; kssVersion: string; expectedSha256: string; textEncoding: 'utf-8' | 'windows-1252' }
type CatalogItem = { id: string; label: string; revision: number; kind: 'archive' | 'image'; slot: string | null; controllerFamily: string; kssVersion: string; filename: string; sizeBytes: number; sha256: string; expectedHashVerified: boolean; createdAt: string; manifest: { schemaVersion: 1; entries: { path: string; sizeBytes: number; sha256: string }[]; madaFields: { path: string; line: number; name: string; rawValue: string; interpretation: 'unknown' }[]; warnings: string[]; totalUncompressedBytes?: number; textEncoding?: string } }
type Comparison = { schemaVersion: 1; kind: 'archive' | 'image'; profileMatch: boolean; controllerFamilyMatch: boolean; kssVersionMatch: boolean; sameFileHash: boolean; added: string[]; removed: string[]; changed: string[] }
declare global { interface StudioAPI {
  listCatalogItems: () => Promise<CatalogItem[]>;
  importCatalogItem: (kind: 'archive' | 'image', profile: CatalogProfile) => Promise<CatalogItem | { cancelled: true }>;
  compareCatalogItems: (leftId: string, rightId: string) => Promise<Comparison>;
} }

const blank: CatalogProfile = { label: 'CELL_A', slot: null, controllerFamily: 'unknown', kssVersion: '', expectedSha256: '', textEncoding: 'utf-8' }
const sizeText = (bytes: number) => bytes < 1024 * 1024 ? `${bytes} B` : `${(bytes / 1024 / 1024).toFixed(2)} MiB`

export function ArtifactCatalog() {
  const [profile, setProfile] = useState<CatalogProfile>(blank)
  const [items, setItems] = useState<CatalogItem[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [otherId, setOtherId] = useState('')
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const selected = items.find(item => item.id === selectedId)
  useEffect(() => { window.studio.listCatalogItems().then(setItems).catch(e => setMessage(String(e))) }, [])

  const add = async (kind: 'archive' | 'image') => {
    setBusy(true); setComparison(null)
    try {
      const result = await window.studio.importCatalogItem(kind, profile)
      if ('cancelled' in result) { setMessage('Dosya seçimi iptal edildi'); return }
      setItems(await window.studio.listCatalogItems())
      setSelectedId(result.id)
      setOtherId('')
      setMessage(`${result.label} v${result.revision} kataloglandı. Dosya kontrolöre gönderilmedi.`)
    } catch (e) { setMessage('İçe alınamadı. ' + String(e)) }
    finally { setBusy(false) }
  }
  const compare = async () => {
    if (!selectedId || !otherId) return
    setBusy(true)
    try { setComparison(await window.studio.compareCatalogItems(selectedId, otherId)); setMessage('Katalog kayıtları karşılaştırıldı') }
    catch (e) { setComparison(null); setMessage(String(e)) }
    finally { setBusy(false) }
  }
  return <section className="catalog" aria-label="Arşiv ve imaj kataloğu">
    <h1>Arşiv ve imaj kataloğu</h1>
    <p>Bu bilgisayardaki ZIP arşivleri ve imaj dosyaları salt okunur incelenir. Katalog yalnızca hash, manifest ve sizin girdiğiniz kontrolör bilgisini saklar. Kontrolöre geri yükleme yapılmaz.</p>
    <div className="catalog-form">
      <label>Katalog grubu<input id="catalog-label" value={profile.label} maxLength={24} onChange={e => setProfile({ ...profile, label: e.target.value.toUpperCase() })} /></label>
      <label>Robot yuvası<select id="catalog-slot" value={profile.slot ?? ''} onChange={e => setProfile({ ...profile, slot: e.target.value || null })}><option value="">Atanmadı</option>{[1,2,3,4,5,6].map(n => <option key={n} value={`R0${n}`}>{`R0${n}`}</option>)}</select></label>
      <label>Kontrolör ailesi<select id="catalog-family" value={profile.controllerFamily} onChange={e => setProfile({ ...profile, controllerFamily: e.target.value as CatalogProfile['controllerFamily'] })}><option value="unknown">Bilinmiyor</option><option value="KRC2">KRC2</option><option value="KRC4">KRC4</option></select></label>
      <label>KSS sürümü, biliniyorsa<input id="catalog-kss" value={profile.kssVersion} maxLength={40} onChange={e => setProfile({ ...profile, kssVersion: e.target.value })} placeholder="Belgedeki sürüm" /></label>
      <label>Beklenen SHA-256, varsa<input id="catalog-expected" value={profile.expectedSha256} maxLength={64} onChange={e => setProfile({ ...profile, expectedSha256: e.target.value.trim() })} placeholder="64 haneli doğrulanmış özet" /></label>
      <label>DAT metin kodlaması<select id="catalog-encoding" value={profile.textEncoding} onChange={e => setProfile({ ...profile, textEncoding: e.target.value as CatalogProfile['textEncoding'] })}><option value="utf-8">UTF-8</option><option value="windows-1252">Windows-1252</option></select></label>
    </div>
    <div className="catalog-actions"><button id="catalog-import-zip" disabled={busy} onClick={() => void add('archive')}>ZIP arşivi seç ve katalogla</button><button id="catalog-import-image" disabled={busy} onClick={() => void add('image')}>İmaj dosyası seç ve katalogla</button></div>
    <p role="status" id="catalog-message">{message}</p>
    <div className="catalog-selectors">
      <label>İncelenecek kayıt<select id="catalog-selected" value={selectedId} onChange={e => { setSelectedId(e.target.value); setOtherId(''); setComparison(null) }}><option value="">Seçin</option>{items.map(item => <option key={item.id} value={item.id}>{item.label} v{item.revision} · {item.filename}</option>)}</select></label>
      <label>Karşılaştırılacak kayıt<select id="catalog-other" value={otherId} onChange={e => setOtherId(e.target.value)}><option value="">Seçin</option>{items.filter(item => item.id !== selectedId && item.kind === selected?.kind).map(item => <option key={item.id} value={item.id}>{item.label} v{item.revision} · {item.filename}</option>)}</select></label>
      <button id="catalog-compare" className="secondary" disabled={busy || !selectedId || !otherId || selectedId === otherId} onClick={() => void compare()}>Sürümleri karşılaştır</button>
    </div>
    {selected && <article className="catalog-detail" data-kind={selected.kind}>
      <h2>{selected.label} · v{selected.revision} · {selected.kind === 'archive' ? 'ZIP arşivi' : 'İmaj dosyası'}</h2>
      <p>{selected.filename} · {sizeText(selected.sizeBytes)} · {selected.slot ?? 'Robot yuvası yok'} · {selected.controllerFamily} · KSS {selected.kssVersion || 'bilinmiyor'}</p>
      <p>SHA-256 <code>{selected.sha256}</code></p>
      <p>{selected.expectedHashVerified ? 'Girilen beklenen hash ile eşleşti' : 'Dış kaynaktan hash doğrulanmadı'}. Kontrolör ailesi ve KSS sürümü kullanıcı girdisidir.</p>
      {selected.manifest.warnings.map((warning, index) => <p key={index} className="catalog-warning">{warning}</p>)}
      {selected.kind === 'archive' && <><h3>Hesaplanan manifest · {selected.manifest.entries.length} dosya</h3>
        <div className="catalog-table-wrap"><table><thead><tr><th>Arşiv yolu</th><th>Boyut</th><th>SHA-256</th></tr></thead><tbody>{selected.manifest.entries.map(entry => <tr key={entry.path}><td>{entry.path}</td><td>{entry.sizeBytes} B</td><td><code>{entry.sha256}</code></td></tr>)}</tbody></table></div>
        <h3>DAT içindeki ham alanlar · {selected.manifest.madaFields.length}</h3>
        <p>Alanların kontrolör anlamı doğrulanmadı. Tanınmayan adlar da ham değerleriyle gösterilir.</p>
        <div className="catalog-table-wrap"><table><thead><tr><th>Dosya ve satır</th><th>Ad</th><th>Ham değer</th></tr></thead><tbody>{selected.manifest.madaFields.map((field, index) => <tr key={index}><td>{field.path}:{field.line}</td><td>{field.name}</td><td>{field.rawValue}</td></tr>)}</tbody></table></div>
      </>}
    </article>}
    {comparison && <article className="catalog-detail" id="catalog-comparison">
      <h2>Karşılaştırma</h2>
      <p>Kontrolör ailesi {comparison.controllerFamilyMatch ? 'aynı' : 'farklı'} · KSS bilgisi {comparison.kssVersionMatch ? 'aynı' : 'farklı'} · dosya hash'i {comparison.sameFileHash ? 'aynı' : 'farklı'}</p>
      {!comparison.profileMatch && <p className="catalog-warning">Profil bilgileri farklı. Bu kayıtlar geri yükleme uyumluluğunu kanıtlamaz.</p>}
      <p>Eklenen {comparison.added.length}: {comparison.added.join(', ') || '—'}</p>
      <p>Çıkarılan {comparison.removed.length}: {comparison.removed.join(', ') || '—'}</p>
      <p>Değişen {comparison.changed.length}: {comparison.changed.join(', ') || '—'}</p>
    </article>}
  </section>
}
