import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { CarCard } from '@/components/CarCard';
import { type CarFlag } from '@/database/carRepository';
import { type CarClass, type ForzaCar } from '@/database/types';
import { useThemeColors } from '@/hooks/useThemeColors';

const SPARK_COUNT = 18;
const RAY_ANGLES = [0, 30, 60, 90, 120, 150];

interface WinnerRevealProps {
  car: ForzaCar;
  onToggle: (flag: CarFlag, value: boolean) => void;
  onImageChange: (imageLocal: string | null) => void;
}

function accentForClass(carClass: CarClass): string {
  if (carClass === 'X' || carClass === 'S2') return '#FFB800';
  if (carClass === 'S1') return '#FF2A85';
  if (carClass === 'A') return '#00E5FF';
  return '#FFFFFF';
}

interface SparkConfig {
  left: number;
  size: number;
  delay: number;
  duration: number;
  color: string;
}

function makeSparks(): SparkConfig[] {
  return Array.from({ length: SPARK_COUNT }, (_, index) => ({
    left: 5 + Math.random() * 90,
    size: 2 + Math.random() * 3,
    delay: 400 + Math.random() * 900,
    duration: 1800 + Math.random() * 800,
    color: index % 2 === 0 ? '#FFFFFF' : '#FFD76A',
  }));
}

/** Revela o carro sorteado com flash, holofote, reflexo, selo de classe e faíscas. Monte com key por sorteio. */
export function WinnerReveal({
  car,
  onToggle,
  onImageChange,
}: WinnerRevealProps) {
  const accent = accentForClass(car.carClass);
  const colors = useThemeColors();
  const badgeColor = colors.classColors?.[car.carClass] ?? accent;
  const [sparks] = useState(makeSparks);
  const [clip, setClip] = useState({ width: 0, height: 0 });
  const flash = useSharedValue(0);
  const shake = useSharedValue(0);
  const pop = useSharedValue(1);
  const halo = useSharedValue(0);
  const rays = useSharedValue(0);
  const sheen = useSharedValue(0);
  const stamp = useSharedValue(0);

  useEffect(() => {
    flash.value = withSequence(
      withTiming(0.65, { duration: 0 }),
      withTiming(0, { duration: 180 }),
    );
    shake.value = withSequence(
      withTiming(4, { duration: 40 }),
      withTiming(-4, { duration: 40 }),
      withTiming(3, { duration: 40 }),
      withTiming(-3, { duration: 40 }),
      withTiming(0, { duration: 40 }),
    );
    pop.value = withDelay(100, withSpring(1.08));
    halo.value = withDelay(100, withTiming(1, { duration: 300 }));
    rays.value = withDelay(
      100,
      withRepeat(
        withTiming(360, { duration: 6000, easing: Easing.linear }),
        -1,
        false,
      ),
    );
    sheen.value = withDelay(
      250,
      withTiming(1, { duration: 450, easing: Easing.inOut(Easing.quad) }),
    );
    stamp.value = withDelay(
      300,
      withSpring(1, { damping: 10, stiffness: 180 }),
    );
  }, [flash, shake, pop, halo, rays, sheen, stamp]);

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
  }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: halo.value }));
  const raysStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rays.value}deg` }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const sheenWidth = clip.width * 0.6;
  const sheenStyle = useAnimatedStyle(() => ({
    width: sheenWidth,
    transform: [
      {
        translateX: interpolate(sheen.value, [0, 1], [-sheenWidth, clip.width]),
      },
    ],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stamp.value, [0, 0.05, 1], [0, 1, 1]),
    transform: [{ scale: interpolate(stamp.value, [0, 1], [2, 1]) }],
  }));

  const onClipLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setClip({ width, height });
  };

  return (
    <Animated.View style={[styles.wrap, wrapStyle]}>
      <Animated.View style={[styles.halo, haloStyle]} pointerEvents="none">
        <View style={styles.core}>
          <View
            style={[
              styles.glow,
              {
                backgroundImage: `radial-gradient(circle, ${accent}AA 0%, transparent 70%)`,
              },
            ]}
          />
          <Animated.View style={[StyleSheet.absoluteFill, raysStyle]}>
            {RAY_ANGLES.map((angle) => (
              <View
                key={angle}
                style={[
                  StyleSheet.absoluteFill,
                  { transform: [{ rotate: `${angle}deg` }] },
                ]}
              >
                <LinearGradient
                  colors={['transparent', `${accent}66`, 'transparent']}
                  locations={[0, 0.5, 1]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.beam}
                />
              </View>
            ))}
          </Animated.View>
        </View>
      </Animated.View>

      <Animated.View style={popStyle}>
        <CarCard
          car={car}
          accentColor={accent}
          onToggle={onToggle}
          onImageChange={onImageChange}
        />
        <Animated.View
          style={[
            styles.badge,
            { backgroundColor: badgeColor, borderColor: badgeColor },
            stampStyle,
          ]}
          pointerEvents="none"
        >
          <Text style={styles.badgeText}>{car.carClass}</Text>
        </Animated.View>
      </Animated.View>

      <View style={styles.clip} pointerEvents="none" onLayout={onClipLayout}>
        <Animated.View style={[styles.sheen, sheenStyle]}>
          <LinearGradient
            colors={['transparent', 'rgba(255,255,255,0.45)', 'transparent']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        {sparks.map((spark, index) => (
          <Spark key={index} {...spark} height={clip.height} />
        ))}
      </View>

      <Animated.View
        style={[StyleSheet.absoluteFill, styles.flash, flashStyle]}
        pointerEvents="none"
      />
    </Animated.View>
  );
}

interface SparkProps extends SparkConfig {
  height: number;
}

function Spark({ left, size, delay, duration, color, height }: SparkProps) {
  const rise = useSharedValue(0);

  useEffect(() => {
    rise.value = withDelay(
      delay,
      withTiming(1, { duration, easing: Easing.out(Easing.quad) }),
    );
  }, [rise, delay, duration]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(rise.value, [0, 0.15, 0.7, 1], [0, 1, 0.6, 0]),
    transform: [{ translateY: -rise.value * height * 0.9 }],
  }));

  return (
    <Animated.View
      style={[
        styles.spark,
        { left: `${left}%`, width: size, height: size, backgroundColor: color },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 16,
    overflow: 'hidden',
  },
  halo: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    width: 320,
    height: 320,
  },
  glow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 160,
  },
  beam: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 24,
    marginLeft: -12,
  },
  clip: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 16,
    right: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  spark: {
    position: 'absolute',
    bottom: 0,
    borderRadius: 2,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 16,
    minWidth: 40,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
  },
  badgeText: {
    color: '#0B0B12',
    fontSize: 16,
    fontWeight: '800',
  },
  flash: {
    backgroundColor: '#FFFFFF',
  },
});
