import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from '../state/store';
import { day, night, type Palette } from './colors';

const ThemeContext = createContext<Palette>(night);

/** Follows the phone's light or dark setting unless the person chose one in Settings. Pass `palette` to force one (the reveal does). */
export function ThemeProvider({ children, palette }: { children: React.ReactNode; palette?: Palette }) {
  const scheme = useColorScheme();
  const appearance = useStore((s) => s.appearance);
  const wantsDay = appearance === 'auto' ? scheme === 'light' : appearance === 'day';
  const value = palette ?? (wantsDay ? day : night);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Palette {
  return useContext(ThemeContext);
}

export const fonts = {
  /** Dish names, headlines and N°1. */
  display: 'Gloock_400Regular',
  /** Small capital labels, buttons and the MESA wordmark. */
  label: 'Syne_800ExtraBold',
  body: 'Inter_400Regular',
  semi: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 32 } as const;
