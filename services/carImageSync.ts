import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { bundledCarImages } from '@/assets/car-images';
import { getSetting, setSetting } from '@/database/settingsRepository';
import { type LocalImageStore, setLocalImageStore } from '@/services/carImages';

const REPO = 'luks-reiis/sorteador-forza-horizon-images';
const ROOT_DIRECTORY = 'car-images';
const CURRENT_DIRECTORY = 'current';
// A API de comparação lista no máximo 300 arquivos; acima disso o diff pode estar incompleto.
const COMPARE_FILE_LIMIT = 300;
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

/** Remove pastas por SHA de versões antigas que tenham sobrado. */
function removeLegacyDirectories() {
  const root = new Directory(Paths.document, ROOT_DIRECTORY);
  if (!root.exists) return;
  for (const entry of root.list()) {
    if (entry instanceof Directory && entry.name !== CURRENT_DIRECTORY) {
      entry.delete();
    }
  }
}

function currentDirectory(): Directory {
  return new Directory(Paths.document, ROOT_DIRECTORY, CURRENT_DIRECTORY);
}

/** Versões anteriores ficavam em uma pasta por SHA; move essa pasta para a pasta fixa para não baixar tudo de novo. */
function migrateLegacyDirectory(version: string) {
  const legacy = new Directory(Paths.document, ROOT_DIRECTORY, version);
  const current = currentDirectory();
  if (legacy.exists && !current.exists) legacy.move(current);
}

/** Carrega a pasta local, se houver, para o app usar as cópias locais. */
export async function loadLocalImageStore(db: SQLiteDatabase): Promise<void> {
  const { mode, version } = await getImageSyncState(db);
  if (mode !== 'downloaded' || !version) return setLocalImageStore(null);
  migrateLegacyDirectory(version);
  const directory = currentDirectory();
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

/** Lista os arquivos que mudaram entre dois commits. Retorna `null` quando o diff não é confiável e é preciso baixar tudo. */
async function fetchChangedFiles(
  from: string,
  to: string,
): Promise<{ changed: string[]; removed: string[] } | null> {
  const response = await fetch(
    `https://api.github.com/repos/${REPO}/compare/${from}...${to}`,
    { headers: { Accept: 'application/vnd.github+json' } },
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    files?: { filename: string; status: string; previous_filename?: string }[];
  };
  const files = data.files ?? [];
  if (files.length >= COMPARE_FILE_LIMIT) return null;

  const changed: string[] = [];
  const removed: string[] = [];
  for (const file of files) {
    if (file.status === 'removed') removed.push(file.filename);
    else changed.push(file.filename);
    if (file.previous_filename) removed.push(file.previous_filename);
  }
  return { changed, removed };
}

/**
 * Baixa as imagens do commit mais recente. Se já existe uma cópia local, baixa só os arquivos
 * alterados desde a versão registrada. A versão só é registrada quando tudo estiver no aparelho.
 */
export async function downloadCarImages(
  db: SQLiteDatabase,
  onProgress: (done: number, total: number) => void,
): Promise<string> {
  const version = await fetchLatestImagesVersion();
  const { mode, version: installed } = await getImageSyncState(db);
  if (installed) migrateLegacyDirectory(installed);
  const directory = currentDirectory();

  const urlByName = new Map(
    Object.values(bundledCarImages).map((url) => [
      url.slice(url.lastIndexOf('/') + 1),
      // Baixa do commit exato, não do branch, para o conteúdo bater com a versão registrada.
      url.replace('@main/', `@${version}/`),
    ]),
  );

  const diff =
    mode === 'downloaded' && installed && directory.exists
      ? await fetchChangedFiles(installed, version)
      : null;

  let targets: string[];
  if (diff) {
    for (const name of diff.removed) {
      const file = new File(directory, name);
      if (file.exists) file.delete();
    }
    targets = diff.changed.filter((name) => urlByName.has(name));
  } else {
    if (directory.exists) directory.delete();
    targets = [...urlByName.keys()];
  }
  directory.create({ intermediates: true, idempotent: true });

  let pending = targets;
  let done = 0;
  onProgress(done, targets.length);

  for (let round = 0; round < MAX_ROUNDS && pending.length > 0; round += 1) {
    const failed: string[] = [];
    let next = 0;
    const worker = async () => {
      while (next < pending.length) {
        const name = pending[next];
        next += 1;
        try {
          const file = new File(directory, name);
          if (file.exists) file.delete();
          await File.downloadFileAsync(urlByName.get(name)!, file);
          done += 1;
          onProgress(done, targets.length);
        } catch {
          failed.push(name);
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
  removeLegacyDirectories();
  await loadLocalImageStore(db);
  return version;
}
