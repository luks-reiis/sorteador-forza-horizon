import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

const CONCURRENCY = 4;

export interface ImageStatus {
  withImage: number;
  offline: number;
}

export interface ImageDownloadProgress {
  done: number;
  total: number;
  failed: number;
}

export async function getImageStatus(db: SQLiteDatabase): Promise<ImageStatus> {
  const row = await db.getFirstAsync<{ with_image: number; offline: number }>(
    'SELECT COUNT(image_url) AS with_image, COUNT(image_local) AS offline FROM cars',
  );
  return { withImage: row?.with_image ?? 0, offline: row?.offline ?? 0 };
}

export interface ImageCredit {
  credit: string;
  count: number;
}

export async function listImageCredits(db: SQLiteDatabase): Promise<ImageCredit[]> {
  return db.getAllAsync<ImageCredit>(
    'SELECT image_credit AS credit, COUNT(*) AS count FROM cars WHERE image_credit IS NOT NULL GROUP BY image_credit ORDER BY count DESC',
  );
}

function extensionOf(url: string): string {
  return /\.(png|jpe?g|webp)(?=\/|\?|$)/i.exec(url)?.[1].toLowerCase() ?? 'png';
}

/**
 * Baixa as imagens que ainda não estão no aparelho. Cada download grava `image_local`
 * na hora, então uma interrupção não perde o que já foi baixado.
 */
export async function downloadCarImages(
  db: SQLiteDatabase,
  onProgress: (progress: ImageDownloadProgress) => void,
): Promise<number> {
  if (Platform.OS === 'web') {
    throw new Error('O download de imagens offline só funciona no app instalado.');
  }

  const pending = await db.getAllAsync<{ id: string; image_url: string }>(
    'SELECT id, image_url FROM cars WHERE image_url IS NOT NULL AND image_local IS NULL',
  );
  const directory = new Directory(Paths.document, 'car-images');
  directory.create({ intermediates: true, idempotent: true });

  let next = 0;
  let done = 0;
  let failed = 0;
  const worker = async () => {
    while (next < pending.length) {
      const car = pending[next];
      next += 1;
      try {
        const file = new File(directory, `${car.id}.${extensionOf(car.image_url)}`);
        await File.downloadFileAsync(car.image_url, file);
        await db.runAsync('UPDATE cars SET image_local = ? WHERE id = ?', [file.uri, car.id]);
      } catch {
        failed += 1;
      }
      done += 1;
      onProgress({ done, total: pending.length, failed });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return failed;
}
