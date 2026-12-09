import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Every colour the app draws with, in one shape shared by both themes. */
export type Palette = {
  primary: string;
  primaryDark: string;
  steel: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
  statusPending: string;
  statusInProgress: string;
  statusResolved: string;
  onPrimary: string;
  buttonFrom: string;
  buttonTo: string;
  subtle: string;
};

export const lightPalette: Palette = {
  primary: '#1B2735',
  primaryDark: '#0F1822',
  steel: '#4A6984',
  accent: '#008080',
  background: '#F7F7F5',
  surface: '#FFFFFF',
  text: '#1A1C1B',
  textMuted: '#5B6068',
  border: '#D1D5DB',
  success: '#2E7D32',
  warning: '#D98E04',
  danger: '#BA1A1A',
  statusPending: '#D98E04',
  statusInProgress: '#4A6984',
  statusResolved: '#2E7D32',
  onPrimary: '#FFFFFF',
  buttonFrom: '#4A6984',
  buttonTo: '#1B2735',
  subtle: '#F0F4F8',
};

export const darkPalette: Palette = {
  primary: '#5FA9AF',
  primaryDark: '#08222B',
  steel: '#2C5C6B',
  accent: '#3FA7A7',
  background: '#0D1216',
  surface: '#161E24',
  text: '#ECF2F3',
  textMuted: '#9AAAB0',
  border: '#26333B',
  success: '#4CC07A',
  warning: '#E0A93A',
  danger: '#F2777A',
  statusPending: '#E0A93A',
  statusInProgress: '#7FA8C4',
  statusResolved: '#4CC07A',
  onPrimary: '#08171C',
  buttonFrom: '#1E4F5C',
  buttonTo: '#0E2A33',
  subtle: '#1B242B',
};

export type ThemeMode = 'system' | 'light' | 'dark';

type ThemeContextValue = {
  colors: Palette;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightPalette,
  isDark: false,
  mode: 'system',
  setMode: () => {},
});

const STORE_KEY = 'civis_theme_mode';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    SecureStore.getItemAsync(STORE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') setModeState(saved);
      })
      .catch(() => {
        // No stored preference: follow the phone.
      });
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    SecureStore.setItemAsync(STORE_KEY, next).catch(() => {
      // Ignore storage failures; the choice still applies for this session.
    });
  }, []);

  const isDark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: isDark ? darkPalette : lightPalette,
      isDark,
      mode,
      setMode,
    }),
    [isDark, mode, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The full theme state: colours, current mode and the setter. */
export function useThemeMode() {
  return useContext(ThemeContext);
}

/** Just the palette, for screens that only need colours. */
export function useThemeColors() {
  return useContext(ThemeContext).colors;
}
