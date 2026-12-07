import { Platform, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';

export type ThemeId = 'classic-light' | 'classic-dark' | 'retrowave';

export type ThemeColors = (typeof Colors)['light'] & { glow?: string };

export const THEME_OPTIONS: { id: ThemeId; label: string; description: string }[] = [
  { id: 'classic-light', label: 'Clássico claro', description: 'Fundo claro.' },
  { id: 'classic-dark', label: 'Clássico escuro', description: 'Fundo escuro.' },
  { id: 'retrowave', label: 'Retrowave', description: 'Neon rosa e ciano, sempre escuro.' },
];

/** Sempre escuro. Ver docs/tema-retrowave-e-sons.md. */
export const RETROWAVE_COLORS: ThemeColors = {
  text: '#F5E6FF',
  muted: '#B39DDB',
  background: '#0D0221',
  surface: '#241240',
  border: '#FF2E97',
  stage: '#1A0838',
  tint: '#FF2E97',
  onTint: '#0D0221',
  tabIconDefault: '#B39DDB',
  tabIconSelected: '#FF2E97',
  glow: '#FF2E97',
};

/** Brilho neon para elementos do tema Retrowave; vazio nos temas sem glow. */
export function neonGlow(color: string | undefined): ViewStyle | null {
  if (!color) return null;
  if (Platform.OS === 'web') return { boxShadow: `0 0 14px ${color}` } as ViewStyle;
  return { shadowColor: color, shadowOpacity: 0.9, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8 };
}

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEME_OPTIONS.some((option) => option.id === value);
}

export function resolveColors(themeId: ThemeId): ThemeColors {
  if (themeId === 'retrowave') return RETROWAVE_COLORS;
  return themeId === 'classic-dark' ? Colors.dark : Colors.light;
}
