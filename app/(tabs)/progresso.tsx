import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { type GameProgress, getGameProgress } from '@/database/carRepository';
import { GAMES, type GameId } from '@/database/types';
import { formatPrice } from '@/lib/format';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';

export default function ProgressoScreen() {
  const colors = useThemeColors();
  const { data } = useDatabaseData<Record<GameId, GameProgress> | null>(
    null,
    async (database) => {
      const entries = await Promise.all(
        GAMES.map(async (game) => [game.id, await getGameProgress(database, game.id)] as const),
      );
      return Object.fromEntries(entries) as Record<GameId, GameProgress>;
    },
    [],
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      {GAMES.map((game) => {
        const progress = data?.[game.id];
        const percent = progress && progress.total > 0 ? Math.round((progress.owned / progress.total) * 100) : 0;
        return (
          <View key={game.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>{game.label}</Text>
            <Text style={{ color: colors.muted, fontSize: 14 }}>
              {progress?.owned ?? 0} de {progress?.total ?? 0} carros ({percent}%)
            </Text>
            <View style={[styles.bar, { backgroundColor: colors.border }]}>
              <View style={[styles.barFill, { width: `${percent}%`, backgroundColor: colors.tint }]} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Lista de compras: {progress?.wishlistCount ?? 0} carro(s) · {formatPrice(progress?.wishlistCost ?? 0)} créditos
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  bar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: 4,
  },
  barFill: {
    height: '100%',
  },
});
