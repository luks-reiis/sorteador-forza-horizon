import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { bundledCarImages } from '@/assets/car-images';
import { getSetting, setSetting } from '@/database/settingsRepository';
import { type LocalImageStore, setLocalImageStore } from '@/services/carImages';

const REPO = 'luks-reiis/sorteador-forza-horizon-images';
const ROOT_DIRECTORY = 'car-images';
const CONCURRENCY = 6;
const MAX_ROUNDS = 3;

export const IMAGE_MODE_SETTING = 'images_mode';
export const IMAGE_VERSION_SETTING = 'images_version';

/** `downloaded`: usa a cópia local. `remote`: usa o CDN direto. Ausente: o usuário ainda não escolheu. */
export type ImageMode = 'downloaded' | 'remote';

export interface ImageSyncState {
  mode: ImageMode | null;
  version: string | null;
}

interface ImageEntry {
  name: string;
  url: string;
}

/** Descobre o commit mais recente do repositório de imagens. Cada commit vira uma pasta própria no aparelho. */
export async function fetchLatestImagesVersion(): Promise<string> {
  const response = await fetch(
    `https://api.github.com/repos/${REPO}/commits/main`,
    {
      headers: { Accept: 'application/vnd.github.sha' },
    },
  );
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
  return (await response.text()).trim();
}

export async function getImageSyncState(
  db: SQLiteDatabase,
): Promise<ImageSyncState> {
  const mode = await getSetting(db, IMAGE_MODE_SETTING);
  const version = await getSetting(db, IMAGE_VERSION_SETTING);
  return {
    mode: mode === 'downloaded' || mode === 'remote' ? mode : null,
    version,
  };
}

/** Carrega a pasta da versão baixada, se houver, para o app usar as cópias locais. */
export async function loadLocalImageStore(db: SQLiteDatabase): Promise<void> {
  const { mode, version } = await getImageSyncState(db);
  if (mode !== 'downloaded' || !version) return setLocalImageStore(null);
  const directory = new Directory(Paths.document, ROOT_DIRECTORY, version);
  if (!directory.exists) return setLocalImageStore(null);
  const names = new Set(directory.list().map((entry) => entry.name));
  const store: LocalImageStore = { directory, names };
  setLocalImageStore(store);
}

/** Escolhe usar o CDN direto e não baixar nada. */
export async function setOnlineImagesMode(db: SQLiteDatabase): Promise<void> {
  await setSetting(db, IMAGE_MODE_SETTING, 'remote');
  setLocalImageStore(null);
}

function entriesForVersion(version: string): ImageEntry[] {
  return Object.values(bundledCarImages).map((url) => ({
    name: url.slice(url.lastIndexOf('/') + 1),
    // Baixa do commit exato, não do branch, para o conteúdo bater com a versão registrada.
    url: url.replace('@main/', `@${version}/`),
  }));
}

/** Remove pastas de versões antigas depois de uma atualização bem-sucedida. */
function removeOtherVersions(keep: string) {
  const root = new Directory(Paths.document, ROOT_DIRECTORY);
  if (!root.exists) return;
  for (const entry of root.list()) {
    if (entry instanceof Directory && entry.name !== keep) entry.delete();
  }
}

/**
 * Baixa todas as imagens do commit mais recente. Arquivos já baixados são pulados, então
 * uma falha de rede pode ser retomada. A versão só é registrada quando tudo estiver no aparelho.
 */
export async function downloadCarImages(
  db: SQLiteDatabase,
  onProgress: (done: number, total: number) => void,
): Promise<string> {
  const version = await fetchLatestImagesVersion();
  const entries = entriesForVersion(version);
  const directory = new Directory(Paths.document, ROOT_DIRECTORY, version);
  directory.create({ intermediates: true, idempotent: true });

  let pending = entries.filter(
    (entry) => !new File(directory, entry.name).exists,
  );
  let done = entries.length - pending.length;
  onProgress(done, entries.length);

  for (let round = 0; round < MAX_ROUNDS && pending.length > 0; round += 1) {
    const failed: ImageEntry[] = [];
    let next = 0;
    const worker = async () => {
      while (next < pending.length) {
        const entry = pending[next];
        next += 1;
        try {
          await File.downloadFileAsync(
            entry.url,
            new File(directory, entry.name),
          );
          done += 1;
          onProgress(done, entries.length);
        } catch {
          failed.push(entry);
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    pending = failed;
  }

  if (pending.length > 0) {
    throw new Error(
      `Não foi possível baixar ${pending.length} imagens. Verifique a conexão e tente de novo.`,
    );
  }

  await setSetting(db, IMAGE_VERSION_SETTING, version);
  await setSetting(db, IMAGE_MODE_SETTING, 'downloaded');
  removeOtherVersions(version);
  await loadLocalImageStore(db);
  return version;
}
