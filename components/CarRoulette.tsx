import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  type SharedValue,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useFeedbackSettings } from '@/providers/FeedbackSettingsProvider';

import { CarImage } from '@/components/CarCard';
import { neonGlow } from '@/constants/Themes';
import { useThemeColors } from '@/hooks/useThemeColors';
import { type ForzaCar } from '@/database/types';
import { carImageSource } from '@/services/carImages';

const STRIP_LENGTH = 45;
const WINNER_INDEX = 42;
const CARD_WIDTH = 150;
const CARD_GAP = 8;
const STRIP_STEP = CARD_WIDTH + CARD_GAP;
const STRIP_PADDING_Y = 12;
const SPIN_MS = 4500;
// Na fase mais rápida a borda cruza o ponteiro dezenas de vezes por segundo; limitar evita travar o haptic nativo.
const TICK_MIN_MS = 35;

export interface RouletteStrip {
  cars: ForzaCar[];
  winnerIndex: number;
}

/** Monta a faixa com o vencedor no índice fixo, cercado de carros aleatórios da lista filtrada. */
export function buildRouletteStrip(
  candidates: ForzaCar[],
  winner: ForzaCar,
): RouletteStrip {
  const cars = Array.from({ length: STRIP_LENGTH }, (_, index) =>
    index === WINNER_INDEX
      ? winner
      : candidates[Math.floor(Math.random() * candidates.length)],
  );
  return { cars, winnerIndex: WINNER_INDEX };
}

interface CarRouletteProps {
  cars: ForzaCar[];
  winnerIndex: number;
  onFinish: () => void;
}

/** Roleta horizontal: a faixa desliza até o vencedor parar sob o ponteiro central. Remonte com `key` para cada sorteio. */
export function CarRoulette({ cars, winnerIndex, onFinish }: CarRouletteProps) {
  const colors = useThemeColors();
  const { hapticsOn } = useFeedbackSettings();
  const translateX = useSharedValue(0);
  const containerWidth = useSharedValue(0);
  const spinning = useSharedValue(false);
  const startedRef = useRef(false);
  const lastTickRef = useRef(0);
  const [settled, setSettled] = useState(false);

  const handleEnd = useCallback(() => {
    setSettled(true);
    onFinish();
  }, [onFinish]);

  const tick = useCallback(() => {
    if (!hapticsOn || Platform.OS === 'web') return;
    const now = Date.now();
    if (now - lastTickRef.current < TICK_MIN_MS) return;
    lastTickRef.current = now;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [hapticsOn]);

  // Cada troca de índice significa que uma borda de card passou pelo ponteiro.
  useAnimatedReaction(
    () =>
      spinning.value
        ? Math.floor((containerWidth.value / 2 - translateX.value) / STRIP_STEP)
        : null,
    (current, previous) => {
      if (
        current !== null &&
        previous !== null &&
        previous !== undefined &&
        current !== previous
      ) {
        runOnJS(tick)();
      }
    },
  );

  const startSpin = (width: number) => {
    startedRef.current = true;
    // Parar com o centro do vencedor sob o ponteiro, com um deslocamento leve para dar suspense.
    const centeredX = width / 2 - (winnerIndex * STRIP_STEP + CARD_WIDTH / 2);
    const jitter = (Math.random() - 0.5) * CARD_WIDTH * 0.6;
    spinning.value = true;
    translateX.value = withTiming(
      centeredX + jitter,
      { duration: SPIN_MS, easing: Easing.bezier(0.12, 0.85, 0.22, 1) },
      (finished) => {
        spinning.value = false;
        if (finished) runOnJS(handleEnd)();
      },
    );
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    containerWidth.value = width;
    if (!startedRef.current && width > 0) startSpin(width);
  };

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.container,
        { backgroundColor: colors.stage, borderColor: colors.border },
      ]}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        {cars.map((car, index) => (
          <RouletteCard
            key={`${index}-${car.id}`}
            car={car}
            index={index}
            translateX={translateX}
            containerWidth={containerWidth}
            highlighted={settled && index === winnerIndex}
          />
        ))}
      </Animated.View>
      <View style={[styles.pointerLine, { backgroundColor: colors.tint }]} />
      <View style={[styles.pointerTop, { borderTopColor: colors.tint }]} />
      <View
        style={[styles.pointerBottom, { borderBottomColor: colors.tint }]}
      />
    </View>
  );
}

interface RouletteCardProps {
  car: ForzaCar;
  index: number;
  translateX: SharedValue<number>;
  containerWidth: SharedValue<number>;
  highlighted: boolean;
}

function RouletteCard({
  car,
  index,
  translateX,
  containerWidth,
  highlighted,
}: RouletteCardProps) {
  const colors = useThemeColors();

  const animatedStyle = useAnimatedStyle(() => {
    const center = translateX.value + index * STRIP_STEP + CARD_WIDTH / 2;
    const distance = Math.abs(center - containerWidth.value / 2) / STRIP_STEP;
    return {
      opacity: interpolate(
        distance,
        [0, 1, 2.5],
        [1, 0.75, 0.35],
        Extrapolation.CLAMP,
      ),
      transform: [
        {
          scale: interpolate(
            distance,
            [0, 1, 2.5],
            [1.04, 0.95, 0.85],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: highlighted ? colors.tint : colors.border,
        },
        highlighted ? neonGlow(colors.glow) : null,
        animatedStyle,
      ]}
    >
      <CarImage source={carImageSource(car)} />
      <Text style={[styles.cardName, { color: colors.text }]} numberOfLines={2}>
        {car.fullName}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 176,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  track: {
    position: 'absolute',
    top: STRIP_PADDING_Y,
    left: 0,
    flexDirection: 'row',
    gap: CARD_GAP,
  },
  card: {
    width: CARD_WIDTH,
    padding: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  cardName: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    minHeight: 30,
  },
  pointerLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 2,
    marginLeft: -1,
  },
  pointerTop: {
    position: 'absolute',
    top: 0,
    left: '50%',
    marginLeft: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pointerBottom: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    marginLeft: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
