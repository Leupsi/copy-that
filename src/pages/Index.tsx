import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Check, ChevronRight, CircleAlert, Copy, Files, FolderTree,
  Image as ImageIcon, Layers2, List, LoaderCircle, RefreshCw, ScanLine, SlidersHorizontal, Square, X } from 'lucide-react';
import { PathCard } from '@/components/copythat/PathCard';
import { PreviewTable } from '@/components/copythat/PreviewTable';
import { bytes, type Filter, type Mode, type Settings, type Structure, type ScanResult, type TransferProgress, type TransferResult } from '@/bridge';
import { createDemoBridge } from '@/demo';
import { readError, savedLanguage, storeLanguage, translations, type ErrorDetail, type Labels, type Language } from '@/i18n';

const demo = !window.electronAPI;
const api = window.electronAPI || createDemoBridge();
const filterKeys: Filter[] = ['all','photos','videos','audio'];
const structureKeys: Structure[] = ['date_day','type_date','flat','mirror'];
const settingsKey = 'copythat.import-settings.v1';
type Phase = 'idle' | 'scanning' | 'ready' | 'importing' | 'finished' | 'error';
type Log = {time: number; message: (labels: Labels) => string; error: boolean};
function entry(message: Log['message'], error = false): Log { return {time:Date.now(),message,error}; }

function initialSettings(): Settings {
  const defaults: Settings = {src:demo ? (savedLanguage() === 'de' ? '/Demo/Kamera' : '/Demo/Camera') : '',dst:demo ? '/Demo/Import' : '',fileFilter:'all',folderMode:'date_day',includeThumbnails:false};
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || 'null');
    if (saved && typeof saved.src === 'string' && typeof saved.dst === 'string' &&
        filterKeys.includes(saved.fileFilter) && structureKeys.includes(saved.folderMode) && typeof saved.includeThumbnails === 'boolean') return saved;
  } catch { /* Use defaults if settings storage is unavailable. */ }
  return defaults;
}

