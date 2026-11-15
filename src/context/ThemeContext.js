import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors } from '../theme';

const STORAGE_KEY = 'campusgo2:theme';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => { if (active) setDark(value === 'dark'); })
      .catch(() => { if (active) setDark(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (dark !== null) Appearance.setColorScheme?.(dark ? 'dark' : 'light');
  }, [dark]);

  const value = useMemo(() => ({
    dark, colors: dark ? darkColors : lightColors,
    setDarkMode(enabled) {
      setDark(enabled);
      AsyncStorage.setItem(STORAGE_KEY, enabled ? 'dark' : 'light').catch(console.warn);
    },
  }), [dark]);

  return <ThemeContext.Provider value={value}>{dark !== null && children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

export function useStyles(factory) {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
