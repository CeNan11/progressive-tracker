import React from 'react';
import { Dumbbell, PlayCircle } from 'lucide-react';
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
      case 'dashboard': return 'Overview';
      case 'workout-session': return 'Active Workout';
      case 'schedule': return 'Schedule';
      case 'exercises': return 'Exercises';
      case 'progress': return 'Progress';
      case 'history': return 'History';
      case 'settings': return 'Settings';
      default: return 'Tracker';
    }
  };

  const todayStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(new Date());

  const currentThemeDef = THEME_DEFINITIONS[theme];
  const nextThemeKey = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
  const nextThemeDef = THEME_DEFINITIONS[nextThemeKey];

  const cycleTheme = () => {
    setTheme(nextThemeKey);
  };

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 bg-tracker-bg/95 backdrop-blur-sm border-b border-tracker-border px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="md:hidden w-7 h-7 rounded-md bg-tracker-surface border border-tracker-border flex items-center justify-center text-tracker-text shrink-0">
          <Dumbbell className="w-3.5 h-3.5" />
        </div>
        <div className="flex items-center gap-2 min-w-0 text-sm">
          <span className="font-semibold text-tracker-text truncate">
            {getTabTitle(currentTab)}
          </span>
          <span className="hidden sm:inline text-tracker-border">·</span>
          <span className="hidden sm:inline text-xs text-tracker-textDim font-mono-numbers">
            {todayStr}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Quick Theme Switcher */}
        <button
          onClick={cycleTheme}
          title={`Switch theme (Next: ${nextThemeDef.name})`}
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-tracker-surface border border-tracker-border text-xs font-medium text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight transition-colors"
        >
          <span
            className="w-2 h-2 rounded-full inline-block shrink-0"
            style={{ backgroundColor: currentThemeDef.colors.accent }}
          />
          <span className="hidden sm:inline">
            {currentThemeDef.shortName}
          </span>
        </button>

        {currentTab !== 'workout-session' && (
          <Button
            onClick={onStartWorkout}
            size="sm"
            icon={<PlayCircle className="w-3.5 h-3.5" />}
          >
            {isWorkoutInProgress ? 'Resume' : 'Start Workout'}
          </Button>
        )}
      </div>
    </header>
  );
};