export default function Index() {
  const [language, setLanguage] = useState<Language>(savedLanguage);
  const labels = useMemo(() => translations(language), [language]);
  const { t } = labels;
  const [settings, setSettings] = useState(initialSettings);
  const [mode, setMode] = useState<Mode>('copy');
  const [phase, setPhase] = useState<Phase>('idle');
  const [tab, setTab] = useState<'files'|'log'>('files');
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<ErrorDetail | null>(null);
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
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = 'Copy That · ' + labels.t('mediaImport');
    storeLanguage(language);
    api.setLanguage?.(language);
  }, [language, labels]);

  useEffect(() => api.onProgress(setProgress), []);

  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    if (busyRef.current || settings[key] === value) return;
    setSettings(previous => ({...previous,[key]:value}));
    setPhase('idle'); setScan(null); setResult(null); setError(null); setProgress(null); setTab('files');
  }
  async function browse(key: 'src' | 'dst') {
    try {const selection = await api.openFolder(); if (selection) change(key,selection);}
    catch (e) {setError(readError(e));}
  }
  async function inspect() {
    if (busyRef.current || !validPaths) return;
    busyRef.current = true;
    setPhase('scanning'); setScan(null); setResult(null); setProgress(null); setError(null); setTab('files');
    setLogs([entry(l => l.t('scanStarted') + ' · ' + settings.src)]);
    try {
      const current = {...settings,src:settings.src.trim(),dst:settings.dst.trim()};
      const found = await api.scan(current);
      setScan(found); setPhase('ready');
      setLogs(previous => [...previous,entry(l => l.files(found.items.length) + ' ' + l.t('inPreview') + ' · ' + l.skipped(found.skippedThumbnails) + '.'),
        ...(found.skippedFolders ? [entry(l => l.unreadable(found.skippedFolders),true)] : [])]);
      try {localStorage.setItem(settingsKey,JSON.stringify(current));} catch { /* Storage is optional. */ }
    } catch (e) {const msg = readError(e); setPhase('error'); setError(msg); setLogs(previous => [...previous,entry(l => l.errorText(msg),true)]); }
    finally {busyRef.current = false;}
  }
  async function transfer() {
    if (busyRef.current || !canImport) return;
    busyRef.current = true; setPhase('importing'); setStopping(false); setError(null);
    setProgress({bytesDone:0,totalBytes,filesDone:0,totalFiles:newItems.length,name:newItems[0].name});
    setLogs(previous => [...previous,entry(l => l.t('importStarted') + ' · ' + settings.dst)]);
    try {
      const outcome = await api.import({items:newItems,mode});
      setResult(outcome); setPhase('finished');
      const failures = outcome.results.filter(item => !item.ok);
      setLogs(previous => [...previous,...failures.map(item => entry(l => item.id + ' · ' + (item.localized ? l.errorText(item.localized) : item.error ? l.errorText(readError(item.error)) : l.t('transferFailed')),true)),
        entry(l => l.t(outcome.cancelled ? 'importStopped' : 'importFinished') + ' · ' + l.transferred(outcome.results.length - failures.length,newItems.length) + '.')]);
      if (failures.length) setTab('log');
    } catch (e) {const msg = readError(e); setError(msg); setPhase('error'); setLogs(previous => [...previous,entry(l => l.errorText(msg),true)]); }
    finally {busyRef.current = false; setStopping(false);}
  }
  async function stop() {
    setStopping(true);
    try {await api.cancelImport();}
    catch (e) {setError(readError(e)); setStopping(false);}
  }
  function switchMode(next: Mode) {
    if (busy || next === mode) return;
    setMode(next);
    if (phase === 'finished') {setScan(null); setResult(null); setProgress(null); setPhase('idle');}
  }

  let status: string = t(validPaths ? 'ready' : !settings.src.trim() ? 'chooseSource' : 'chooseDestination');
  let detail = '';
  if (phase === 'scanning') {status = t('scanning'); detail = settings.src;}
  if (phase === 'ready') {
    status = newItems.length ? labels.files(newItems.length,true) + ' · ' + bytes(totalBytes,language) : t(scan?.items.length ? 'allPresent' : 'noneFound');
    detail = mode === 'move' && canImport ? t('moveNotice') : '';
  }
  if (importing) {
    status = stopping ? t('stopping') : labels.working(mode,newItems.length);
    detail = (progress?.name || '') + ' · ' + bytes(progress?.bytesDone || 0,language) + ' / ' + bytes(totalBytes,language);
  }
  if (phase === 'finished') {
    status = t(result?.cancelled ? 'cancelled' : failed ? 'finishedWithErrors' : 'finished');
    detail = labels.transferred(succeeded,newItems.length,mode) + (failed ? ' · ' + labels.errorCount(failed) : '');
  }
  if (error) {status = t(phase === 'error' ? 'operationFailed' : 'notice'); detail = labels.errorText(error);}
  const StatusIcon = busy ? LoaderCircle : failed || error ? CircleAlert : completed ? Check : ScanLine;

  return <div className={'app-shell platform-' + api.platform}>
    <header className="app-header">
      <div className="brand"><span className="brand-mark"><Layers2 size={21} strokeWidth={2.5}/></span><h1>Copy That</h1><span className="product-area">{demo ? 'Demo' : t('mediaImport')}</span></div>
      <div className="mode-switch" role="group" aria-label={t('transferMode')}>
        <button disabled={busy} aria-pressed={mode === 'copy'} onClick={() => switchMode('copy')}><Copy size={14}/>{t('copy')}</button>
        <button disabled={busy} aria-pressed={mode === 'move'} onClick={() => switchMode('move')}><ArrowRight size={15}/>{t('move')}</button>
      </div>
      <div className="language-switch" role="group" aria-label={t('language')}>
        <button lang="en" aria-label="English" title="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
        <button lang="de" aria-label="Deutsch" title="Deutsch" aria-pressed={language === 'de'} onClick={() => setLanguage('de')}>DE</button>
      </div>
    </header>

    <main>
      <section className="route" aria-label={t('folders')}>
        <PathCard labels={labels} kind="source" disabled={busy} value={settings.src} onChange={value => change('src',value)} onBrowse={() => browse('src')}/>
        <span className="route-arrow" aria-hidden="true"><ArrowRight size={17}/></span>
        <PathCard labels={labels} kind="destination" disabled={busy} value={settings.dst} onChange={value => change('dst',value)} onBrowse={() => browse('dst')}/>
      </section>
      <section className="option-strip" aria-label={t('currentOptions')}>
        <div className="option-summary"><span><ImageIcon/>{t(settings.fileFilter)}</span><span><FolderTree/>{t(settings.folderMode)}</span>
          <span className="thumbnail-summary">{t(settings.includeThumbnails ? 'includePreviews' : 'skipPreviews')}</span></div>
        <button className="settings-button" disabled={busy} onClick={() => options.current?.showModal()}><SlidersHorizontal size={15}/>{t('options')}</button>
      </section>
      <section className="workspace">
        <div className="list-toolbar">
          <div className="view-switch" role="group" aria-label={t('view')}>
            <button aria-pressed={tab === 'files'} onClick={() => setTab('files')}><Files size={15}/>{t('preview')} {scan && <span className="counter">{labels.n(scan.items.length)}</span>}</button>
            <button aria-pressed={tab === 'log'} onClick={() => setTab('log')}><List size={15}/>{t('log')}</button>
          </div>
          {scan && <button className="refresh" title={t('refresh')} aria-label={t('refresh')} onClick={inspect} disabled={busy}><RefreshCw size={15}/></button>}
        </div>
        {tab === 'files' && !!scan?.items.length ? <PreviewTable labels={labels} items={scan.items} outcomes={outcomes} mode={mode}/> :
          tab === 'log' && logs.length ? <div className="log-list" tabIndex={0} aria-label={t('importLog')}>{logs.map((line,i) => <div key={i} className={line.error ? 'log-error' : ''}><time>{labels.time(line.time)}</time><span>{line.message(labels)}</span></div>)}</div> :
          <div className="empty">
            <div className="empty-icon">{phase === 'scanning' ? <LoaderCircle className="spin"/> : tab === 'log' ? <List/> : <Files/>}</div>
            <h2>{t(tab === 'log' ? 'emptyLog' : phase === 'scanning' ? 'findingMedia' : scan ? 'noMedia' : phase === 'error' ? 'previewUnavailable' : 'emptyPreview')}</h2>
            <p>{t(tab === 'log' ? 'emptyLogHint' : phase === 'scanning' ? 'scanningHint' : scan ? 'noMediaHint' : phase === 'error' ? 'errorHint' : 'emptyPreviewHint')}</p>
          </div>}
        {scan && <div className="scan-note"><span>{labels.n(scan.items.length - newItems.length)} {t('alreadyPresent')}</span><span>{labels.skipped(scan.skippedThumbnails)}</span>
          {scan.skippedFolders > 0 && <span>{labels.unreadable(scan.skippedFolders)}</span>}</div>}
      </section>
    </main>

    <footer className={'transfer-dock ' + (importing || phase === 'finished' ? 'show-progress' : '')}>
      {(importing || phase === 'finished') && <div className="track" role="progressbar" aria-label={t('progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div style={{width:percent + '%'}}/></div>}
      <div className="dock-inner">
        <div className={'status-icon ' + (failed || error ? 'warning' : '')}><StatusIcon className={busy ? 'spin' : ''} size={19}/></div>
        <div className="status-text"><strong role="status">{status}{importing && <span className="percent">{labels.percent(percent)}</span>}</strong>
          {detail && <span className="status-detail" title={detail}>{detail}</span>}</div>
        {importing ? <button className="action cancel" onClick={stop} disabled={stopping}><Square size={13}/>{t('cancel')}</button> :
          <button className="action primary" disabled={busy || !validPaths} onClick={canImport ? transfer : inspect}>
            {canImport ? <ArrowDownToLine size={17}/> : <ScanLine size={17}/>}
            {canImport ? labels.action(mode,newItems.length) : t(phase === 'finished' || phase === 'ready' ? 'rescan' : 'createPreview')}
          </button>}
      </div>
    </footer>

    <dialog ref={options} className="options-dialog" aria-labelledby="options-title" onClick={e => {if (e.target === e.currentTarget) options.current?.close();}}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2 id="options-title">{t('options')}</h2><button aria-label={t('close')} onClick={() => options.current?.close()}><X size={18}/></button></div>
        <label className="select-label">{t('fileTypes')}<select value={settings.fileFilter} onChange={e => change('fileFilter',e.target.value as Filter)}>{filterKeys.map(v => <option key={v} value={v}>{t(v)}</option>)}</select></label>
        <label className="select-label">{t('structure')}<select value={settings.folderMode} onChange={e => change('folderMode',e.target.value as Structure)}>{structureKeys.map(v => <option key={v} value={v}>{t(v)}</option>)}</select></label>
        <label className="checkbox-label"><input type="checkbox" checked={settings.includeThumbnails} onChange={e => change('includeThumbnails',e.target.checked)}/><span><strong>{t('thumbnailOption')}</strong><small>{t('thumbnailHint')}</small></span></label>
        <button className="action primary dialog-close" onClick={() => options.current?.close()}>{t('done')}<ChevronRight size={16}/></button>
      </div>
    </dialog>
  </div>;
}
