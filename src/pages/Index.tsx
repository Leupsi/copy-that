import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Check, ChevronRight, CircleAlert, Copy, Files, FolderTree,
  Image as ImageIcon, Layers2, List, LoaderCircle, RefreshCw, ScanLine, SlidersHorizontal, Square, X } from 'lucide-react';
import { PathCard } from '@/components/copythat/PathCard';
import { PreviewTable } from '@/components/copythat/PreviewTable';
import { bytes, type Filter, type Mode, type Settings, type Structure, type ScanResult, type TransferProgress, type TransferResult } from '@/bridge';
import { createDemoBridge } from '@/demo';

const demo = !window.electronAPI;
const api = window.electronAPI || createDemoBridge();
const filters = {all:'Alle Medien',photos:'Nur Fotos',videos:'Nur Videos',audio:'Nur Audio'};
const structures = {date_day:'Nach Datum',type_date:'Typ und Datum',flat:'Ein Ordner',mirror:'Originalstruktur'};
const settingsKey = 'copythat.import-settings.v1';
type Phase = 'idle' | 'scanning' | 'ready' | 'importing' | 'finished' | 'error';
type Log = {time: string; message: string; error?: boolean};
function entry(message: string, error = false): Log { return {time: new Date().toLocaleTimeString('de-DE'),message,error}; }
function files(count: number) { return count + (count === 1 ? ' Datei' : ' Dateien'); }
function skippedPreviews(count: number) { return count + (count === 1 ? ' Video-Vorschaubild' : ' Video-Vorschaubilder') + ' ausgelassen'; }
function messageOf(e: unknown) { return e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e); }

function initialSettings(): Settings {
  const defaults: Settings = {src:demo ? '/Demo/Kamera' : '',dst:demo ? '/Demo/Import' : '',fileFilter:'all',folderMode:'date_day',includeThumbnails:false};
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || 'null');
    if (saved && typeof saved.src === 'string' && typeof saved.dst === 'string' &&
        saved.fileFilter in filters && saved.folderMode in structures && typeof saved.includeThumbnails === 'boolean') return saved;
  } catch { /* Use defaults if settings storage is unavailable. */ }
  return defaults;
}

