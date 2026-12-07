import type { ImageSource } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import type { SQLiteDatabase } from 'expo-sqlite';

import { bundledCarImages } from '@/assets/car-images';

const UPLOADS_DIRECTORY = 'car-uploads';

export interface ImageStatus {
  bundled: number;
  uploaded: number;
}

export interface ImageCredit {
  credit: string;
  count: number;
}

/** Pasta com as imagens baixadas e os nomes presentes nela. Fica nula quando o usuário não baixou. */
export interface LocalImageStore {
  directory: Directory;
  names: Set<string>;
}

let localImageStore: LocalImageStore | null = null;

export function setLocalImageStore(store: LocalImageStore | null) {
  localImageStore = store;
}

/** Foto enviada pelo usuário tem prioridade; depois a cópia baixada; senão, a URL do CDN. */
export type CarImageSource = ImageSource;

export function carImageSource(car: {
  id: string;
  imageLocal: string | null;
}): CarImageSource | undefined {
  if (car.imageLocal) return { uri: car.imageLocal };
  const url = bundledCarImages[car.id];
  if (!url) return undefined;
  const name = url.slice(url.lastIndexOf('/') + 1);
  if (localImageStore?.names.has(name))
    return { uri: new File(localImageStore.directory, name).uri };
  return { uri: url };
}

export async function getImageStatus(db: SQLiteDatabase): Promise<ImageStatus> {
  const row = await db.getFirstAsync<{ uploaded: number }>(
    'SELECT COUNT(image_local) AS uploaded FROM cars',
  );
  return {
    bundled: Object.keys(bundledCarImages).length,
    uploaded: row?.uploaded ?? 0,
  };
}

export async function listImageCredits(
  db: SQLiteDatabase,
): Promise<ImageCredit[]> {
  return db.getAllAsync<ImageCredit>(
    'SELECT image_credit AS credit, COUNT(*) AS count FROM cars WHERE image_credit IS NOT NULL GROUP BY image_credit ORDER BY count DESC',
  );
}

function deleteUploadedFile(uri: string | null) {
  if (!uri?.includes(`/${UPLOADS_DIRECTORY}/`)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** Abre a galeria, copia a foto para o app e guarda o caminho em `image_local`. Retorna null se cancelar. */
export async function pickCarImage(
  db: SQLiteDatabase,
  carId: string,
): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [16, 10],
    quality: 0.9,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  const extension =
    /\.(png|jpe?g|webp)$/i
      .exec(asset.fileName ?? asset.uri)?.[1]
      .toLowerCase() ?? 'jpg';
  const directory = new Directory(Paths.document, UPLOADS_DIRECTORY);
  directory.create({ intermediates: true, idempotent: true });
  // Nome com data evita que o cache de imagem mostre a foto antiga ao trocar.
  const target = new File(directory, `${carId}-${Date.now()}.${extension}`);
  await new File(asset.uri).copy(target);

  const previous = await db.getFirstAsync<{ image_local: string | null }>(
    'SELECT image_local FROM cars WHERE id = ?',
    [carId],
  );
  await db.runAsync('UPDATE cars SET image_local = ? WHERE id = ?', [
    target.uri,
    carId,
  ]);
  deleteUploadedFile(previous?.image_local ?? null);
  return target.uri;
}

/** Remove a foto enviada pelo usuário; volta a mostrar a imagem que vem com o app. */
export async function removeCarImage(
  db: SQLiteDatabase,
  carId: string,
): Promise<void> {
  const previous = await db.getFirstAsync<{ image_local: string | null }>(
    'SELECT image_local FROM cars WHERE id = ?',
    [carId],
  );
  await db.runAsync('UPDATE cars SET image_local = NULL WHERE id = ?', [carId]);
  deleteUploadedFile(previous?.image_local ?? null);
}
