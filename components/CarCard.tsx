import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Plus, Minus, Star } from 'lucide-react-native';

import { formatPrice } from '@/lib/format';
import type { CarFlag } from '@/database/carRepository';
import type { ForzaCar } from '@/database/types';
import { useThemeColors } from '@/hooks/useThemeColors';

interface CarCardProps {
  car: ForzaCar;
  onToggle: (flag: CarFlag, value: boolean) => void;
}

export function CarCard({ car, onToggle }: CarCardProps) {
  const colors = useThemeColors();

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {car.fullName}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          {car.year} · PI {car.pi} · Classe {car.carClass}
          {car.price !== null ? ` · ${formatPrice(car.price)} cr` : ' · preço indisponível'}
        </Text>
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

interface ActionButtonProps {
  label: string;
  active: boolean;
  onPress: () => void;
  icon: typeof Check;
  iconOnly?: boolean;
}

function ActionButton({ label, active, onPress, icon: Icon, iconOnly }: ActionButtonProps) {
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
  info: {
    marginBottom: 10,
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
