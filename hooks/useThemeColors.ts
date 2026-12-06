import { useColorScheme } from '@/components/useColorScheme';
import { resolveColors } from '@/constants/Themes';
import { useThemeSettings } from '@/providers/ThemeProvider';

export function useThemeColors() {
  const { themeId } = useThemeSettings();
  return resolveColors(themeId, useColorScheme());
}
