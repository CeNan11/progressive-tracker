import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme =
  | 'graphite'
  | 'warm-olive'
  | 'opengym-lime'
  | 'noir-indigo'
  | 'titanium-amber'
  | 'midnight-cyan';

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
  'graphite',
  'warm-olive',
  'opengym-lime',
  'noir-indigo',
  'titanium-amber',
  'midnight-cyan',
];

export const DEFAULT_THEME: AppTheme = 'graphite';

export const THEME_DEFINITIONS: Record<AppTheme, ThemeDefinition> = {
  graphite: {
    id: 'graphite',
    name: 'Graphite',
    shortName: 'Graphite',
    description:
      'Quiet matte charcoal with crisp off-white controls and hairline borders — zero visual noise.',
    colors: {
      bg: '#0B0B0C',
      surface: '#121214',
      surfaceLight: '#19191C',
      surfaceHover: '#212125',
      border: '#232327',
      accent: '#E4E4E7',
      accentHover: '#FFFFFF',
      accentDim: '#A1A1AA',
      accentLight: '#FAFAFA',
      accentText: '#0B0B0C',
      text: '#F4F4F5',
      textMuted: '#A1A1AA',
      textDim: '#71717A',
      chartGrid: '#1F1F23',
    },
  },
  'warm-olive': {
    id: 'warm-olive',
    name: 'Warm Olive',
    shortName: 'Olive',
    description:
      'Matte dark olive slate with muted brass accents for a grounded, tactile training log.',
    colors: {
      bg: '#141711',
      surface: '#1B2017',
      surfaceLight: '#232A1E',
      surfaceHover: '#2C3426',
      border: '#2D3527',
      accent: '#C9B472',
      accentHover: '#DAC88D',
      accentDim: '#9A864B',
      accentLight: '#ECE3C3',
      accentText: '#141711',
      text: '#EEEDE4',
      textMuted: '#A8AB9C',
      textDim: '#7B7F71',
      chartGrid: '#283022',
    },
  },
  'opengym-lime': {
    id: 'opengym-lime',
    name: 'openGym Lime',
    shortName: 'Lime',
    description:
      'Neutral dark surfaces on pure black with sharp lime accents.',
    colors: {
      bg: '#000000',
      surface: '#161618',
      surfaceLight: '#222225',
      surfaceHover: '#2D2D31',
      border: '#2B2B30',
      accent: '#A3E635',
      accentHover: '#BEF264',
      accentDim: '#65A30D',
      accentLight: '#ECFCCB',
      accentText: '#0A0D06',
      text: '#FFFFFF',
      textMuted: '#A8A8B0',
      textDim: '#7E7E86',
      chartGrid: '#242428',
    },
  },
  'noir-indigo': {
    id: 'noir-indigo',
    name: 'Noir Indigo',
    shortName: 'Noir',
    description:
      'Pure OLED black surfaces, hairline borders, and focused indigo highlights.',
    colors: {
      bg: '#000000',
      surface: '#0A0A0A',
      surfaceLight: '#141414',
      surfaceHover: '#1D1D1D',
      border: '#222222',
      accent: '#5B6CF7',
      accentHover: '#7786FA',
      accentDim: '#4656D6',
      accentLight: '#C7D2FE',
      accentText: '#FFFFFF',
      text: '#EDEDED',
      textMuted: '#9E9E9E',
      textDim: '#787878',
      chartGrid: '#1A1A1A',
    },
  },
  'titanium-amber': {
    id: 'titanium-amber',
    name: 'Titanium Amber',
    shortName: 'Titanium',
    description:
      'Brushed dark steel with warm amber indicators.',
    colors: {
      bg: '#0E1014',
      surface: '#171A21',
      surfaceLight: '#20252F',
      surfaceHover: '#282F3C',
      border: '#2C3340',
      accent: '#F59E0B',
      accentHover: '#FBBF24',
      accentDim: '#D97706',
      accentLight: '#FDE68A',
      accentText: '#111315',
      text: '#F3F4F6',
      textMuted: '#ADB5C2',
      textDim: '#909AA9',
      chartGrid: '#2C3340',
    },
  },
  'midnight-cyan': {
    id: 'midnight-cyan',
    name: 'Midnight Cyan',
    shortName: 'Midnight',
    description:
      'Deep navy surfaces with crisp cyan accents.',
    colors: {
      bg: '#090B10',
      surface: '#111622',
      surfaceLight: '#182032',
      surfaceHover: '#1F2A40',
      border: '#232D42',
      accent: '#22D3EE',
      accentHover: '#67E8F9',
      accentDim: '#0891B2',
      accentLight: '#A5F3FC',
      accentText: '#04141D',
      text: '#F1F5F9',
      textMuted: '#A6B5C9',
      textDim: '#8C9DB5',
      chartGrid: '#1E293B',
    },
  },
};

function resolveSavedTheme(saved: string | null): AppTheme {
  // Migrate users who previously only had the old default ('midnight-cyan' or 'olive') to the new calm default once
  if (!saved || saved === 'olive') return DEFAULT_THEME;
  if (saved === 'obsidian-volt') return 'opengym-lime';
  if (saved === 'crimson-noir' || saved === 'red-black') return DEFAULT_THEME;
  if (saved in THEME_DEFINITIONS) return saved as AppTheme;
  return DEFAULT_THEME;
}

const THEME_STORAGE_KEY = 'tracker_theme_v2';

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
