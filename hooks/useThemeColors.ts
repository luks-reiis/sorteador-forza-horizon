import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

export function useThemeColors() {
  return Colors[useColorScheme()];
}
