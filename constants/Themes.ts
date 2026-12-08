import { Platform, type ViewStyle } from 'react-native';

import Colors from '@/constants/Colors';
import type { CarClass } from '@/database/types';

export type ThemeId = 'classic-light' | 'classic-dark' | 'retrowave' | 'retrowave2';

export type ThemeColors = (typeof Colors)['light'] & {
  glow?: string;
  /** Degradê horizontal do botão principal; sem ele, usa `tint`. */
  gradient?: readonly [string, string];
  /** Cor da trilha dos switches ligados; sem ela, usa o padrão do sistema. */
  switchOn?: string;
  /** Cards sem borda de destaque e miniatura com respiro interno. */
  softCards?: boolean;
  /** Cor do badge de classe por classe; sem ela, usa a cor de destaque da classe. */
  classColors?: Partial<Record<CarClass, string>>;
};

export const THEME_OPTIONS: { id: ThemeId; label: string; description: string }[] = [
  { id: 'classic-light', label: 'Clássico claro', description: 'Fundo claro.' },
  { id: 'classic-dark', label: 'Clássico escuro', description: 'Fundo escuro.' },
  { id: 'retrowave', label: 'Retrowave', description: 'Neon rosa e ciano, sempre escuro.' },
  { id: 'retrowave2', label: 'Retrowave 2', description: 'Grafite escuro com neon suave, sempre escuro.' },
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

/** Retrowave mais confortável: grafite neutro, magenta só no que está ativo, sem brilho neon. */
export const RETROWAVE2_COLORS: ThemeColors = {
  text: '#F4F4F5',
  muted: '#A1A1AA',
  background: '#121215',
  surface: '#1C1C22',
  border: '#2D2D36',
  stage: '#121215',
  tint: '#E11D74',
  onTint: '#FFFFFF',
  tabIconDefault: '#71717A',
  tabIconSelected: '#E11D74',
  gradient: ['#E11D74', '#FF5E3A'],
  switchOn: '#E11D74',
  softCards: true,
  classColors: {
    X: '#FFC83D',
    S2: '#FF9F43',
    S1: '#FF4D6D',
    A: '#B388FF',
    B: '#4FC3F7',
    C: '#66E08A',
    D: '#B0BEC5',
  },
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
  if (themeId === 'retrowave2') return RETROWAVE2_COLORS;
  return themeId === 'classic-dark' ? Colors.dark : Colors.light;
}