export default function Index() {
  const [settings, setSettings] = useState(initialSettings);
  const [mode, setMode] = useState<Mode>('copy');
  const [phase, setPhase] = useState<Phase>('idle');
  const [tab, setTab] = useState<'files'|'log'>('files');
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<Log[]>([]);
  const options = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const busy = phase === 'scanning' || phase === 'importing';
  const newItems = useMemo(() => scan?.items.filter(item => item.status === 'neu') || [], [scan]);
  const totalBytes = useMemo(() => newItems.reduce((sum,item) => sum + item.sizeBytes,0), [newItems]);
  const outcomes = useMemo(() => new Map(result?.results.map(item => [item.id,item])), [result]);
  const succeeded = result?.results.filter(item => item.ok).length ?? 0;
  const failed = (result?.results.length ?? 0) - succeeded;
  const importing = phase === 'importing';
  const canImport = phase === 'ready' && newItems.length > 0;
  const validPaths = !!(settings.src.trim() && settings.dst.trim());
  const completed = phase === 'finished' && !result?.cancelled && !failed;
  const rawFraction = progress?.totalBytes ? progress.bytesDone / progress.totalBytes : (progress?.filesDone || 0) / (progress?.totalFiles || 1);
  const percent = completed ? 100 : Math.min(importing ? 99 : 100, Math.max(0, Math.floor(rawFraction * 100)));
  const verb = mode === 'copy' ? 'kopieren' : 'verschieben';

  useEffect(() => api.onProgress(setProgress), []);

  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    if (busyRef.current || settings[key] === value) return;
    setSettings(previous => ({...previous,[key]:value}));
    setPhase('idle'); setScan(null); setResult(null); setError(''); setProgress(null); setTab('files');
  }
  async function browse(key: 'src' | 'dst') {
    try {const selection = await api.openFolder(); if (selection) change(key,selection);}
    catch (e) {setError(messageOf(e));}
  }
  async function inspect() {
    if (busyRef.current || !validPaths) return;
    busyRef.current = true;
    setPhase('scanning'); setScan(null); setResult(null); setProgress(null); setError(''); setTab('files');
    setLogs([entry('Scan gestartet · ' + settings.src)]);
    try {
      const current = {...settings,src:settings.src.trim(),dst:settings.dst.trim()};
      const found = await api.scan(current);
      setScan(found); setPhase('ready');
      setLogs(previous => [...previous,entry(files(found.items.length) + ' in der Vorschau · ' + skippedPreviews(found.skippedThumbnails) + '.'),
        ...(found.skippedFolders ? [entry(found.skippedFolders + (found.skippedFolders === 1 ? ' Ordner konnte' : ' Ordner konnten') + ' nicht gelesen werden.',true)] : [])]);
      try {localStorage.setItem(settingsKey,JSON.stringify(current));} catch { /* Storage is optional. */ }
    } catch (e) {const msg = messageOf(e); setPhase('error'); setError(msg); setLogs(previous => [...previous,entry(msg,true)]); }
    finally {busyRef.current = false;}
  }
  async function transfer() {
    if (busyRef.current || !canImport) return;
    busyRef.current = true; setPhase('importing'); setStopping(false); setError('');
    setProgress({bytesDone:0,totalBytes,filesDone:0,totalFiles:newItems.length,name:newItems[0].name});
    setLogs(previous => [...previous,entry('Import gestartet · ' + settings.dst)]);
    try {
      const outcome = await api.import({items:newItems,mode});
      setResult(outcome); setPhase('finished');
      const failures = outcome.results.filter(item => !item.ok);
      setLogs(previous => [...previous,...failures.map(item => entry(item.id + ' · ' + (item.error || 'Übertragung fehlgeschlagen'),true)),
        entry((outcome.cancelled ? 'Abgebrochen' : 'Import beendet') + ' · ' + (outcome.results.length - failures.length) + ' von ' + files(newItems.length) + ' übertragen.')]);
      if (failures.length) setTab('log');
    } catch (e) {const msg = messageOf(e); setError(msg); setPhase('error'); setLogs(previous => [...previous,entry(msg,true)]); }
    finally {busyRef.current = false; setStopping(false);}
  }
  async function stop() {
    setStopping(true);
    try {await api.cancelImport();}
    catch (e) {setError(messageOf(e)); setStopping(false);}
  }
  function switchMode(next: Mode) {
    if (busy || next === mode) return;
    setMode(next);
    if (phase === 'finished') {setScan(null); setResult(null); setProgress(null); setPhase('idle');}
  }

  let status = validPaths ? 'Bereit für die Vorschau' : !settings.src.trim() ? 'Quellordner wählen' : 'Zielordner wählen';
  let detail = '';
  if (phase === 'scanning') {status = 'Quelle wird durchsucht …'; detail = settings.src;}
  if (phase === 'ready') {
    status = newItems.length ? newItems.length + (newItems.length === 1 ? ' neue Datei' : ' neue Dateien') + ' · ' + bytes(totalBytes) : scan?.items.length ? 'Alle Dateien bereits vorhanden' : 'Keine passenden Medien gefunden';
    detail = mode === 'move' && canImport ? 'Übertragene Dateien werden aus der Quelle entfernt.' : '';
  }
  if (importing) {
    status = stopping ? 'Abbruch läuft …' : (newItems.length === 1 ? 'Datei wird ' : 'Dateien werden ') + (mode === 'copy' ? 'kopiert' : 'verschoben');
    detail = (progress?.name || '') + ' · ' + bytes(progress?.bytesDone || 0) + ' / ' + bytes(totalBytes);
  }
  if (phase === 'finished') {
    status = result?.cancelled ? 'Import abgebrochen' : failed ? 'Import mit Fehlern beendet' : 'Import abgeschlossen';
    detail = succeeded + ' von ' + files(newItems.length) + ' ' + (mode === 'copy' ? 'kopiert' : 'verschoben') + (failed ? ' · ' + failed + ' Fehler' : '');
  }
  if (error) {status = phase === 'error' ? 'Vorgang fehlgeschlagen' : 'Hinweis'; detail = error;}
  const StatusIcon = busy ? LoaderCircle : failed || error ? CircleAlert : completed ? Check : ScanLine;

  return <div className={'app-shell platform-' + api.platform}>
    <header className="app-header">
      <div className="brand"><span className="brand-mark"><Layers2 size={21} strokeWidth={2.5}/></span><h1>Copy That</h1><span className="product-area">{demo ? 'Demo' : 'Medienimport'}</span></div>
      <div className="mode-switch" role="group" aria-label="Übertragungsmodus">
        <button disabled={busy} aria-pressed={mode === 'copy'} onClick={() => switchMode('copy')}><Copy size={14}/>Kopieren</button>
        <button disabled={busy} aria-pressed={mode === 'move'} onClick={() => switchMode('move')}><ArrowRight size={15}/>Verschieben</button>
      </div>
    </header>

    <main>
      <section className="route" aria-label="Ordner für den Import">
        <PathCard kind="source" disabled={busy} value={settings.src} onChange={value => change('src',value)} onBrowse={() => browse('src')}/>
        <span className="route-arrow" aria-hidden="true"><ArrowRight size={17}/></span>
        <PathCard kind="destination" disabled={busy} value={settings.dst} onChange={value => change('dst',value)} onBrowse={() => browse('dst')}/>
      </section>
      <section className="option-strip" aria-label="Aktuelle Importoptionen">
        <div className="option-summary"><span><ImageIcon/>{filters[settings.fileFilter]}</span><span><FolderTree/>{structures[settings.folderMode]}</span>
          <span className="thumbnail-summary">{settings.includeThumbnails ? 'Mit Video-Vorschaubildern' : 'Ohne Video-Vorschaubilder'}</span></div>
        <button className="settings-button" disabled={busy} onClick={() => options.current?.showModal()}><SlidersHorizontal size={15}/>Importoptionen</button>
      </section>
      <section className="workspace">
        <div className="list-toolbar">
          <div className="view-switch" role="group" aria-label="Ansicht">
            <button aria-pressed={tab === 'files'} onClick={() => setTab('files')}><Files size={15}/>Vorschau {scan && <span className="counter">{scan.items.length}</span>}</button>
            <button aria-pressed={tab === 'log'} onClick={() => setTab('log')}><List size={15}/>Protokoll</button>
          </div>
          {scan && <button className="refresh" title="Vorschau aktualisieren" aria-label="Vorschau aktualisieren" onClick={inspect} disabled={busy}><RefreshCw size={15}/></button>}
        </div>
        {tab === 'files' && !!scan?.items.length ? <PreviewTable items={scan.items} outcomes={outcomes} mode={mode}/> :
          tab === 'log' && logs.length ? <div className="log-list" tabIndex={0} aria-label="Importprotokoll">{logs.map((line,i) => <div key={i} className={line.error ? 'log-error' : ''}><time>{line.time}</time><span>{line.message}</span></div>)}</div> :
          <div className="empty">
            <div className="empty-icon">{phase === 'scanning' ? <LoaderCircle className="spin"/> : tab === 'log' ? <List/> : <Files/>}</div>
            <h2>{tab === 'log' ? 'Noch keine Einträge' : phase === 'scanning' ? 'Medien werden gesucht' : scan ? 'Keine passenden Medien' : phase === 'error' ? 'Vorschau nicht verfügbar' : 'Noch keine Vorschau'}</h2>
            <p>{tab === 'log' ? 'Hier erscheinen Scanergebnisse und Importmeldungen.' : phase === 'scanning' ? 'Die Vorschau erscheint nach dem Scan.' : scan ? 'Prüfe die Quelle und den Dateifilter.' : phase === 'error' ? 'Details findest du im Protokoll.' : 'Wähle Quelle und Ziel und erstelle eine Vorschau.'}</p>
          </div>}
        {scan && <div className="scan-note"><span>{scan.items.length - newItems.length} bereits vorhanden</span><span>{skippedPreviews(scan.skippedThumbnails)}</span>
          {scan.skippedFolders > 0 && <span>{scan.skippedFolders} Ordner unlesbar</span>}</div>}
      </section>
    </main>

    <footer className={'transfer-dock ' + (importing || phase === 'finished' ? 'show-progress' : '')}>
      {(importing || phase === 'finished') && <div className="track" role="progressbar" aria-label="Übertragungsfortschritt" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div style={{width:percent + '%'}}/></div>}
      <div className="dock-inner">
        <div className={'status-icon ' + (failed || error ? 'warning' : '')}><StatusIcon className={busy ? 'spin' : ''} size={19}/></div>
        <div className="status-text"><strong role="status">{status}{importing && <span className="percent">{percent} %</span>}</strong>
          {detail && <span className="status-detail" title={detail}>{detail}</span>}</div>
        {importing ? <button className="action cancel" onClick={stop} disabled={stopping}><Square size={13}/>Abbrechen</button> :
          <button className="action primary" disabled={busy || !validPaths} onClick={canImport ? transfer : inspect}>
            {canImport ? <ArrowDownToLine size={17}/> : <ScanLine size={17}/>}
            {canImport ? files(newItems.length) + ' ' + verb : phase === 'finished' || phase === 'ready' ? 'Erneut scannen' : 'Vorschau erstellen'}
          </button>}
      </div>
    </footer>

    <dialog ref={options} className="options-dialog" aria-labelledby="options-title" onClick={e => {if (e.target === e.currentTarget) options.current?.close();}}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2 id="options-title">Importoptionen</h2><button aria-label="Schließen" onClick={() => options.current?.close()}><X size={18}/></button></div>
        <label className="select-label">Dateitypen<select value={settings.fileFilter} onChange={e => change('fileFilter',e.target.value as Filter)}>{Object.entries(filters).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        <label className="select-label">Zielstruktur<select value={settings.folderMode} onChange={e => change('folderMode',e.target.value as Structure)}>{Object.entries(structures).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        <label className="checkbox-label"><input type="checkbox" checked={settings.includeThumbnails} onChange={e => change('includeThumbnails',e.target.checked)}/><span><strong>Video-Vorschaubilder mitnehmen</strong><small>Importiert auch erkannte JPEG-Begleitbilder der Kamera, wenn der Dateifilter Fotos einschließt.</small></span></label>
        <button className="action primary dialog-close" onClick={() => options.current?.close()}>Fertig<ChevronRight size={16}/></button>
      </div>
    </dialog>
  </div>;
}
