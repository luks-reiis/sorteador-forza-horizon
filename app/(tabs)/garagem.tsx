import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import { CarCard } from '@/components/CarCard';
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
  const { data: cars, refresh } = useDatabaseData<ForzaCar[]>(
    [],
    (database) => listCars(database, { gameId, pool, search }),
    [gameId, pool, search],
  );

  const toggle = async (car: ForzaCar, flag: CarFlag, value: boolean) => {
    await setCarFlag(db, car.id, flag, value);
    await refresh();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <GameSelector />
      <PoolSelector value={pool} onChange={setPool} />
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar carro"
        placeholderTextColor={colors.muted}
        style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
      />
      <FlatList
        data={cars}
        keyExtractor={(car) => car.id}
        renderItem={({ item }) => <CarCard car={item} onToggle={(flag, value) => void toggle(item, flag, value)} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>Nenhum carro encontrado.</Text>}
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
  list: {
    paddingBottom: 32,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
  },
});
