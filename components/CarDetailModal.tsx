import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Check, Minus, Plus, Star, X } from 'lucide-react-native';

import { ActionButton } from '@/components/CarCard';
import type { CarFlag } from '@/database/carRepository';
import { type ForzaCar, gameLabel } from '@/database/types';
import { useCarImageActions } from '@/hooks/useCarImageActions';
import { useThemeColors } from '@/hooks/useThemeColors';
import { formatPrice } from '@/lib/format';
import { carImageSource } from '@/services/carImages';

interface CarDetailModalProps {
  car: ForzaCar | null;
  onClose: () => void;
  onToggle: (flag: CarFlag, value: boolean) => void;
  onImageChange?: (imageLocal: string | null) => void;
}

/** Imagem grande e informações do carro. Fica aberto enquanto `car` estiver definido. */
export function CarDetailModal({ car, onClose, onToggle, onImageChange }: CarDetailModalProps) {
  const colors = useThemeColors();

  return (
    <Modal visible={car !== null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" style={styles.close}>
            <X size={22} color={colors.text} />
          </Pressable>
          {car ? <CarDetail car={car} onToggle={onToggle} onImageChange={onImageChange} /> : null}
        </View>
      </View>
    </Modal>
  );
}

interface CarDetailProps {
  car: ForzaCar;
  onToggle: (flag: CarFlag, value: boolean) => void;
  onImageChange?: (imageLocal: string | null) => void;
}

function CarDetail({ car, onToggle, onImageChange }: CarDetailProps) {
  const colors = useThemeColors();
  const { canChangeImage, openImageOptions } = useCarImageActions(car, onImageChange);
  const source = carImageSource(car);
  const image = source ? (
    <Image source={source} style={styles.image} contentFit="contain" cachePolicy="memory-disk" transition={150} />
  ) : (
    <View style={[styles.image, { backgroundColor: colors.surface }]} />
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {canChangeImage ? (
        <Pressable onPress={openImageOptions} accessibilityRole="button" accessibilityLabel="Trocar foto do carro">
          {image}
        </Pressable>
      ) : (
        image
      )}
      <Text style={[styles.name, { color: colors.text }]}>{car.fullName}</Text>
      <Text style={[styles.meta, { color: colors.muted }]}>
        {gameLabel(car.gameId)} · {car.year} · PI {car.pi} · Classe {car.carClass}
      </Text>
      <Text style={[styles.meta, { color: colors.muted }]}>
        {car.price !== null ? `${formatPrice(car.price)} créditos` : 'Preço indisponível'}
      </Text>
      {!car.imageLocal && car.imageCredit ? (
        <Text style={[styles.credit, { color: colors.muted }]}>{car.imageCredit}</Text>
      ) : null}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
  },
  close: {
    alignSelf: 'flex-end',
    padding: 8,
    marginRight: 8,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 6,
  },
  image: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 12,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 12,
  },
  meta: {
    fontSize: 14,
  },
  credit: {
    fontSize: 12,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
});
