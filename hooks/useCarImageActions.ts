import { Alert, Platform } from 'react-native';

import { useDatabase } from '@/database/DatabaseProvider';
import type { ForzaCar } from '@/database/types';
import { pickCarImage, removeCarImage } from '@/services/carImages';

/** Troca ou remove a foto enviada pelo usuário. No web o seletor de galeria não está disponível. */
export function useCarImageActions(car: ForzaCar, onImageChange?: (imageLocal: string | null) => void) {
  const db = useDatabase();

  const changeImage = async () => {
    try {
      const uri = await pickCarImage(db, car.id);
      if (uri) onImageChange?.(uri);
    } catch (error) {
      Alert.alert('Não foi possível trocar a foto', error instanceof Error ? error.message : undefined);
    }
  };

  const openImageOptions = () => {
    const options: { text: string; style?: 'destructive' | 'cancel'; onPress?: () => void }[] = [
      { text: 'Escolher foto da galeria', onPress: () => void changeImage() },
    ];
    if (car.imageLocal) {
      options.push({
        text: 'Remover minha foto',
        style: 'destructive',
        onPress: () => {
          void removeCarImage(db, car.id).then(() => onImageChange?.(null));
        },
      });
    }
    options.push({ text: 'Cancelar', style: 'cancel' });
    Alert.alert(car.fullName, 'Foto do carro', options);
  };

  return { canChangeImage: Platform.OS !== 'web', openImageOptions };
}
