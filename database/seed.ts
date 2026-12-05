import type { SQLiteDatabase } from 'expo-sqlite';

import fh1 from '../assets/data/fh1.json';
import fh2 from '../assets/data/fh2.json';
import fh3 from '../assets/data/fh3.json';
import fh4 from '../assets/data/fh4.json';
import fh5 from '../assets/data/fh5.json';
import fh6 from '../assets/data/fh6.json';
import type { GameSnapshot } from './types';

const SNAPSHOTS = [fh1, fh2, fh3, fh4, fh5, fh6] as GameSnapshot[];

const INSERT_CAR_SQL = `
  INSERT INTO cars
    (id, game_id, year, make, model, full_name, pi, car_class, rarity, price, acquisition,
     image_url, image_credit, image_page)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    image_url = excluded.image_url,
    image_credit = excluded.image_credit,
    image_local = CASE WHEN cars.image_url IS excluded.image_url THEN cars.image_local ELSE NULL END,
    image_page = excluded.image_page
`;

const PROGRESS_STEP = 50;

/**
 * Insere os carros dos snapshots. Carros já existentes têm só a imagem atualizada,
 * preservando o progresso do usuário (garagem, lista de compras, favoritos).
 */
export async function seedSnapshots(
  db: SQLiteDatabase,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const total = SNAPSHOTS.reduce((sum, snapshot) => sum + snapshot.cars.length, 0);
  const statement = await db.prepareAsync(INSERT_CAR_SQL);
  let done = 0;
  try {
    for (const snapshot of SNAPSHOTS) {
      for (const car of snapshot.cars) {
        await statement.executeAsync([
          car.id,
          car.gameId,
          car.year,
          car.make,
          car.model,
          car.fullName,
          car.pi,
          car.carClass,
          car.rarity,
          car.price,
          car.acquisition,
          car.imageUrl,
          car.imageCredit,
          car.imagePage,
        ]);
        done += 1;
        if (done % PROGRESS_STEP === 0) onProgress?.(done, total);
      }
    }
    onProgress?.(total, total);
  } finally {
    await statement.finalizeAsync();
  }
}
