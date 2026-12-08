import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Car, Check, Plus, Minus, Star } from 'lucide-react-native';

import { neonGlow } from '@/constants/Themes';
import { formatPrice } from '@/lib/format';
import type { CarFlag } from '@/database/carRepository';
import { type ForzaCar, gameLabel } from '@/database/types';
import { useCarImageActions } from '@/hooks/useCarImageActions';
import { useThemeColors } from '@/hooks/useThemeColors';
import { type CarImageSource, carImageSource } from '@/services/carImages';

interface CarCardProps {
  car: ForzaCar;
  onToggle: (flag: CarFlag, value: boolean) => void;
  onImageChange?: (imageLocal: string | null) => void;
  accentColor?: string;
}

export function CarCard({ car, onToggle, onImageChange, accentColor }: CarCardProps) {
  const colors = useThemeColors();
  const { canChangeImage, openImageOptions } = useCarImageActions(car, onImageChange);
  const cardAccent = colors.softCards ? undefined : accentColor;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: cardAccent ?? colors.border }, cardAccent ? styles.accentBorder : null, neonGlow(cardAccent ?? colors.glow)]}>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {car.fullName}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          {gameLabel(car.gameId)} · {car.year} · PI {car.pi} · Classe {car.carClass}
          {car.price !== null ? ` · ${formatPrice(car.price)} cr` : ' · preço indisponível'}
        </Text>
      </View>
      <View style={styles.imageWrapper}>
        {canChangeImage ? (
          <Pressable onPress={openImageOptions} accessibilityRole="button" accessibilityLabel="Trocar foto do carro">
            <CarImage source={carImageSource(car)} />
          </Pressable>
        ) : (
          <CarImage source={carImageSource(car)} />
        )}
      </View>
      <View style={styles.actions}>
        <ActionButton
          label={car.isOwned ? 'Tenho' : 'Tenho?'}
          active={car.isOwned}
          onPress={() => onToggle('owned', !car.isOwned)}
          icon={car.isOwned ? Minus : Check}
        />
        <ActionButton
          label={car.isWishlist ? 'Quero' : 'Quero?'}
          active={car.isWishlist}
          onPress={() => onToggle('wishlist', !car.isWishlist)}
          icon={car.isWishlist ? Minus : Plus}
        />
        <ActionButton
          label="Favorito"
          active={car.isFavorite}
          onPress={() => onToggle('favorite', !car.isFavorite)}
          icon={Star}
          iconOnly
        />
      </View>
    </View>
  );
}

interface CarImageProps {
  source: CarImageSource | undefined;
}

/** Miniatura do carro; sem imagem, mostra um placeholder do mesmo tamanho. */
export function CarImage({ source }: CarImageProps) {
  const colors = useThemeColors();
  const framed = colors.softCards ? styles.framed : null;

  if (!source) {
    return (
      <View style={[styles.image, styles.placeholder, { backgroundColor: colors.stage }, framed]}>
        <Car size={28} color={colors.muted} />
      </View>
    );
  }

  return (
    <Image
      source={source}
      style={[styles.image, { backgroundColor: colors.stage }, framed]}
      contentFit="contain"
      cachePolicy="memory-disk"
      transition={150}
      accessibilityLabel="Imagem do carro"
    />
  );
}

interface ActionButtonProps {
  label: string;
  active: boolean;
  onPress: () => void;
  icon: typeof Check;
  iconOnly?: boolean;
}

export function ActionButton({ label, active, onPress, icon: Icon, iconOnly }: ActionButtonProps) {
  const colors = useThemeColors();
  const tint = active ? colors.tint : colors.muted;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.action, { borderColor: active ? colors.tint : colors.border }]}>
      <Icon size={16} color={tint} fill={iconOnly && active ? colors.tint : 'transparent'} />
      {iconOnly ? null : <Text style={{ color: tint, fontSize: 13, marginLeft: 4 }}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  accentBorder: {
    borderWidth: 2,
  },
  info: {
    marginBottom: 10,
  },
  imageWrapper: {
    width: '100%',
    marginBottom: 10,
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 10,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  framed: {
    padding: 14,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});
