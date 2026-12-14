import { FolderOpen, HardDrive, MemoryStick } from 'lucide-react';

interface Props {
  kind: 'source' | 'destination';
  value: string;
  onChange(value: string): void;
  onBrowse(): void;
  disabled: boolean;
}

export function PathCard({kind, value, disabled, onChange, onBrowse}: Props) {
  const source = kind === 'source';
  const label = source ? 'Quellordner' : 'Zielordner';
  const Icon = source ? MemoryStick : HardDrive;
  const folderName = value.trim().replace(/[\\/]+$/, '').split(/[\\/]/).pop() || value.trim();
  return (
    <div className={'path-card ' + kind}>
      <div className="path-top">
        <label htmlFor={kind}><Icon size={16}/>{source ? 'Quelle' : 'Ziel'}
          {folderName && <span className="folder-name" title={value}>{folderName}</span>}</label>
        <button type="button" className="browse" aria-label={label + ' auswählen'} title={label + ' auswählen'} onClick={onBrowse} disabled={disabled}>
          <FolderOpen size={16}/><span>Auswählen</span>
        </button>
      </div>
      <input id={kind} aria-label={label} type="text" spellCheck={false} autoComplete="off"
        placeholder={source ? 'Karte oder Ordner wählen' : 'Importordner wählen'} title={value}
        disabled={disabled} value={value} onChange={event => onChange(event.target.value)} />
    </div>
  );
}
