import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme =
  | 'midnight-cyan'
  | 'noir-indigo'
  | 'opengym-lime'
  | 'obsidian-volt'
  | 'titanium-amber'
  | 'crimson-noir';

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
  'midnight-cyan',
  'noir-indigo',
  'opengym-lime',
  'obsidian-volt',
  'titanium-amber',
  'crimson-noir',
];

export const DEFAULT_THEME: AppTheme = 'midnight-cyan';

export const THEME_DEFINITIONS: Record<AppTheme, ThemeDefinition> = {
  'midnight-cyan': {
    id: 'midnight-cyan',
    name: 'Midnight Cyan',
    shortName: 'Midnight',
    description:
      'Inspired by Lyftr & Hevy: deep navy surfaces with crisp cyan accents for clear gym legibility.',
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
  'noir-indigo': {
    id: 'noir-indigo',
    name: 'Noir Indigo',
    shortName: 'Noir',
    description:
      'Inspired by Ballast: pure OLED black surfaces, hairline borders, and focused indigo highlights.',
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
  'opengym-lime': {
    id: 'opengym-lime',
    name: 'openGym Lime',
    shortName: 'Lime',
    description:
      'Inspired by openGym: neutral iOS-style dark grey cards on pure black with sharp electric lime.',
    colors: {
      bg: '#000000',
      surface: '#1C1C1E',
      surfaceLight: '#2C2C2E',
      surfaceHover: '#3A3A3C',
      border: '#323236',
      accent: '#A3E635',
      accentHover: '#BEF264',
      accentDim: '#65A30D',
      accentLight: '#ECFCCB',
      accentText: '#0A0D06',
      text: '#FFFFFF',
      textMuted: '#B0B0B8',
      textDim: '#8E8E93',
      chartGrid: '#2C2C2E',
    },
  },
  'obsidian-volt': {
    id: 'obsidian-volt',
    name: 'Obsidian Volt',
    shortName: 'Volt',
    description:
      'Athletic performance charcoal paired with high-energy electric volt-lime highlights.',
    colors: {
      bg: '#0B0D10',
      surface: '#14171C',
      surfaceLight: '#1C2128',
      surfaceHover: '#242B35',
      border: '#272E3A',
      accent: '#C8F902',
      accentHover: '#D8FF3D',
      accentDim: '#9BC200',
      accentLight: '#E8FF99',
      accentText: '#0B0D10',
      text: '#F3F4F6',
      textMuted: '#ADB5C2',
      textDim: '#909AA9',
      chartGrid: '#272E3A',
    },
  },
  'titanium-amber': {
    id: 'titanium-amber',
    name: 'Titanium Amber',
    shortName: 'Titanium',
    description:
      'Garmin & Raycast inspired brushed dark steel with warm biometric amber-gold indicators.',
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
  'crimson-noir': {
    id: 'crimson-noir',
    name: 'Crimson Noir',
    shortName: 'Crimson',
    description:
      'Stealth pitch-black obsidian with vibrant rose-crimson performance highlights.',
    colors: {
      bg: '#0A0A0D',
      surface: '#131318',
      surfaceLight: '#1C1C24',
      surfaceHover: '#24242F',
      border: '#272732',
      accent: '#F43F5E',
      accentHover: '#FB7185',
      accentDim: '#E11D48',
      accentLight: '#FECDD3',
      accentText: '#FFFFFF',
      text: '#F4F4F6',
      textMuted: '#B0B0BC',
      textDim: '#91919F',
      chartGrid: '#272732',
    },
  },
};

function resolveSavedTheme(saved: string | null): AppTheme {
  if (!saved || saved === 'olive') return DEFAULT_THEME;
  if (saved === 'red-black') return 'crimson-noir';
  if (saved in THEME_DEFINITIONS) return saved as AppTheme;
  return DEFAULT_THEME;
}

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
    resolveSavedTheme(typeof window !== 'undefined' ? localStorage.getItem('tracker_theme') : null)
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tracker_theme', theme);
  }, [theme]);

  const setTheme = (newTheme: AppTheme) => {
    setThemeState(newTheme);
    localStorage.setItem('tracker_theme', newTheme);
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
