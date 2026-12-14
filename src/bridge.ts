export type Filter = 'all' | 'photos' | 'videos' | 'audio';
export type Structure = 'date_day' | 'type_date' | 'flat' | 'mirror';
export type Mode = 'copy' | 'move';

export interface Settings {
  src: string;
  dst: string;
  fileFilter: Filter;
  folderMode: Structure;
  includeThumbnails: boolean;
}

export interface MediaFile {
  id: string;
  status: 'neu' | 'vorhanden';
  fullPath: string;
  targetPath: string;
  targetDir: string;
  name: string;
  folder: string;
  size: string;
  sizeBytes: number;
}

export interface ScanResult {
  items: MediaFile[];
  totalSize: string;
  skippedThumbnails: number;
  skippedFolders: number;
}

export interface TransferProgress {
  bytesDone: number;
  totalBytes: number;
  filesDone: number;
  totalFiles: number;
  name: string;
}

export interface TransferResult {
  results: {id: string; ok: boolean; error?: string}[];
  cancelled: boolean;
}

export interface ImportBridge {
  platform: string;
  openFolder(): Promise<string | null>;
  scan(settings: Settings): Promise<ScanResult>;
  import(options: {items: MediaFile[]; mode: Mode}): Promise<TransferResult>;
  onProgress(callback: (progress: TransferProgress) => void): () => void;
  cancelImport(): Promise<unknown>;
}

declare global {
  interface Window { electronAPI?: ImportBridge }
}

export function bytes(value: number) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const unit = Math.min(units.length - 1, Math.floor(Math.log(Math.max(1, value)) / Math.log(1024)));
  return (value / 1024 ** unit).toLocaleString('de-DE', {maximumFractionDigits: unit ? 1 : 0}) + ' ' + units[unit];
}
