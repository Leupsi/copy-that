import { FolderOpen, HardDrive, MemoryStick } from 'lucide-react';

import type { Labels } from '@/i18n';

interface Props {
  labels: Labels;
  kind: 'source' | 'destination';
  value: string;
  onChange(value: string): void;
  onBrowse(): void;
  disabled: boolean;
}

export function PathCard({labels, kind, value, disabled, onChange, onBrowse}: Props) {
  const source = kind === 'source';
  const label = labels.t(source ? 'sourceFolder' : 'destinationFolder');
  const browseLabel = labels.t(source ? 'browseSource' : 'browseDestination');
  const Icon = source ? MemoryStick : HardDrive;
  const folderName = value.trim().replace(/[\\/]+$/, '').split(/[\\/]/).pop() || value.trim();
  return (
    <div className={'path-card ' + kind}>
      <div className="path-top">
        <label htmlFor={kind}><Icon size={16}/>{labels.t(source ? 'source' : 'destination')}
          {folderName && <span className="folder-name" title={value}>{folderName}</span>}</label>
        <button type="button" className="browse" aria-label={browseLabel} title={browseLabel} onClick={onBrowse} disabled={disabled}>
          <FolderOpen size={16}/><span>{labels.t('browse')}</span>
        </button>
      </div>
      <input id={kind} aria-label={label} type="text" spellCheck={false} autoComplete="off"
        placeholder={labels.t(source ? 'sourceHint' : 'destinationHint')} title={value}
        disabled={disabled} value={value} onChange={event => onChange(event.target.value)} />
    </div>
  );
}
