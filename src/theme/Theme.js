import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, NIGHT, UI, componentStyles } from './colors';

const light = { COLORS, UI, dark: false };
const dark = { COLORS: NIGHT, UI: componentStyles(NIGHT), dark: true };
const Theme = createContext(light);
const key = 'shopper:appearance';
export const useTheme = () => useContext(Theme);

// Each screen builds both sets once, without rebuilding styles on every render.
export function themedSheet(factory) {
  const dayStyles = factory(light);
  const nightStyles = factory(dark);
  return function useSheet() {
    return useTheme().dark ? nightStyles : dayStyles;
  };
}

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setMode] = useState('system');
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then(value => {
      if (active && ['dark','light'].includes(value)) setMode(value);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  function changeMode(value) {
    setMode(value);
    void AsyncStorage.setItem(key, value).catch(() => {});
  }
  const theme = (mode === 'system' ? system : mode) === 'dark' ? dark : light;
  return <Theme.Provider value={{ ...theme, mode, changeMode }}>{children}</Theme.Provider>;
}
