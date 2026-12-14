import { useLayoutEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Music2 } from 'lucide-react';
import { bytes, type MediaFile, type TransferResult } from '@/bridge';

import { readError, type Labels } from '@/i18n';

const rowHeight = 38;
export function PreviewTable({items, outcomes, mode, labels}: {
  labels: Labels;
  items: MediaFile[];
  outcomes: Map<string, TransferResult['results'][number]>;
  mode: 'copy' | 'move';
}) {
  const { t } = labels;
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
    <div className="file-table" role="table" aria-label={t('table')} aria-rowcount={items.length + 1}>
      <div className="file-row file-head" role="row">
        {[t('nameColumn'), t('destinationFolder'), t('sizeColumn'), t('statusColumn')].map(title => <span key={title} role="columnheader">{title}</span>)}
      </div>
      <div className="file-scroll" role="rowgroup" ref={scroller} tabIndex={0} aria-label={t('list')}
        onScroll={event => setOffset(event.currentTarget.scrollTop)}>
        <div aria-hidden="true" style={{height: start * rowHeight}} />
        {items.slice(start, end).map((item, index) => {
          const outcome = outcomes.get(item.id);
          const targetName = item.targetPath.split(/[\\/]/).pop();
          const renamed = targetName && targetName !== item.name;
          const displayedName = renamed ? targetName : item.name;
          const nameHint = renamed ? item.fullPath + ' → ' + item.targetPath : item.fullPath;
          const status = outcome ? (outcome.ok ? (mode === 'copy' ? 'copied' : 'moved') : 'failed') : item.status === 'neu' ? 'new' : 'present';
          const Icon = /\.(mp4|mov|avi|mkv|m4v|mts|m2ts|3gp|wmv|flv)$/i.test(item.name) ? Film :
            /\.(mp3|wav|flac|aac|m4a|ogg|wma)$/i.test(item.name) ? Music2 : ImageIcon;
          return <div key={item.id} className="file-row" role="row" aria-rowindex={start + index + 2}>
            <span className="file-name" role="cell" title={nameHint}><Icon size={15}/><span>{displayedName}</span></span>
            <span role="cell" title={item.targetPath}>{!item.folder || item.folder === '.' ? t('inDestination') : item.folder}</span>
            <span className="number" role="cell">{bytes(item.sizeBytes,labels.language)}</span>
            <span role="cell" title={outcome?.localized ? labels.errorText(outcome.localized) : outcome?.error ? labels.errorText(readError(outcome.error)) : undefined}><span className={'status-tag ' + (status === 'failed' ? 'failed' : item.status === 'neu' ? 'fresh' : '')}>{t(status)}</span></span>
          </div>;
        })}
        <div aria-hidden="true" style={{height: (items.length - end) * rowHeight}} />
      </div>
    </div>
  );
}
