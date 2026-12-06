import type { SQLiteDatabase } from 'expo-sqlite';

import type { CarClass, ForzaCar, GameId } from './types';

export type Pool = 'all' | 'owned' | 'missing';

export interface CarFilter {
  /** `null` considera todos os jogos. */
  gameId: GameId | null;
  pool?: Pool;
  wishlistOnly?: boolean;
  favoriteOnly?: boolean;
  carClasses?: CarClass[];
  /** Vazio ou ausente considera todas as marcas. */
  makes?: string[];
  rarity?: string;
  maxPrice?: number;
  search?: string;
}

export type CarFlag = 'owned' | 'wishlist' | 'favorite';

const FLAG_COLUMNS: Record<CarFlag, string> = {
  owned: 'is_owned',
  wishlist: 'is_wishlist',
  favorite: 'is_favorite',
};

const CAR_COLUMNS = `
  id, game_id, year, make, model, full_name, pi, car_class, rarity, price,
  acquisition, image_url, image_credit, image_page, image_local, is_owned, is_wishlist, is_favorite, times_rolled
`;

interface CarRow {
  id: string;
  game_id: GameId;
  year: number;
  make: string;
  model: string;
  full_name: string;
  pi: number;
  car_class: CarClass;
  rarity: string | null;
  price: number | null;
  acquisition: string | null;
  image_url: string | null;
  image_credit: string | null;
  image_page: string | null;
  image_local: string | null;
  is_owned: number;
  is_wishlist: number;
  is_favorite: number;
  times_rolled: number;
}

export interface GameProgress {
  total: number;
  owned: number;
  wishlistCount: number;
  wishlistCost: number;
  wishlistWithoutPrice: number;
}

function toCar(row: CarRow): ForzaCar {
  return {
    id: row.id,
    gameId: row.game_id,
    year: row.year,
    make: row.make,
    model: row.model,
    fullName: row.full_name,
    pi: row.pi,
    carClass: row.car_class,
    rarity: row.rarity,
    price: row.price,
    acquisition: row.acquisition,
    imageUrl: row.image_url,
    imageCredit: row.image_credit,
    imagePage: row.image_page,
    imageLocal: row.image_local,
    isOwned: row.is_owned === 1,
    isWishlist: row.is_wishlist === 1,
    isFavorite: row.is_favorite === 1,
    timesRolled: row.times_rolled,
  };
}

function buildWhere(filter: CarFilter): { where: string; params: (string | number)[] } {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filter.gameId) {
    clauses.push('game_id = ?');
    params.push(filter.gameId);
  }

  if (filter.pool === 'owned') clauses.push('is_owned = 1');
  if (filter.pool === 'missing') clauses.push('is_owned = 0');
  if (filter.wishlistOnly) clauses.push('is_wishlist = 1');
  if (filter.favoriteOnly) clauses.push('is_favorite = 1');
  if (filter.carClasses?.length) {
    clauses.push(`car_class IN (${filter.carClasses.map(() => '?').join(', ')})`);
    params.push(...filter.carClasses);
  }
  if (filter.makes?.length) {
    clauses.push(`make IN (${filter.makes.map(() => '?').join(', ')})`);
    params.push(...filter.makes);
  }
  if (filter.rarity) {
    clauses.push('rarity = ?');
    params.push(filter.rarity);
  }
  if (filter.maxPrice !== undefined) {
    clauses.push('price IS NOT NULL AND price <= ?');
    params.push(filter.maxPrice);
  }
  if (filter.search?.trim()) {
    clauses.push('full_name LIKE ?');
    params.push(`%${filter.search.trim()}%`);
  }

  return { where: clauses.join(' AND ') || '1 = 1', params };
}

export async function listCars(db: SQLiteDatabase, filter: CarFilter): Promise<ForzaCar[]> {
  const { where, params } = buildWhere(filter);
  const rows = await db.getAllAsync<CarRow>(
    `SELECT ${CAR_COLUMNS} FROM cars WHERE ${where} ORDER BY make, model`,
    params,
  );
  return rows.map(toCar);
}

export async function pickRandomCar(db: SQLiteDatabase, filter: CarFilter): Promise<ForzaCar | null> {
  const { where, params } = buildWhere(filter);
  const row = await db.getFirstAsync<CarRow>(
    `SELECT ${CAR_COLUMNS} FROM cars WHERE ${where} ORDER BY RANDOM() LIMIT 1`,
    params,
  );
  return row ? toCar(row) : null;
}

export async function listMakes(db: SQLiteDatabase, gameId: GameId | null): Promise<string[]> {
  const rows = await db.getAllAsync<{ make: string }>(
    'SELECT DISTINCT make FROM cars WHERE (? IS NULL OR game_id = ?) ORDER BY make',
    [gameId, gameId],
  );
  return rows.map((row) => row.make);
}

/** Reflete uma alteração de flag no objeto em memória, sem nova consulta ao banco. */
export function withFlag(car: ForzaCar, flag: CarFlag, value: boolean): ForzaCar {
  if (flag === 'owned') return { ...car, isOwned: value };
  if (flag === 'wishlist') return { ...car, isWishlist: value };
  return { ...car, isFavorite: value };
}

export async function setCarFlag(
  db: SQLiteDatabase,
  carId: string,
  flag: CarFlag,
  value: boolean,
): Promise<void> {
  await db.runAsync(`UPDATE cars SET ${FLAG_COLUMNS[flag]} = ? WHERE id = ?`, [value ? 1 : 0, carId]);
}

export async function recordRoll(db: SQLiteDatabase, carId: string): Promise<void> {
  await db.runAsync('UPDATE cars SET times_rolled = times_rolled + 1 WHERE id = ?', [carId]);
}

/** Progresso de coleção e custo da lista de compras (só carros marcados e ainda não possuídos). */
export async function getGameProgress(db: SQLiteDatabase, gameId: GameId | null): Promise<GameProgress> {
  const row = await db.getFirstAsync<{
    total: number;
    owned: number;
    wishlist_count: number;
    wishlist_cost: number;
    wishlist_without_price: number;
  }>(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(is_owned), 0) AS owned,
       COALESCE(SUM(CASE WHEN is_wishlist = 1 AND is_owned = 0 THEN 1 ELSE 0 END), 0) AS wishlist_count,
       COALESCE(SUM(CASE WHEN is_wishlist = 1 AND is_owned = 0 THEN price END), 0) AS wishlist_cost,
       COALESCE(SUM(CASE WHEN is_wishlist = 1 AND is_owned = 0 AND price IS NULL THEN 1 ELSE 0 END), 0)
         AS wishlist_without_price
     FROM cars WHERE (? IS NULL OR game_id = ?)`,
    [gameId, gameId],
  );

  return {
    total: row?.total ?? 0,
    owned: row?.owned ?? 0,
    wishlistCount: row?.wishlist_count ?? 0,
    wishlistCost: row?.wishlist_cost ?? 0,
    wishlistWithoutPrice: row?.wishlist_without_price ?? 0,
  };
}
