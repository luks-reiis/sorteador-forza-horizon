import type { SQLiteDatabase } from 'expo-sqlite';

export const SCHEMA_VERSION = 4;

/** Colunas de imagem que podem faltar em bases antigas (v1/v2 não têm as três). */
const IMAGE_COLUMNS: Record<string, string> = {
  image_credit: 'TEXT',
  image_page: 'TEXT',
  image_local: 'TEXT',
};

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
      image_credit TEXT,
      image_page TEXT,
      image_local TEXT,
      is_owned INTEGER NOT NULL DEFAULT 0,
      is_wishlist INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      times_rolled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_cars_game_class ON cars (game_id, car_class);
    CREATE INDEX IF NOT EXISTS idx_cars_game_owned ON cars (game_id, is_owned);
  `);
}

/** Preferências do app (ex.: tema). Fica fora da versão do schema porque é idempotente e não mexe nos carros. */
export async function ensureSettingsTable(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
}

/** Atualiza uma base antiga sem perder o progresso. Só adiciona colunas ausentes, então é seguro rodar de qualquer versão. */
export async function upgradeSchema(db: SQLiteDatabase): Promise<void> {
  const existing = new Set(
    (await db.getAllAsync<{ name: string }>('PRAGMA table_info(cars)')).map((row) => row.name),
  );
  for (const [name, type] of Object.entries(IMAGE_COLUMNS)) {
    if (!existing.has(name)) await db.execAsync(`ALTER TABLE cars ADD COLUMN ${name} ${type}`);
  }
}
