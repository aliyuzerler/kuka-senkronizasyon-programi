import { useEffect, useRef, useState } from 'react'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { decodeKrlFile, type KrlEncoding } from './krl-files'

;(self as typeof self & { MonacoEnvironment: { getWorker: () => Worker } }).MonacoEnvironment = { getWorker: () => new EditorWorker() }
monaco.languages.register({ id: 'krl-subset' })
monaco.languages.setMonarchTokensProvider('krl-subset', {
  tokenizer: { root: [
    [/;.*$/, 'comment'],
    [/\b(?:DEF|END|DEFDAT|ENDDAT|DECL|E6POS|PTP|LIN|CIRC|WAIT|SEC)\b/i, 'keyword'],
    [/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/, 'number'],
    [/[A-Za-z_][A-Za-z0-9_]*/, 'identifier']
  ] }
})

const sampleName = 'DEMO'
const sampleSrc = `DEF DEMO()\n  PTP P_HOME\n  LIN P_PICK\n  CIRC P_AUX, P_PLACE\n  WAIT SEC 0.25\nEND`
const sampleDat = `DEFDAT DEMO\n  DECL E6POS P_HOME={X 0,Y 0,Z 500,A 0,B 0,C 0}\n  DECL E6POS P_PICK={X 200,Y 0,Z 300,A 0,B 0,C 0}\n  DECL E6POS P_AUX={X 250,Y 50,Z 350,A 0,B 0,C 0}\n  DECL E6POS P_PLACE={X 300,Y 100,Z 300,A 0,B 0,C 0}\nENDDAT`

type Revision = { name: string; version: number; src: string; dat: string; savedAt: string }
type Head = { name: string; version: number; savedAt: string }
type Issue = { file: string; line: number; message: string }
type Command = { line: number; type: string; targets?: string[]; seconds?: number; simTimeNs?: number; physicalMotion?: false }
type Preview = { schemaVersion: 1; mode: 'simulation'; valid: boolean; errors: Issue[]; ast: { name: string; points: { id: string; line: number; pose: Record<string, number> }[]; commands: Command[] }; trace: Command[]; caveat?: string }

declare global { interface StudioAPI {
  listKrl: () => Promise<Head[]>;
  listKrlVersions: (name: string) => Promise<{ version: number; savedAt: string }[]>;
  getKrlRevision: (name: string, version: number) => Promise<Revision>;
  saveKrlRevision: (request: { name: string; expectedVersion: number; src: string; dat: string }) => Promise<Revision>;
  previewKrl: (request: { name: string; src: string; dat: string }) => Promise<Preview>;
} }

function CodeEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const update = useRef(onChange)
  update.current = onChange
  useEffect(() => {
    if (!host.current) return
    const instance = monaco.editor.create(host.current, { value, language: 'krl-subset', theme: 'vs-dark', automaticLayout: true,
      minimap: { enabled: false }, fontSize: 14, lineNumbers: 'on', scrollBeyondLastLine: false })
    editor.current = instance
    const sub = instance.onDidChangeModelContent(() => update.current(instance.getValue()))
    return () => { sub.dispose(); instance.dispose(); editor.current = null }
  }, [])
  useEffect(() => { if (editor.current && editor.current.getValue() !== value) editor.current.setValue(value) }, [value])
  return <div className="krl-editor" ref={host} data-testid="krl-monaco" />
}

function DiffEditor({ original, modified }: { original: string; modified: string }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current) return
    const editor = monaco.editor.createDiffEditor(host.current, { theme: 'vs-dark', readOnly: true, originalEditable: false,
      automaticLayout: true, minimap: { enabled: false }, renderSideBySide: true, scrollBeyondLastLine: false })
    const oldModel = monaco.editor.createModel(original, 'krl-subset')
    const newModel = monaco.editor.createModel(modified, 'krl-subset')
    const ready = editor.onDidUpdateDiff(() => host.current?.setAttribute('data-ready', 'true'))
    editor.setModel({ original: oldModel, modified: newModel })
    return () => { ready.dispose(); editor.dispose(); oldModel.dispose(); newModel.dispose() }
  }, [original, modified])
  return <div className="krl-editor" ref={host} data-testid="krl-diff" />
}

