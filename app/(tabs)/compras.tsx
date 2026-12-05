import { FlatList, StyleSheet, Text, View } from 'react-native';

import { CarCard } from '@/components/CarCard';
import { GameSelector } from '@/components/GameSelector';
import { useSelectedGame } from '@/context/GameContext';
import { type CarFlag, type GameProgress, getGameProgress, listCars, setCarFlag } from '@/database/carRepository';
import { useDatabase } from '@/database/DatabaseProvider';
import type { ForzaCar } from '@/database/types';
import { formatPrice } from '@/lib/format';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';

const EMPTY_PROGRESS: GameProgress = {
  total: 0,
  owned: 0,
  wishlistCount: 0,
  wishlistCost: 0,
  wishlistWithoutPrice: 0,
};

interface ShoppingData {
  cars: ForzaCar[];
  progress: GameProgress;
}

export default function ComprasScreen() {
  const db = useDatabase();
  const { gameId } = useSelectedGame();
  const colors = useThemeColors();
  const { data, refresh } = useDatabaseData<ShoppingData>(
    { cars: [], progress: EMPTY_PROGRESS },
    async (database) => ({
      cars: await listCars(database, { gameId, pool: 'missing', wishlistOnly: true }),
      progress: await getGameProgress(database, gameId),
    }),
    [gameId],
  );

  const toggle = async (car: ForzaCar, flag: CarFlag, value: boolean) => {
    await setCarFlag(db, car.id, flag, value);
    await refresh();
  };

  const { progress } = data;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <GameSelector />
      <FlatList
        data={data.cars}
        keyExtractor={(car) => car.id}
        renderItem={({ item }) => <CarCard car={item} onToggle={(flag, value) => void toggle(item, flag, value)} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>
              {progress.wishlistCount} carro(s) na lista
            </Text>
            <Text style={{ color: colors.tint, fontSize: 22, fontWeight: '700' }}>
              {formatPrice(progress.wishlistCost)} créditos
            </Text>
            {progress.wishlistWithoutPrice > 0 ? (
              <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>
                {progress.wishlistWithoutPrice} carro(s) sem preço cadastrado não entram no total.
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>Sua lista de compras está vazia.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: 32,
  },
  summary: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
  },
});
