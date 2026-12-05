import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import type { GameId } from '@/database/types';

interface GameContextValue {
  /** `null` significa todos os jogos. */
  gameId: GameId | null;
  setGameId: (gameId: GameId | null) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameId, setGameId] = useState<GameId | null>('fh6');
  const value = useMemo(() => ({ gameId, setGameId }), [gameId]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useSelectedGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error('useSelectedGame deve ser usado dentro de GameProvider');
  return value;
}
