import { ScrollView } from 'react-native';

import { Chip } from '@/components/Chip';
import { GAMES } from '@/database/types';
import { useSelectedGame } from '@/context/GameContext';

export function GameSelector() {
  const { gameId, setGameId } = useSelectedGame();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}>
      {GAMES.map((game) => (
        <Chip
          key={game.id}
          label={game.id.toUpperCase()}
          selected={gameId === game.id}
          onPress={() => setGameId(game.id)}
        />
      ))}
    </ScrollView>
  );
}
