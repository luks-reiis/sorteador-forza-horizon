import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

const PARTICLE_COUNT = 56;
const DURATION_MS = 1400;
const NATIVE_DRIVER = Platform.OS !== 'web';

type Particle = { angle: number; distance: number; size: number; color: string };

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Remonte o componente (via key) para disparar outra explosão. */
export function RewardBurst() {
  const colors = useThemeColors();
  const [progress] = useState(() => new Animated.Value(0));

  const palette = useMemo(() => [colors.tint, colors.text, '#00E5FF', '#FFD166'], [colors.tint, colors.text]);
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, index) => ({
        angle: (index / PARTICLE_COUNT) * Math.PI * 2 + randomBetween(-0.15, 0.15),
        distance: randomBetween(130, 300),
        size: randomBetween(6, 12),
        color: palette[index % palette.length],
      })),
    [palette],
  );

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [progress]);

  const ringScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.8] });
  const ringOpacity = progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] });
  const lateRingScale = progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.2, 0.2, 2.4] });
  const lateRingOpacity = progress.interpolate({ inputRange: [0, 0.15, 0.4, 1], outputRange: [0, 0, 0.8, 0] });
  const flashOpacity = progress.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.35, 0, 0] });

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View style={[styles.flash, { backgroundColor: colors.tint, opacity: flashOpacity }]} />
      <Animated.View
        style={[styles.ring, { borderColor: colors.tint, opacity: ringOpacity, transform: [{ scale: ringScale }] }]}
      />
      <Animated.View
        style={[
          styles.ring,
          { borderColor: '#00E5FF', opacity: lateRingOpacity, transform: [{ scale: lateRingScale }] },
        ]}
      />
      {particles.map((particle, index) => {
        const translateX = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.cos(particle.angle) * particle.distance],
        });
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.sin(particle.angle) * particle.distance],
        });
        const opacity = progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] });
        return (
          <Animated.View
            key={index}
            style={[
              styles.particle,
              {
                width: particle.size,
                height: particle.size,
                backgroundColor: particle.color,
                opacity,
                transform: [{ translateX }, { translateY }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
  },
  particle: {
    position: 'absolute',
    borderRadius: 3,
  },
  flash: {
    ...StyleSheet.absoluteFill,
  },
});
