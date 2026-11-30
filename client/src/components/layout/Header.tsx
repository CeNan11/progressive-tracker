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
    <header className="sticky top-0 z-30 h-16 shrink-0 bg-tracker-bg/90 backdrop-blur-md border-b border-tracker-border/70 px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="md:hidden w-8 h-8 rounded-lg bg-tracker-surface border border-tracker-accent/40 flex items-center justify-center text-tracker-accent shrink-0">
          <Dumbbell className="w-4 h-4" />
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hidden md:inline text-xs font-display font-semibold tracking-wider uppercase text-tracker-textDim">
            Overload
          </span>
          <span className="hidden md:inline text-tracker-border">/</span>
          <span className="text-sm font-display font-semibold text-tracker-text truncate">
            {getTabTitle(currentTab)}
          </span>
          <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full bg-tracker-surface border border-tracker-border/70 text-[11px] font-medium text-tracker-textMuted ml-1 font-mono-numbers">
            {todayStr}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {/* Quick Theme Switcher */}
        <button
          onClick={cycleTheme}
          title={`Switch theme (Next: ${nextThemeDef.name})`}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-tracker-surface border border-tracker-border text-xs font-medium text-tracker-text hover:bg-tracker-surfaceLight hover:border-tracker-accent/40 transition-colors"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/20 inline-block shrink-0 shadow-inner"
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
            icon={<PlayCircle className="w-4 h-4" />}
            className="shadow-sm"
          >
            {isWorkoutInProgress ? 'Resume Session' : 'Start Workout'}
          </Button>
        )}
      </div>
    </header>
  );
};
