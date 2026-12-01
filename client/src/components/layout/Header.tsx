import React from 'react';
import { Dumbbell, Play } from 'lucide-react';
import { NavItemKey } from './Sidebar';
import { Button } from '../common/Button';
import { useTheme, THEME_DEFINITIONS, THEME_ORDER } from '../../context/ThemeContext';

interface HeaderProps {
  currentTab: NavItemKey;
  onStartWorkout: () => void;
  isWorkoutInProgress?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onStartWorkout,
  isWorkoutInProgress,
}) => {
  const { theme, setTheme } = useTheme();

  const getTabTitle = (tab: NavItemKey) => {
    switch (tab) {
      case 'dashboard': return 'Training Hub';
      case 'workout-session': return 'Live Session';
      case 'schedule': return 'Rotation & Schedule';
      case 'exercises': return 'Exercise Library';
      case 'progress': return 'Progression Analytics';
      case 'history': return 'Session Log';
      case 'settings': return 'Settings';
      default: return 'Overload';
    }
  };

  const todayStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const currentThemeDef = THEME_DEFINITIONS[theme];
  const nextThemeKey = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
  const nextThemeDef = THEME_DEFINITIONS[nextThemeKey];

  const cycleTheme = () => {
    setTheme(nextThemeKey);
  };

  // Avoid duplicating the hero Start CTA on the Dashboard unless a session is already active
  const showHeaderStartBtn =
    currentTab !== 'workout-session' && (currentTab !== 'dashboard' || isWorkoutInProgress);

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 bg-tracker-bg/85 backdrop-blur-md border-b border-white/[0.06] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="md:hidden w-7 h-7 rounded-lg bg-tracker-surfaceLight border border-white/10 flex items-center justify-center text-tracker-accent shrink-0">
          <Dumbbell className="w-3.5 h-3.5" />
        </div>
        <div className="flex items-center gap-2.5 min-w-0 text-sm">
          <span className="font-display font-bold tracking-tight text-tracker-text truncate">
            {getTabTitle(currentTab)}
          </span>
          <span className="hidden sm:inline text-white/15">/</span>
          <span className="hidden sm:inline text-xs text-tracker-textDim font-medium">
            {todayStr}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={cycleTheme}
          title={`Switch theme (Next: ${nextThemeDef.name})`}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-tracker-surface border border-white/[0.08] text-xs font-medium text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight transition-colors"
        >
          <span
            className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
            style={{ backgroundColor: currentThemeDef.colors.accent }}
          />
          <span className="hidden sm:inline">{currentThemeDef.shortName}</span>
        </button>

        {showHeaderStartBtn && (
          <Button
            onClick={onStartWorkout}
            size="sm"
            icon={<Play className="w-3 h-3 fill-current" />}
          >
            {isWorkoutInProgress ? 'Resume Session' : 'Start Workout'}
          </Button>
        )}
      </div>
    </header>
  );
};
