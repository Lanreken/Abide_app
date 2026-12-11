import React, { createContext, useContext, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { createStore, useStore } from 'zustand';

export type ThemeType = 'light' | 'dark' | 'blue';

export const palette = {
  light: {
    primary: '#2c5282',
    secondary: '#3182ce',
    background: '#fafaf8',
    surface: '#ffffff',
    text: '#2d3748',
    textSecondary: '#718096',
    accent: '#48bb78',
    error: '#e53e3e',
    border: '#e2e8f0',
    // Spiritual theme colors
    serenity: '#e6f3ff',
    hope: '#fef5e7',
    peace: '#f0f9f0',
    wisdom: '#f3e8ff',
    grace: '#fdf2f8',
    faith: '#fef7ed',
    // Enhanced colors
    success: '#38a169',
    warning: '#d69e2e',
    info: '#3182ce',
    shadow: 'rgba(0, 0, 0, 0.1)',
    overlay: 'rgba(0, 0, 0, 0.5)',
  },
  dark: {
    primary: '#63b3ed',
    secondary: '#4299e1',
    background: '#1a202c',
    surface: '#2d3748',
    text: '#f7fafc',
    textSecondary: '#cbd5e0',
    accent: '#68d391',
    error: '#fc8181',
    border: '#4a5568',
    // Spiritual theme colors
    serenity: '#1e3a5f',
    hope: '#4a3c28',
    peace: '#2a4a2a',
    wisdom: '#3c2a4a',
    grace: '#4a2a3c',
    faith: '#4a3c2a',
    // Enhanced colors
    success: '#48bb78',
    warning: '#ed8936',
    info: '#4299e1',
    shadow: 'rgba(0, 0, 0, 0.3)',
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
  blue: {
    primary: '#2c5282',
    secondary: '#3182ce',
    background: '#ebf8ff',
    surface: '#ffffff',
    text: '#2d3748',
    textSecondary: '#4a5568',
    accent: '#4299e1',
    error: '#e53e3e',
    border: '#bee3f8',
    // Spiritual theme colors
    serenity: '#dbeafe',
    hope: '#fef3c7',
    peace: '#d1fae5',
    wisdom: '#e9d5ff',
    grace: '#fce7f3',
    faith: '#fed7aa',
    // Enhanced colors
    success: '#059669',
    warning: '#d97706',
    info: '#2563eb',
    shadow: 'rgba(0, 0, 0, 0.08)',
    overlay: 'rgba(0, 0, 0, 0.4)',
  },
};

export const typography = {
  primary: 'Georgia',
  secondary: 'System',
  scripture: 'Georgia',
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    huge: 48,
  },
  weights: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const borderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 1.0,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 4.65,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.44,
    shadowRadius: 10.32,
    elevation: 16,
  },
};

type ThemeContextType = {
  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;
  colors: typeof palette.light;
  typography: typeof typography;
  spacing: typeof spacing;
  borderRadius: typeof borderRadius;
  shadows: typeof shadows;
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  setTheme: () => {},
  colors: palette.light,
  typography,
  spacing,
  borderRadius,
  shadows,
});

export const ThemeProvider = ({
  children,
  initialTheme = 'light',
}: {
  children: ReactNode;
  initialTheme?: ThemeType;
}) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = React.useState<ThemeType>(initialTheme);

  const colors = palette[theme];

  const contextValue: ThemeContextType = {
    theme,
    setTheme,
    colors,
    typography,
    spacing,
    borderRadius,
    shadows,
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
