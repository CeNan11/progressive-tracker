import React, { useState } from 'react';
import {
  LayoutDashboard,
  PlayCircle,
  CalendarDays,
  Dumbbell,
  LineChart,
  History,
  Settings,
  ChevronRight,
} from 'lucide-react';

export type NavItemKey =
  | 'dashboard'
  | 'workout-session'
  | 'schedule'
  | 'exercises'
  | 'progress'
  | 'history'
  | 'settings';

interface SidebarProps {
  currentTab: NavItemKey;
  onSelectTab: (tab: NavItemKey) => void;
  isWorkoutInProgress?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isWorkoutInProgress,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'workout-session', label: 'Start Workout', icon: PlayCircle, highlight: true },
    { key: 'schedule', label: 'Workout Schedule', icon: CalendarDays },
    { key: 'exercises', label: 'Exercises', icon: Dumbbell },
    { key: 'progress', label: 'Progress History', icon: LineChart },
    { key: 'history', label: 'Workout History', icon: History },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsExpanded(false);
    }
  };

  return (
    /* Static 72px rail spacer prevents page content & charts from reflowing on hover */
    <div className="hidden md:block w-[72px] shrink-0">
      <aside
        onMouseEnter={() => setIsExpanded(true)}
        onMouseLeave={() => setIsExpanded(false)}
        onFocus={() => setIsExpanded(true)}
        onBlur={handleBlur}
        aria-label="Primary navigation"
        className={`
          fixed top-0 left-0 z-40 h-screen flex flex-col overflow-hidden
          bg-tracker-surface/95 backdrop-blur-xl border-r
          transition-[width,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          ${isExpanded
            ? 'w-64 border-tracker-accent/30 shadow-2xl shadow-black/60'
            : 'w-[72px] border-tracker-border shadow-sm'
          }
        `}
      >
        {/* Brand Logo & Name — 16px left padding + 40px icon centers cleanly at 36px (half of 72px) */}
        <div className="px-4 py-5 border-b border-tracker-border/70 flex items-center gap-3 min-h-[81px]">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-tracker-bg border border-tracker-accent/40 flex items-center justify-center text-tracker-accent shadow-inner">
            <Dumbbell className="w-5 h-5 text-tracker-accent" />
          </div>
          <div
            className={`
              whitespace-nowrap transition-all duration-200
              ${isExpanded ? 'opacity-100 translate-x-0 delay-75' : 'opacity-0 -translate-x-2 pointer-events-none'}
            `}
          >
            <h1 className="text-base font-extrabold text-tracker-text leading-tight tracking-tight">
              OVERLOAD
            </h1>
            <p className="text-[11px] font-medium text-tracker-textMuted tracking-wider uppercase">
              Progressive Tracker
            </p>
          </div>
        </div>

        {/* Navigation links — 12px nav padding + 14px button padding + 20px icon centers at 36px */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto overflow-x-hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.key;
            const isStartWorkout = item.key === 'workout-session';

            return (
              <button
                key={item.key}
                onClick={() => onSelectTab(item.key as NavItemKey)}
                title={!isExpanded ? item.label : undefined}
                className={`
                  w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold
                  transition-colors duration-150 relative group
                  ${isActive
                    ? 'bg-tracker-accent text-tracker-accentText font-bold shadow-md shadow-tracker-accent/20'
                    : isStartWorkout && isWorkoutInProgress
                      ? 'bg-tracker-accent/20 text-tracker-accentLight border border-tracker-accent/40'
                      : 'text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight'
                  }
                `}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0 flex items-center justify-center">
                    <Icon className={`w-5 h-5 transition-transform duration-200 group-hover:scale-105 ${isActive ? 'text-tracker-accentText' : 'text-tracker-accent'}`} />
                    {!isExpanded && isStartWorkout && isWorkoutInProgress && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-tracker-accent animate-ping" />
                    )}
                  </div>
                  <span
                    className={`
                      whitespace-nowrap transition-all duration-200
                      ${isExpanded ? 'opacity-100 translate-x-0 delay-75' : 'opacity-0 -translate-x-2 pointer-events-none'}
                    `}
                  >
                    {item.label}
                  </span>
                </div>

                <div
                  className={`
                    shrink-0 transition-opacity duration-200
                    ${isExpanded ? 'opacity-100 delay-75' : 'opacity-0 pointer-events-none'}
                  `}
                >
                  {isStartWorkout && isWorkoutInProgress ? (
                    <span className="w-2 h-2 rounded-full bg-tracker-accent animate-ping block" />
                  ) : isActive ? (
                    <ChevronRight className="w-4 h-4 text-tracker-accentText" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Footer Info */}
        <div className="m-3 p-3 rounded-xl bg-tracker-bg border border-tracker-border/70 text-xs overflow-hidden">
          <div className="flex items-center gap-2.5">
            <span className="w-6 shrink-0 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
            </span>
            <span
              className={`
                font-semibold text-tracker-text whitespace-nowrap transition-all duration-200
                ${isExpanded ? 'opacity-100 translate-x-0 delay-75' : 'opacity-0 -translate-x-2 pointer-events-none'}
              `}
            >
              Fixed-Weight Mode
            </span>
          </div>
          <p
            className={`
              text-[11px] text-tracker-textMuted mt-1.5 leading-relaxed whitespace-nowrap transition-all duration-200
              ${isExpanded ? 'opacity-100 max-h-12 delay-75' : 'opacity-0 max-h-0 mt-0 pointer-events-none'}
            `}
          >
            Rep volume &amp; personal records.
          </p>
        </div>
      </aside>
    </div>
  );
};
