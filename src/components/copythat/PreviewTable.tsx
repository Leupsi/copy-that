import { useLayoutEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Music2 } from 'lucide-react';
import { bytes, type MediaFile, type TransferResult } from '@/bridge';

const rowHeight = 38;
export function PreviewTable({items, outcomes, mode}: {
  items: MediaFile[];
  outcomes: Map<string, TransferResult['results'][number]>;
  mode: 'copy' | 'move';
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [visible, setVisible] = useState(30);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setVisible(Math.ceil(element.clientHeight / rowHeight) + 10));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const start = Math.max(0, Math.min(items.length - visible, Math.floor(offset / rowHeight) - 5));
  const end = Math.min(start + visible, items.length);
  return (
    <div className="file-table" role="table" aria-label="Importvorschau" aria-rowcount={items.length + 1}>
      <div className="file-row file-head" role="row">
        {['Dateiname', 'Zielordner', 'Größe', 'Status'].map(title => <span key={title} role="columnheader">{title}</span>)}
      </div>
      <div className="file-scroll" role="rowgroup" ref={scroller} tabIndex={0} aria-label="Dateiliste"
        onScroll={event => setOffset(event.currentTarget.scrollTop)}>
        <div aria-hidden="true" style={{height: start * rowHeight}} />
        {items.slice(start, end).map((item, index) => {
          const outcome = outcomes.get(item.id);
          const targetName = item.targetPath.split(/[\\/]/).pop();
          const renamed = targetName && targetName !== item.name;
          const displayedName = renamed ? targetName : item.name;
          const nameHint = renamed ? item.fullPath + ' → ' + item.targetPath : item.fullPath;
          const status = outcome ? (outcome.ok ? (mode === 'copy' ? 'Kopiert' : 'Verschoben') : 'Fehler') : item.status === 'neu' ? 'Neu' : 'Vorhanden';
          const Icon = /\.(mp4|mov|avi|mkv|m4v|mts|m2ts|3gp|wmv|flv)$/i.test(item.name) ? Film :
            /\.(mp3|wav|flac|aac|m4a|ogg|wma)$/i.test(item.name) ? Music2 : ImageIcon;
          return <div key={item.id} className="file-row" role="row" aria-rowindex={start + index + 2}>
            <span className="file-name" role="cell" title={nameHint}><Icon size={15}/><span>{displayedName}</span></span>
            <span role="cell" title={item.targetPath}>{!item.folder || item.folder === '.' ? 'Direkt im Ziel' : item.folder}</span>
            <span className="number" role="cell">{bytes(item.sizeBytes)}</span>
            <span role="cell" title={outcome?.error}><span className={'status-tag ' + (status === 'Fehler' ? 'failed' : item.status === 'neu' ? 'fresh' : '')}>{status}</span></span>
          </div>;
        })}
        <div aria-hidden="true" style={{height: (items.length - end) * rowHeight}} />
      </div>
    </div>
  );
}