export function KrlStudio() {
  const [name, setName] = useState(sampleName)
  const [src, setSrc] = useState(sampleSrc)
  const [dat, setDat] = useState(sampleDat)
  const [tab, setTab] = useState<'src' | 'dat'>('src')
  const [heads, setHeads] = useState<Head[]>([])
  const [versions, setVersions] = useState<{ version: number; savedAt: string }[]>([])
  const [saved, setSaved] = useState<Revision | null>(null)
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null)
  const [reference, setReference] = useState<Revision | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [message, setMessage] = useState('')
  const [encoding, setEncoding] = useState<KrlEncoding>('utf-8')
  const [diff, setDiff] = useState(false)
  const [busy, setBusy] = useState(false)
  const current = { name, src, dat }
  const dirty = !saved || saved.name !== name || saved.src !== src || saved.dat !== dat

  const refresh = async (documentName?: string) => {
    setHeads(await window.studio.listKrl())
    if (documentName) setVersions(await window.studio.listKrlVersions(documentName))
  }
  useEffect(() => { refresh().catch(e => setMessage(String(e))) }, [])
  useEffect(() => { setPreview(null) }, [name, src, dat])

  const open = async (documentName: string) => {
    if (!documentName) return
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?')) return
    setBusy(true)
    try {
      const head = heads.find(item => item.name === documentName)
      if (!head) throw new Error('Belge bulunamadı')
      const revision = await window.studio.getKrlRevision(documentName, head.version)
      setName(revision.name); setSrc(revision.src); setDat(revision.dat); setSaved(revision)
      setReference(revision); setSelectedVersion(revision.version); setDiff(false); setPreview(null)
      setVersions(await window.studio.listKrlVersions(documentName))
      setMessage(`${documentName} sürüm ${revision.version} açıldı`)
    } catch (e) { setMessage(String(e)) } finally { setBusy(false) }
  }
  const check = async () => {
    setBusy(true)
    try {
      const result = await window.studio.previewKrl(current)
      setPreview(result)
      setMessage(result.valid ? 'Sınırlı dil doğrulandı. İz yalnızca sembolik simülasyondur.' : `${result.errors.length} doğrulama hatası`)
    } catch (e) { setMessage(String(e)) } finally { setBusy(false) }
  }
  const save = async () => {
    setBusy(true)
    try {
      const revision = await window.studio.saveKrlRevision({ ...current, expectedVersion: saved?.name === name ? saved.version : 0 })
      setSaved(revision); setReference(revision); setSelectedVersion(revision.version); setDiff(false)
      await refresh(name)
      setMessage(`Sürüm ${revision.version} yerel veritabanına kaydedildi`)
    } catch (e) { setMessage('Kaydedilemedi. ' + String(e)) } finally { setBusy(false) }
  }
  const selectVersion = async (version: number) => {
    setSelectedVersion(version)
    try { setReference(await window.studio.getKrlRevision(name, version)) }
    catch (e) { setMessage(String(e)) }
  }
  const restore = () => {
    if (!reference || reference.name !== name) return
    setSrc(reference.src); setDat(reference.dat); setDiff(false); setPreview(null)
    setMessage(`Sürüm ${reference.version} düzenleyiciye alındı. Kaydetme yeni sürüm oluşturur.`)
  }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const decoded = decodeKrlFile(file.name, await file.arrayBuffer(), encoding)
      if (decoded.name !== name) throw new Error(`Dosya adı ${name}.SRC veya ${name}.DAT olmalı`)
      if (decoded.kind === 'src') setSrc(decoded.text)
      else setDat(decoded.text)
      setMessage(`${file.name} ${encoding} olarak okundu. Kontrol edip kaydedin.`)
    } catch (e) { setMessage(String(e)) }
  }
  return <section className="krl-studio" aria-label="KRL Studio">
    <h1>KRL Studio</h1>
    <p>Sınırlı KRL alt kümesiyle yerel SRC/DAT düzenleme ve sembolik sanal iz. Gerçek robot hareketi ve KSS uyumluluk doğrulaması içermez.</p>
    <div className="krl-bar">
      <label>Belge adı<input id="krl-name" value={name} maxLength={24} onChange={e => setName(e.target.value.toUpperCase())} /></label>
      <label>Kayıtlı belge<select id="krl-open" value="" onChange={e => open(e.target.value)}><option value="">Belge seçin</option>{heads.map(item => <option key={item.name} value={item.name}>{item.name} · v{item.version}</option>)}</select></label>
      <label>Dosya kodlaması<select id="krl-encoding" value={encoding} onChange={e => setEncoding(e.target.value as KrlEncoding)}><option value="utf-8">UTF-8</option><option value="windows-1252">Windows-1252</option></select></label>
      <label>SRC/DAT dosyası<input id="krl-import" type="file" accept=".src,.dat" onChange={e => { void importFile(e.target.files?.[0]); e.target.value = '' }} /></label>
    </div>
    <div className="krl-actions">
      <button id="krl-tab-src" className={tab === 'src' ? '' : 'secondary'} onClick={() => setTab('src')}>{name}.SRC</button>
      <button id="krl-tab-dat" className={tab === 'dat' ? '' : 'secondary'} onClick={() => setTab('dat')}>{name}.DAT</button>
      <button id="krl-check" onClick={check} disabled={busy}>Doğrula ve sanal iz oluştur</button>
      <button id="krl-save" onClick={save} disabled={busy || !dirty}>Yeni sürüm kaydet</button>
    </div>
    {diff && reference ? <DiffEditor original={tab === 'src' ? reference.src : reference.dat} modified={tab === 'src' ? src : dat} /> :
      <CodeEditor key={tab} value={tab === 'src' ? src : dat} onChange={tab === 'src' ? setSrc : setDat} />}
    <div className="krl-history">
      <strong>Sürüm geçmişi</strong>
      <select id="krl-version" aria-label="Karşılaştırılacak sürüm" value={selectedVersion ?? ''} onChange={e => void selectVersion(Number(e.target.value))}>
        <option value="">Sürüm seçin</option>{versions.map(item => <option key={item.version} value={item.version}>v{item.version} · {item.savedAt}</option>)}
      </select>
      <button id="krl-diff" className="secondary" onClick={() => setDiff(!diff)} disabled={!reference}>{diff ? 'Düzenleyiciye dön' : 'Farkı göster'}</button>
      <button id="krl-restore" className="secondary" onClick={restore} disabled={!reference}>Seçilen sürümü geri al</button>
      <small>{dirty ? 'Kaydedilmemiş değişiklik var' : 'Kaydedilmiş sürüm açık'}</small>
    </div>
    <p role="status" id="krl-message">{message}</p>
    {preview && <div className="krl-result" data-valid={preview.valid}>
      <h2>{preview.valid ? 'Sembolik sanal iz' : 'Doğrulama hataları'}</h2>
      {preview.errors.map((item, index) => <p key={index}>{item.file} satır {item.line}: {item.message}</p>)}
      {preview.valid && <><p>{preview.caveat}</p><p>AST: {preview.ast.points.length} nokta, {preview.ast.commands.length} komut</p>
        <ol>{preview.trace.map((item, index) => <li key={index}>{item.line}. satır · {item.type} {item.targets?.join(', ') ?? (item.seconds + ' s')} · sanal zaman {(item.simTimeNs ?? 0) / 1e9} s</li>)}</ol></>}
    </div>}
  </section>
}
