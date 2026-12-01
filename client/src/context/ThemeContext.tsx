import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme =
  | 'forge-ember'
  | 'graphite'
  | 'warm-olive'
  | 'opengym-lime'
  | 'noir-indigo'
  | 'titanium-amber';

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceLight: string;
  surfaceHover: string;
  border: string;
  accent: string;
  accentHover: string;
  accentDim: string;
  accentLight: string;
  accentText: string;
  text: string;
  textMuted: string;
  textDim: string;
  chartGrid: string;
}

export interface ThemeDefinition {
  id: AppTheme;
  name: string;
  shortName: string;
  description: string;
  colors: ThemeColors;
}

export const THEME_ORDER: AppTheme[] = [
  'forge-ember',
  'warm-olive',
  'opengym-lime',
  'graphite',
  'noir-indigo',
  'titanium-amber',
];

export const DEFAULT_THEME: AppTheme = 'forge-ember';

export const THEME_DEFINITIONS: Record<AppTheme, ThemeDefinition> = {
  'forge-ember': {
    id: 'forge-ember',
    name: 'Forge Ember',
    shortName: 'Ember',
    description:
      'Athletic obsidian surfaces with subtle specular rims and kinetic ember accents inspired by Strava & WHOOP.',
    colors: {
      bg: '#0A0B0E',
      surface: '#151820',
      surfaceLight: '#1C202B',
      surfaceHover: '#232836',
      border: '#252A36',
      accent: '#FF5A1F',
      accentHover: '#FF713D',
      accentDim: '#C2410C',
      accentLight: '#FDBA74',
      accentText: '#FFFFFF',
      text: '#F5F7FA',
      textMuted: '#98A2B3',
      textDim: '#667085',
      chartGrid: '#222633',
    },
  },
  'warm-olive': {
    id: 'warm-olive',
    name: 'Warm Olive',
    shortName: 'Olive',
    description:
      'Matte dark olive slate with muted brass accents for a grounded training log.',
    colors: {
      bg: '#121510',
      surface: '#1A1F16',
      surfaceLight: '#232A1E',
      surfaceHover: '#2C3426',
      border: '#2D3527',
      accent: '#D4B96A',
      accentHover: '#E3CC84',
      accentDim: '#9A864B',
      accentLight: '#F3E8C4',
      accentText: '#121510',
      text: '#F2F0E6',
      textMuted: '#A6AA9A',
      textDim: '#767B6C',
      chartGrid: '#283022',
    },
  },
  'opengym-lime': {
    id: 'opengym-lime',
    name: 'openGym Lime',
    shortName: 'Lime',
    description:
      'Neutral charcoal surfaces with high-visibility electric lime highlights.',
    colors: {
      bg: '#08090A',
      surface: '#141618',
      surfaceLight: '#1D2024',
      surfaceHover: '#262A2F',
      border: '#282C32',
      accent: '#A3E635',
      accentHover: '#BEF264',
      accentDim: '#65A30D',
      accentLight: '#ECFCCB',
      accentText: '#0A0D06',
      text: '#FFFFFF',
      textMuted: '#A1A6AE',
      textDim: '#6D737C',
      chartGrid: '#22262B',
    },
  },
  graphite: {
    id: 'graphite',
    name: 'Graphite',
    shortName: 'Graphite',
    description:
      'Monochrome matte charcoal with crisp white controls and minimal distraction.',
    colors: {
      bg: '#0B0B0C',
      surface: '#131316',
      surfaceLight: '#1B1B1F',
      surfaceHover: '#242429',
      border: '#25252A',
      accent: '#F4F4F5',
      accentHover: '#FFFFFF',
      accentDim: '#A1A1AA',
      accentLight: '#FAFAFA',
      accentText: '#0B0B0C',
      text: '#F4F4F5',
      textMuted: '#A1A1AA',
      textDim: '#71717A',
      chartGrid: '#222227',
    },
  },
  'noir-indigo': {
    id: 'noir-indigo',
    name: 'Noir Indigo',
    shortName: 'Indigo',
    description:
      'Deep slate-black surfaces paired with focused indigo accents.',
    colors: {
      bg: '#07080D',
      surface: '#11131D',
      surfaceLight: '#191C2A',
      surfaceHover: '#212538',
      border: '#24283B',
      accent: '#6366F1',
      accentHover: '#818CF8',
      accentDim: '#4F46E5',
      accentLight: '#C7D2FE',
      accentText: '#FFFFFF',
      text: '#F4F5F8',
      textMuted: '#98A0B3',
      textDim: '#646C80',
      chartGrid: '#1F2335',
    },
  },
  'titanium-amber': {
    id: 'titanium-amber',
    name: 'Titanium Amber',
    shortName: 'Amber',
    description:
      'Brushed dark steel with warm amber-gold performance indicators.',
    colors: {
      bg: '#0C0E12',
      surface: '#151820',
      surfaceLight: '#1E222D',
      surfaceHover: '#272C3A',
      border: '#2C3340',
      accent: '#F59E0B',
      accentHover: '#FBBF24',
      accentDim: '#D97706',
      accentLight: '#FDE68A',
      accentText: '#111315',
      text: '#F3F4F6',
      textMuted: '#9CA3AF',
      textDim: '#6B7280',
      chartGrid: '#252B36',
    },
  },
};

function resolveSavedTheme(saved: string | null): AppTheme {
  if (!saved) return DEFAULT_THEME;
  if (saved in THEME_DEFINITIONS) return saved as AppTheme;
  return DEFAULT_THEME;
}

const THEME_STORAGE_KEY = 'tracker_theme_v3';

interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
  colors: THEME_DEFINITIONS[DEFAULT_THEME].colors,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(() =>
    resolveSavedTheme(typeof window !== 'undefined' ? localStorage.getItem(THEME_STORAGE_KEY) : null)
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const setTheme = (newTheme: AppTheme) => {
    setThemeState(newTheme);
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        colors: THEME_DEFINITIONS[theme].colors,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
