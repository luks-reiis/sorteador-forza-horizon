import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Dices } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { CarCard } from '@/components/CarCard';
import { Chip } from '@/components/Chip';
import { GameSelector } from '@/components/GameSelector';
import { PoolSelector } from '@/components/PoolSelector';
import { RewardBurst } from '@/components/RewardBurst';
import { useSelectedGame } from '@/context/GameContext';
import { neonGlow } from '@/constants/Themes';
import {
  type CarFilter,
  type CarFlag,
  type Pool,
  listCars,
  listMakes,
  pickRandomCar,
  recordRoll,
  setCarFlag,
  withFlag,
} from '@/database/carRepository';
import { useDatabase } from '@/database/DatabaseProvider';
import { type CarClass, type ForzaCar } from '@/database/types';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useThemeColors } from '@/hooks/useThemeColors';
import { carImageSource } from '@/services/carImages';

const CLASSES: CarClass[] = ['X', 'S2', 'S1', 'A', 'B', 'C', 'D'];
const FRAME_COUNT = 16;
const FIRST_FRAME_MS = 70;
const SLOWDOWN = 1.12;
const LANDING_MS = 600;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function SorteioScreen() {
  const db = useDatabase();
  const { gameId } = useSelectedGame();
  const colors = useThemeColors();
  const sfx = useSoundEffects();
  const [pool, setPool] = useState<Pool>('all');
  const [carClasses, setCarClasses] = useState<CarClass[]>([]);
  const [make, setMake] = useState<string | null>(null);
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [result, setResult] = useState<ForzaCar | null>(null);
  const [rewardCount, setRewardCount] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [preview, setPreview] = useState<ForzaCar | null>(null);
  const rollIdRef = useRef(0);
  const { data: makes } = useDatabaseData<string[]>([], (database) => listMakes(database, gameId), [gameId]);

  useEffect(() => () => {
    rollIdRef.current += 1;
  }, [gameId]);

  const [lastGameId, setLastGameId] = useState(gameId);
  if (lastGameId !== gameId) {
    setLastGameId(gameId);
    setMake(null);
    setResult(null);
    setMessage(null);
    setRolling(false);
    setPreview(null);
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
    const rollId = rollIdRef.current + 1;
    rollIdRef.current = rollId;

    const candidates = await listCars(db, filter);
    const winner = await pickRandomCar(db, filter);
    if (!winner || candidates.length === 0) {
      setResult(null);
      setMessage('Nenhum carro com esses filtros.');
      return;
    }

    setMessage(null);
    setResult(null);
    setRolling(true);
    sfx.playRoulette();

    let delay = FIRST_FRAME_MS;
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      if (rollIdRef.current !== rollId) return;
      setPreview(candidates[Math.floor(Math.random() * candidates.length)]);
      await sleep(delay);
      delay *= SLOWDOWN;
    }
    if (rollIdRef.current !== rollId) return;
    setPreview(winner);
    sfx.playWhoosh();
    await sleep(LANDING_MS);
    if (rollIdRef.current !== rollId) return;

    await recordRoll(db, winner.id);
    setPreview(null);
    setRolling(false);
    setResult({ ...winner, timesRolled: winner.timesRolled + 1 });
    setRewardCount((count) => count + 1);
    sfx.playReward();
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
        onPress={() => {
          sfx.playClick();
          void sortear();
        }}
        disabled={rolling}
        accessibilityRole="button"
        style={[styles.rollButton, { backgroundColor: colors.tint, opacity: rolling ? 0.6 : 1 }, neonGlow(colors.glow)]}>
        <Dices size={22} color={colors.onTint} />
        <Text style={{ color: colors.onTint, fontSize: 18, fontWeight: '700', marginLeft: 8 }}>Sortear</Text>
      </Pressable>

      {message ? <Text style={[styles.message, { color: colors.muted }]}>{message}</Text> : null}
      {rolling && preview ? <RollPreview car={preview} /> : null}
      {result ? (
        <View>
          <CarCard
            car={result}
            onToggle={(flag, value) => void toggleResultFlag(flag, value)}
            onImageChange={(imageLocal) => setResult({ ...result, imageLocal })}
          />
          <RewardBurst key={rewardCount} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function RollPreview({ car }: { car: ForzaCar }) {
  const colors = useThemeColors();

  return (
    <View style={[styles.preview, { backgroundColor: colors.surface, borderColor: colors.border }, neonGlow(colors.glow)]}>
      <Image source={carImageSource(car)} style={styles.previewImage} contentFit="contain" cachePolicy="memory-disk" />
      <Text style={[styles.previewName, { color: colors.text }]} numberOfLines={2}>
        {car.fullName}
      </Text>
    </View>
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
  preview: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    aspectRatio: 16 / 10,
  },
  previewName: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
});
