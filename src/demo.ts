import {bytes, type ImportBridge, type Settings, type TransferProgress} from './bridge';

import { translations, type Language } from './i18n';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const examples = [['A001_C001.MP4', 104857600, 'videos'], ['DSC_0426.ARW', 38873492, 'photos'], ['DSC_0427.JPG', 5912132, 'photos'], ['REC_01.WAV', 4346636, 'audio']] as const;

export function createDemoBridge(): ImportBridge {
  let language: Language = 'en';
  let cancelled = false;
  const listeners = new Set<(value: TransferProgress) => void>();
  return {
    platform: 'web',
    setLanguage(value) {language = value;},
    async openFolder() { return prompt(translations(language).t('demoPrompt')); },
    async scan(settings: Settings) {
      const scanLanguage = language;
      await wait(300);
      const samples: Array<readonly [string,number,string]> = [...examples];
      if (settings.includeThumbnails) samples.push(['A001_C001.JPG', 49152, 'photos']);
      const items = samples.filter(([, , type]) => settings.fileFilter === 'all' || settings.fileFilter === type)
        .map(([name,sizeBytes,type]) => {
          const typeLabels: Record<string, string> = {photos:translations(scanLanguage).t('photosFolder'),videos:'Videos',audio:'Audio'};
          const folder = settings.folderMode === 'flat' ? '.' : settings.folderMode === 'mirror' ? 'DCIM' :
            settings.folderMode === 'type_date' ? (typeLabels[type] + '/2026-12-13') : '2026-12-13';
          const targetDir = settings.dst + '/' + folder;
          return {id:name, name, sizeBytes, status:name === 'DSC_0427.JPG' ? 'vorhanden' as const : 'neu' as const, size:bytes(sizeBytes,scanLanguage),
            folder, fullPath:settings.src + '/' + name, targetDir, targetPath:targetDir + '/' + name};
        });
      return {items,totalSize:bytes(items.reduce((sum,item) => sum + (item.status === 'neu' ? item.sizeBytes : 0),0),scanLanguage),
        skippedFolders:0,skippedThumbnails:!settings.includeThumbnails && ['all','photos'].includes(settings.fileFilter) ? 1 : 0};
    },
    onProgress(listener) {listeners.add(listener); return () => {listeners.delete(listener);};},
    async cancelImport() {cancelled = true;},
    async import({items}) {
      cancelled = false;
      const totalBytes = items.reduce((sum, item) => sum + item.sizeBytes, 0);
      const results = [];
      let bytesDone = 0;
      for (const [index, item] of items.entries()) {
        for (let step = 1; step <= 8; step++) {
          await wait(80);
          if (cancelled) return {cancelled:true,results};
          const update = {bytesDone:bytesDone + Math.round(item.sizeBytes * step / 8),totalBytes,
            filesDone:index + (step === 8 ? 1 : 0),totalFiles:items.length,name:item.name};
          listeners.forEach(fn => fn(update));
        }
        bytesDone += item.sizeBytes;
        results.push({id:item.id,ok:true});
      }
      return {cancelled:false,results};
    },
  };
}
