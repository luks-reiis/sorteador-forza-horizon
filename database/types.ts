export type GameId = 'fh1' | 'fh2' | 'fh3' | 'fh4' | 'fh5' | 'fh6';

export type CarClass = 'D' | 'C' | 'B' | 'A' | 'S1' | 'S2' | 'X';

export const GAMES: { id: GameId; label: string }[] = [
  { id: 'fh1', label: 'Forza Horizon' },
  { id: 'fh2', label: 'Forza Horizon 2' },
  { id: 'fh3', label: 'Forza Horizon 3' },
  { id: 'fh4', label: 'Forza Horizon 4' },
  { id: 'fh5', label: 'Forza Horizon 5' },
  { id: 'fh6', label: 'Forza Horizon 6' },
];

export function gameLabel(id: GameId): string {
  return GAMES.find((game) => game.id === id)?.label ?? id.toUpperCase();
}

export interface ForzaCar {
  id: string;
  gameId: GameId;
  year: number;
  make: string;
  model: string;
  fullName: string;
  pi: number;
  carClass: CarClass;
  rarity: string | null;
  price: number | null;
  acquisition: string | null;
  imageUrl: string | null;
  imageCredit: string | null;
  imagePage: string | null;
  /** Caminho do arquivo baixado para uso offline; null enquanto não foi baixado. */
  imageLocal: string | null;
  isOwned: boolean;
  isWishlist: boolean;
  isFavorite: boolean;
  timesRolled: number;
}

/** Formato dos arquivos gerados por scripts/fetch-games-data.js em assets/data. */
export type SnapshotCar = Omit<
  ForzaCar,
  'imageLocal' | 'isOwned' | 'isWishlist' | 'isFavorite' | 'timesRolled'
>;

export interface GameSnapshot {
  gameId: GameId;
  carCount: number;
  cars: SnapshotCar[];
}
