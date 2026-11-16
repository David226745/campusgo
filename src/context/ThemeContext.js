import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import { darkColors, lightColors } from '../theme';

// Light / dark theme. The choice is saved with the user's account in Supabase
// (profiles.dark_mode): AuthContext applies it after sign-in and saves changes.
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(false); // light until a signed-in user's choice is known

  useEffect(() => {
    Appearance.setColorScheme?.(dark ? 'dark' : 'light');
  }, [dark]);

  const value = useMemo(
    () => ({
      dark,
      colors: dark ? darkColors : lightColors,
      setDarkMode: setDark, // changes the theme on screen only (AuthContext saves it)
    }),
    [dark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

export function useStyles(factory) {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
