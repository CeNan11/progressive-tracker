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
      case 'dashboard': return 'Dashboard Overview';
      case 'workout-session': return 'Active Workout Session';
      case 'schedule': return 'Workout Routine Schedule';
      case 'exercises': return 'Exercise Management';
      case 'progress': return 'Progress & Overload History';
      case 'history': return 'Workout Log History';
      case 'settings': return 'Preferences & Settings';
      default: return 'Progressive Tracker';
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
    <header className="sticky top-0 z-30 h-20 shrink-0 bg-tracker-bg/90 backdrop-blur-md border-b border-tracker-border/70 px-4 sm:px-8 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="md:hidden w-8 h-8 rounded-lg bg-tracker-surface border border-tracker-accent/40 flex items-center justify-center text-tracker-accent">
          <Dumbbell className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-tracker-text leading-tight">
            {getTabTitle(currentTab)}
          </h2>
          <p className="text-xs sm:text-[13px] text-tracker-textMuted hidden sm:block">
            {todayStr} • Fixed-Weight Dumbbells Progressive Overload
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Quick Theme Switcher */}
        <button
          onClick={cycleTheme}
          title={`Switch theme (Next: ${nextThemeDef.name})`}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-tracker-surface border border-tracker-border text-xs font-semibold text-tracker-text hover:bg-tracker-surfaceLight hover:border-tracker-accent/40 transition-colors"
        >
          <span
            className="w-3 h-3 rounded-full border border-white/20 inline-block shrink-0 shadow-inner"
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
            {isWorkoutInProgress ? 'Resume Workout' : 'Start Workout'}
          </Button>
        )}
      </div>
    </header>
  );
};
