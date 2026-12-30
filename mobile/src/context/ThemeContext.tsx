import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { DarkPalette, LightPalette, ThemePalette, BrandColors } from '../theme/colors';
import { getLocalSetting, saveLocalSetting } from '../lib/database';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  palette: ThemePalette;
  isDark: boolean;
  expenseWalletColor: string;
  setExpenseWalletColor: (color: string) => void;
  creditCardColor: string;
  setCreditCardColor: (color: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [expenseWalletColor, setExpenseWalletColorState] = useState<string>(BrandColors.blue);
  const [creditCardColor, setCreditCardColorState] = useState<string>(BrandColors.teal);

  useEffect(() => {
    (async () => {
      try {
        const [savedTheme, savedExp, savedCard] = await Promise.all([
          getLocalSetting('app_theme'),
          getLocalSetting('expense_wallet_color'),
          getLocalSetting('credit_card_wallet_color'),
        ]);
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
          setThemeState(savedTheme);
        }
        if (savedExp) setExpenseWalletColorState(savedExp);
        if (savedCard) setCreditCardColorState(savedCard);
      } catch {
        // Use defaults if SQLite is initializing
      }
    })();
  }, []);

  const isDark = theme === 'dark' || (theme === 'system' && systemScheme === 'dark');
  const palette = isDark ? DarkPalette : LightPalette;

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    saveLocalSetting('app_theme', mode).catch(() => {});
    if (isSupabaseConfigured) {
      supabase.auth.updateUser({ data: { app_theme: mode } }).catch(() => {});
      Promise.resolve(
        supabase.from('app_settings').upsert([{ key: 'app_theme', value: mode }])
      ).catch(() => {});
    }
  };

  const setExpenseWalletColor = (color: string) => {
    setExpenseWalletColorState(color);
    saveLocalSetting('expense_wallet_color', color).catch(() => {});
    if (isSupabaseConfigured) {
      supabase.auth.updateUser({ data: { expense_wallet_color: color } }).catch(() => {});
      Promise.resolve(
        supabase.from('app_settings').upsert([{ key: 'expense_wallet_color', value: color }])
      ).catch(() => {});
    }
  };

  const setCreditCardColor = (color: string) => {
    setCreditCardColorState(color);
    saveLocalSetting('credit_card_wallet_color', color).catch(() => {});
    if (isSupabaseConfigured) {
      supabase.auth.updateUser({ data: { credit_card_wallet_color: color } }).catch(() => {});
      Promise.resolve(
        supabase.from('app_settings').upsert([{ key: 'credit_card_wallet_color', value: color }])
      ).catch(() => {});
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        palette,
        isDark,
        expenseWalletColor,
        setExpenseWalletColor,
        creditCardColor,
        setCreditCardColor,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextType {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
