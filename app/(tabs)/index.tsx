import * as Haptics from 'expo-haptics';
import { Dices } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { CarCard } from '@/components/CarCard';
import { Chip } from '@/components/Chip';
import { GameSelector } from '@/components/GameSelector';
import { PoolSelector } from '@/components/PoolSelector';
import { useSelectedGame } from '@/context/GameContext';
import {
  type CarFilter,
  type CarFlag,
  type Pool,
  listMakes,
  pickRandomCar,
  recordRoll,
  setCarFlag,
  withFlag,
} from '@/database/carRepository';
import { useDatabase } from '@/database/DatabaseProvider';
import { type CarClass, type ForzaCar } from '@/database/types';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';

const CLASSES: CarClass[] = ['X', 'S2', 'S1', 'A', 'B', 'C', 'D'];

export default function RoletaScreen() {
  const db = useDatabase();
  const { gameId } = useSelectedGame();
  const colors = useThemeColors();
  const [pool, setPool] = useState<Pool>('all');
  const [carClasses, setCarClasses] = useState<CarClass[]>([]);
  const [make, setMake] = useState<string | null>(null);
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [result, setResult] = useState<ForzaCar | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { data: makes } = useDatabaseData<string[]>([], (database) => listMakes(database, gameId), [gameId]);

  const [lastGameId, setLastGameId] = useState(gameId);
  if (lastGameId !== gameId) {
    setLastGameId(gameId);
    setMake(null);
    setResult(null);
    setMessage(null);
  }

  const filter: CarFilter = {
    gameId,
    pool,
    carClasses,
    make: make ?? undefined,
    wishlistOnly,
  };

  const toggleClass = (carClass: CarClass) => {
    setCarClasses((current) =>
      current.includes(carClass) ? current.filter((item) => item !== carClass) : [...current, carClass],
    );
  };

  const sortear = async () => {
    const car = await pickRandomCar(db, filter);
    if (!car) {
      setResult(null);
      setMessage('Nenhum carro com esses filtros.');
      return;
    }
    await recordRoll(db, car.id);
    setMessage(null);
    setResult({ ...car, timesRolled: car.timesRolled + 1 });
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const toggleResultFlag = async (flag: CarFlag, value: boolean) => {
    if (!result) return;
    await setCarFlag(db, result.id, flag, value);
    setResult(withFlag(result, flag, value));
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <GameSelector />

      <Section title="Coleção">
        <PoolSelector value={pool} onChange={setPool} />
      </Section>

      <Section title="Classe">
        <View style={styles.wrap}>
          {CLASSES.map((carClass) => (
            <Chip
              key={carClass}
              label={carClass}
              selected={carClasses.includes(carClass)}
              onPress={() => toggleClass(carClass)}
            />
          ))}
        </View>
      </Section>

      <Section title="Marca">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="Todas" selected={make === null} onPress={() => setMake(null)} />
          {makes.map((item) => (
            <Chip key={item} label={item} selected={make === item} onPress={() => setMake(item)} />
          ))}
        </ScrollView>
      </Section>

      <View style={styles.switchRow}>
        <Text style={{ color: colors.text, fontSize: 15 }}>Só lista de desejos</Text>
        <Switch value={wishlistOnly} onValueChange={setWishlistOnly} />
      </View>

      <Pressable
        onPress={() => void sortear()}
        accessibilityRole="button"
        style={[styles.rollButton, { backgroundColor: colors.tint }]}>
        <Dices size={22} color={colors.onTint} />
        <Text style={{ color: colors.onTint, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>Sortear</Text>
      </Pressable>

      {message ? <Text style={[styles.message, { color: colors.muted }]}>{message}</Text> : null}
      {result ? (
        <CarCard
          car={result}
          onToggle={(flag, value) => void toggleResultFlag(flag, value)}
          onImageChange={(imageLocal) => setResult({ ...result, imageLocal })}
        />
      ) : null}
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.muted }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rollButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  message: {
    textAlign: 'center',
    marginTop: 16,
  },
});
