import type { SQLiteDatabase } from 'expo-sqlite';

export const SCHEMA_VERSION = 2;

export async function createSchema(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cars (
      id TEXT PRIMARY KEY NOT NULL,
      game_id TEXT NOT NULL,
      year INTEGER NOT NULL,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      full_name TEXT NOT NULL,
      pi INTEGER NOT NULL,
      car_class TEXT NOT NULL,
      rarity TEXT,
      price INTEGER,
      acquisition TEXT,
      image_url TEXT,
      is_owned INTEGER NOT NULL DEFAULT 0,
      is_wishlist INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      times_rolled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_cars_game_class ON cars (game_id, car_class);
    CREATE INDEX IF NOT EXISTS idx_cars_game_owned ON cars (game_id, is_owned);
  `);
}
