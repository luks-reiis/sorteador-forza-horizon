import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Dices } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  CarRoulette,
  buildRouletteStrip,
  type RouletteStrip,
} from '@/components/CarRoulette';
import { Chip } from '@/components/Chip';
import { GameSelector } from '@/components/GameSelector';
import { MakeSelector } from '@/components/MakeSelector';
import { PoolSelector } from '@/components/PoolSelector';
import { WinnerReveal } from '@/components/WinnerReveal';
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
import { useFeedbackSettings } from '@/providers/FeedbackSettingsProvider';
const CLASSES: CarClass[] = ['X', 'S2', 'S1', 'A', 'B', 'C', 'D'];

interface Spin extends RouletteStrip {
  id: number;
  winner: ForzaCar;
}

export default function SorteioScreen() {
  const db = useDatabase();
  const { gameId } = useSelectedGame();
  const colors = useThemeColors();
  const sfx = useSoundEffects();
  const { hapticsOn } = useFeedbackSettings();
  const [pool, setPool] = useState<Pool>('all');
  const [carClasses, setCarClasses] = useState<CarClass[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [result, setResult] = useState<ForzaCar | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [spin, setSpin] = useState<Spin | null>(null);
  const rollIdRef = useRef(0);
  const { data: allMakes } = useDatabaseData<string[]>(
    [],
    (database) => listMakes(database, gameId),
    [gameId],
  );

  useEffect(
    () => () => {
      rollIdRef.current += 1;
    },
    [gameId],
  );

  const [lastGameId, setLastGameId] = useState(gameId);
  if (lastGameId !== gameId) {
    setLastGameId(gameId);
    setMakes([]);
    setResult(null);
    setMessage(null);
    setRolling(false);
    setSpin(null);
  }

  const filter: CarFilter = {
    gameId,
    pool,
    carClasses,
    makes: makes.length ? makes : undefined,
    wishlistOnly,
  };

  const toggleClass = (carClass: CarClass) => {
    setCarClasses((current) =>
      current.includes(carClass)
        ? current.filter((item) => item !== carClass)
        : [...current, carClass],
    );
  };

  const sortear = async () => {
    const rollId = rollIdRef.current + 1;
    rollIdRef.current = rollId;

    const candidates = await listCars(db, filter);
    const winner = await pickRandomCar(db, filter);
    if (!winner || candidates.length === 0) {
      setSpin(null);
      setResult(null);
      setMessage('Nenhum carro com esses filtros.');
      return;
    }

    setMessage(null);
    setResult(null);
    setRolling(true);
    setSpin({ id: rollId, winner, ...buildRouletteStrip(candidates, winner) });
    sfx.playRoulette();
  };

  const finishRoll = async (rollId: number, winner: ForzaCar) => {
    if (rollIdRef.current !== rollId) return;
    await recordRoll(db, winner.id);
    if (rollIdRef.current !== rollId) return;

    setRolling(false);
    setResult({ ...winner, timesRolled: winner.timesRolled + 1 });
    sfx.playReward();
    if (hapticsOn && Platform.OS !== 'web')
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const toggleResultFlag = async (flag: CarFlag, value: boolean) => {
    if (!result) return;
    await setCarFlag(db, result.id, flag, value);
    setResult(withFlag(result, flag, value));
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <View>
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
          <MakeSelector makes={allMakes} selected={makes} onChange={setMakes} />
        </Section>

        <View style={styles.switchRow}>
          <Text style={{ color: colors.text, fontSize: 15 }}>
            Só lista de desejos
          </Text>
          <Switch
            value={wishlistOnly}
            onValueChange={setWishlistOnly}
            trackColor={colors.switchOn ? { false: colors.border, true: colors.switchOn } : undefined}
          />
        </View>

        <Pressable
          onPress={() => {
            sfx.playClick();
            void sortear();
          }}
          disabled={rolling}
          accessibilityRole="button"
          style={[
            styles.rollButton,
            colors.gradient ? styles.rollGradient : { backgroundColor: colors.tint },
            { opacity: rolling ? 0.6 : 1 },
            neonGlow(colors.glow),
          ]}
        >
          {colors.gradient ? (
            <LinearGradient
              colors={colors.gradient}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <Dices size={22} color={colors.onTint} />
          <Text
            style={{
              color: colors.onTint,
              fontSize: 18,
              fontWeight: '700',
              marginLeft: 8,
            }}
          >
            Sortear
          </Text>
        </Pressable>

        {message ? (
          <Text style={[styles.message, { color: colors.muted }]}>
            {message}
          </Text>
        ) : null}
      </View>

      {rolling && spin ? (
        <CarRoulette
          key={spin.id}
          cars={spin.cars}
          winnerIndex={spin.winnerIndex}
          onFinish={() => void finishRoll(spin.id, spin.winner)}
        />
      ) : result ? (
        <WinnerReveal
          key={spin?.id}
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
      <Text style={[styles.sectionTitle, { color: colors.muted }]}>
        {title}
      </Text>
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
  rollGradient: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  message: {
    textAlign: 'center',
    marginTop: 16,
  },
});
