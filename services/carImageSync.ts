import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { unzip } from 'react-native-zip-archive';

import { getSetting, setSetting } from '@/database/settingsRepository';
import { type LocalImageStore, setLocalImageStore } from '@/services/carImages';

const REPO = 'luks-reiis/sorteador-forza-horizon-images';
const ROOT_DIRECTORY = 'car-images';
const CURRENT_DIRECTORY = 'current';
const STAGING_DIRECTORY = 'staging';
const INSTALLED_MANIFEST_FILE = 'installed-manifest.json';
const MANIFEST_PATH = 'batches/manifest.json';
const BATCH_CONCURRENCY = 3;
const BATCH_ATTEMPTS = 3;

export const IMAGE_MODE_SETTING = 'images_mode';
export const IMAGE_VERSION_SETTING = 'images_version';

/** `downloaded`: usa a cópia local. `remote`: usa o CDN direto. Ausente: o usuário ainda não escolheu. */
export type ImageMode = 'downloaded' | 'remote';

export interface ImageSyncState {
  mode: ImageMode | null;
  version: string | null;
}

/** Gerado por `scripts/build-image-batches.js` no repositório de imagens. */
export interface ImageBatch {
  name: string;
  sha256: string;
  size: number;
  files: string[];
}

export interface ImageManifest {
  totalFiles: number;
  batches: ImageBatch[];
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

function rootDirectory(): Directory {
  return new Directory(Paths.document, ROOT_DIRECTORY);
}

async function fetchManifest(version: string): Promise<ImageManifest> {
  const response = await fetch(
    `https://cdn.jsdelivr.net/gh/${REPO}@${version}/${MANIFEST_PATH}`,
  );
  if (!response.ok) {
    throw new Error(`Manifesto das imagens indisponível (${response.status})`);
  }
  return (await response.json()) as ImageManifest;
}

/** Manifesto do que está instalado no aparelho. Ausente quando não há cópia nova (inclui a instalação antiga, por arquivo). */
async function readInstalledManifest(): Promise<ImageManifest | null> {
  const file = new File(rootDirectory(), INSTALLED_MANIFEST_FILE);
  if (!file.exists) return null;
  try {
    return JSON.parse(await file.text()) as ImageManifest;
  } catch {
    return null;
  }
}

async function sha256Hex(file: File): Promise<string> {
  const hash = await digest(
    CryptoDigestAlgorithm.SHA256,
    await file.arrayBuffer(),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** Baixa um lote para a pasta de staging, confere o SHA-256 e descompacta. Tenta de novo se algo falhar. */
async function fetchBatch(
  batch: ImageBatch,
  version: string,
  staging: Directory,
): Promise<Directory> {
  const url = `https://cdn.jsdelivr.net/gh/${REPO}@${version}/batches/${batch.name}`;
  const zip = new File(staging, batch.name);
  const extracted = new Directory(staging, batch.name.replace(/\.zip$/, ''));
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= BATCH_ATTEMPTS; attempt += 1) {
    try {
      if (zip.exists) zip.delete();
      if (extracted.exists) extracted.delete();
      await File.downloadFileAsync(url, zip);
      if ((await sha256Hex(zip)) !== batch.sha256) {
        throw new Error(`Lote ${batch.name} com hash diferente do esperado`);
      }
      extracted.create({ intermediates: true, idempotent: true });
      await unzip(zip.uri, extracted.uri);
      zip.delete();
      const missing = batch.files.find(
        (name) => !new File(extracted, name).exists,
      );
      if (missing) throw new Error(`Arquivo ${missing} ausente no lote`);
      return extracted;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/**
 * Baixa só os lotes que mudaram desde a versão instalada, em uma pasta de staging. Depois que todos
 * estão verificados e descompactados, troca os arquivos na pasta atual e grava a versão. Se um lote falhar,
 * a cópia anterior continua intacta.
 */
export async function downloadCarImages(
  db: SQLiteDatabase,
  onProgress: (done: number, total: number) => void,
): Promise<string> {
  const version = await fetchLatestImagesVersion();
  const manifest = await fetchManifest(version);
  const { mode } = await getImageSyncState(db);
  const directory = currentDirectory();
  const installed =
    mode === 'downloaded' && directory.exists
      ? await readInstalledManifest()
      : null;

  const installedByName = new Map(
    (installed?.batches ?? []).map((batch) => [batch.name, batch]),
  );
  const changed = manifest.batches.filter(
    (batch) => installedByName.get(batch.name)?.sha256 !== batch.sha256,
  );
  const changedNames = new Set(changed.map((batch) => batch.name));
  const keptNames = new Set(manifest.batches.map((batch) => batch.name));

  const staging = new Directory(rootDirectory(), STAGING_DIRECTORY);
  if (staging.exists) staging.delete();
  staging.create({ intermediates: true, idempotent: true });

  const extracted = new Map<string, Directory>();
  const errors: unknown[] = [];
  let next = 0;
  let done = 0;
  onProgress(done, changed.length);
  const worker = async () => {
    while (errors.length === 0 && next < changed.length) {
      const batch = changed[next];
      next += 1;
      try {
        extracted.set(batch.name, await fetchBatch(batch, version, staging));
        done += 1;
        onProgress(done, changed.length);
      } catch (error) {
        errors.push(error);
      }
    }
  };

  try {
    await Promise.all(
      Array.from({ length: Math.min(BATCH_CONCURRENCY, changed.length) }, worker),
    );
    if (errors.length > 0) {
      throw new Error(
        `Não foi possível baixar as imagens. Verifique a conexão e tente de novo. (${String(errors[0])})`,
      );
    }

    if (!installed) {
      if (directory.exists) directory.delete();
    } else {
      for (const old of installed.batches) {
        if (!changedNames.has(old.name) && keptNames.has(old.name)) continue;
        for (const name of old.files) {
          const file = new File(directory, name);
          if (file.exists) file.delete();
        }
      }
    }
    directory.create({ intermediates: true, idempotent: true });

    for (const batch of changed) {
      const folder = extracted.get(batch.name);
      if (!folder) continue;
      for (const name of batch.files) {
        const target = new File(directory, name);
        if (target.exists) target.delete();
        await new File(folder, name).move(target);
      }
    }

    const installedFile = new File(rootDirectory(), INSTALLED_MANIFEST_FILE);
    await installedFile.write(JSON.stringify(manifest));
    await setSetting(db, IMAGE_VERSION_SETTING, version);
    await setSetting(db, IMAGE_MODE_SETTING, 'downloaded');
    removeLegacyDirectories();
    await loadLocalImageStore(db);
    return version;
  } finally {
    if (staging.exists) staging.delete();
  }
}
