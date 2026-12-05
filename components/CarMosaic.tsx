import { useEffect, useState } from 'react';
import { Animated, Easing, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { Car } from 'lucide-react-native';
import type { ReactElement } from 'react';

import type { ForzaCar } from '@/database/types';
import { useThemeColors } from '@/hooks/useThemeColors';
import { carImageSource } from '@/services/carImages';

const COLUMNS = 3;
const GAP = 2;

interface CarMosaicProps {
  cars: ForzaCar[];
  onSelect: (car: ForzaCar) => void;
  ListHeaderComponent?: ReactElement | null;
  ListEmptyComponent?: ReactElement | null;
}

/** Grade estilo Instagram: cada carro é um quadrado com a imagem inteira visível. */
export function CarMosaic({ cars, onSelect, ListHeaderComponent, ListEmptyComponent }: CarMosaicProps) {
  const { width } = useWindowDimensions();
  const tileSize = (width - GAP * (COLUMNS - 1)) / COLUMNS;

  return (
    <FlatList
      key={`mosaic-${COLUMNS}`}
      data={cars}
      keyExtractor={(car) => car.id}
      numColumns={COLUMNS}
      columnWrapperStyle={{ gap: GAP }}
      contentContainerStyle={{ gap: GAP, paddingBottom: 32 }}
      renderItem={({ item }) => <MosaicTile car={item} size={tileSize} onPress={() => onSelect(item)} />}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListEmptyComponent={ListEmptyComponent ?? undefined}
    />
  );
}

interface MosaicTileProps {
  car: ForzaCar;
  size: number;
  onPress: () => void;
}

function MosaicTile({ car, size, onPress }: MosaicTileProps) {
  const colors = useThemeColors();
  const source = carImageSource(car);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={car.fullName}
      style={[styles.tile, { width: size, height: size, backgroundColor: colors.surface }]}>
      {source ? (
        <Image source={source} style={styles.image} contentFit="contain" cachePolicy="memory-disk" />
      ) : (
        <View style={styles.placeholder}>
          <Car size={24} color={colors.muted} />
        </View>
      )}
      <NameBar name={car.fullName} width={size} />
    </Pressable>
  );
}

interface NameBarProps {
  name: string;
  width: number;
}

/**
 * Nome sobre a imagem. Quando não cabe no quadrado, rola da direita para a esquerda em loop.
 * Em plataformas sem medição de texto (web), a largura é estimada pelo número de caracteres.
 */
function NameBar({ name, width }: NameBarProps) {
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  const available = width - BAR_PADDING * 2;
  const textWidth = measuredWidth || name.length * ESTIMATED_CHAR_WIDTH;
  const overflow = textWidth > available;

  useEffect(() => {
    if (!overflow) {
      offset.setValue(0);
      return;
    }
    offset.setValue(available);
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(MARQUEE_PAUSE_MS),
        Animated.timing(offset, {
          toValue: -textWidth,
          duration: ((available + textWidth) / MARQUEE_SPEED_PX_PER_S) * 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(offset, { toValue: available, duration: 0, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [overflow, offset, available, textWidth]);

  return (
    <View style={styles.nameBar} pointerEvents="none">
      {/* Mede a largura natural do nome sem quebra de linha. */}
      <Text
        style={[styles.nameText, styles.measure]}
        numberOfLines={1}
        onTextLayout={(event) => setMeasuredWidth(event.nativeEvent.lines[0]?.width ?? 0)}>
        {name}
      </Text>
      {overflow ? (
        <Animated.Text
          style={[styles.nameText, { width: textWidth + 4, transform: [{ translateX: offset }] }]}
          numberOfLines={1}>
          {name}
        </Animated.Text>
      ) : (
        <Text style={styles.nameText} numberOfLines={1}>
          {name}
        </Text>
      )}
    </View>
  );
}

const BAR_PADDING = 4;
const ESTIMATED_CHAR_WIDTH = 6.5;
const MARQUEE_SPEED_PX_PER_S = 40;
const MARQUEE_PAUSE_MS = 1200;

const styles = StyleSheet.create({
  tile: {
    borderRadius: 4,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: BAR_PADDING,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.6)',
    overflow: 'hidden',
  },
  nameText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  measure: {
    position: 'absolute',
    left: BAR_PADDING,
    top: 3,
    width: 1000,
    opacity: 0,
  },
});
