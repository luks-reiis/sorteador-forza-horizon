import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CarDetailModal } from '@/components/CarDetailModal';
import { CarMosaic } from '@/components/CarMosaic';
import { Chip } from '@/components/Chip';
import { GameSelector } from '@/components/GameSelector';
import { PoolSelector } from '@/components/PoolSelector';
import { useSelectedGame } from '@/context/GameContext';
import { type CarFlag, type Pool, listCars, setCarFlag } from '@/database/carRepository';
import { useDatabase } from '@/database/DatabaseProvider';
import type { ForzaCar } from '@/database/types';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';

export default function GaragemScreen() {
  const db = useDatabase();
  const { gameId } = useSelectedGame();
  const colors = useThemeColors();
  const [pool, setPool] = useState<Pool>('all');
  const [search, setSearch] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: cars, refresh } = useDatabaseData<ForzaCar[]>(
    [],
    (database) => listCars(database, { gameId, pool, search, favoriteOnly }),
    [gameId, pool, search, favoriteOnly],
  );
  const selected = cars.find((car) => car.id === selectedId) ?? null;

  const toggle = async (car: ForzaCar, flag: CarFlag, value: boolean) => {
    await setCarFlag(db, car.id, flag, value);
    await refresh();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <GameSelector />
      <PoolSelector value={pool} onChange={setPool} />
      <View style={styles.filterRow}>
        <Chip label="★ Favoritos" selected={favoriteOnly} onPress={() => setFavoriteOnly(!favoriteOnly)} />
      </View>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar carro"
        placeholderTextColor={colors.muted}
        style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
      />
      <CarMosaic
        cars={cars}
        onSelect={(car) => setSelectedId(car.id)}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>Nenhum carro encontrado.</Text>}
      />
      <CarDetailModal
        car={selected}
        onClose={() => setSelectedId(null)}
        onToggle={(flag, value) => selected && void toggle(selected, flag, value)}
        onImageChange={() => void refresh()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 16,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
  },
});
