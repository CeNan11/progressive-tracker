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
        {/* Brand Logo & Name — h-16 (64px) aligns bottom divider line exactly with main Header */}
        <div className="px-4 h-14 shrink-0 border-b border-white/[0.06] flex items-center gap-3">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-tracker-accent/15 border border-tracker-accent/30 flex items-center justify-center text-tracker-accent">
            <Dumbbell className="w-4 h-4" />
          </div>
          <div
            className={`
              whitespace-nowrap transition-all duration-200
              ${isExpanded ? 'opacity-100 translate-x-0 delay-75' : 'opacity-0 -translate-x-2 pointer-events-none'}
            `}
          >
            <span className="block font-display text-sm font-bold text-tracker-text leading-tight tracking-tight">
              OVERLOAD
            </span>
            <p className="text-[11px] text-tracker-textDim mt-0.5">
              Strength Log
            </p>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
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
                  w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium
                  transition-colors duration-150 relative group
                  ${isActive
                    ? 'bg-tracker-accent/15 text-tracker-text font-semibold'
                    : isStartWorkout && isWorkoutInProgress
                      ? 'bg-[#22E58B]/10 text-[#22E58B]'
                      : 'text-tracker-textMuted hover:text-tracker-text hover:bg-white/[0.04]'
                  }
                `}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-tracker-accent" />
                )}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0 flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-tracker-accent' : 'text-tracker-textMuted group-hover:text-tracker-text'}`} />
                    {!isExpanded && isStartWorkout && isWorkoutInProgress && (
                      <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#22E58B]" />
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
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 block" />
                  ) : isActive ? (
                    <ChevronRight className="w-3.5 h-3.5 text-tracker-textDim" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Footer Info */}
        <div className="m-3 px-3 py-2.5 rounded-lg border border-tracker-border/70 text-xs overflow-hidden">
          <div className="flex items-center gap-2.5">
            <span className="w-5 shrink-0 flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            </span>
            <span
              className={`
                font-medium text-tracker-textMuted whitespace-nowrap transition-all duration-200
                ${isExpanded ? 'opacity-100 translate-x-0 delay-75' : 'opacity-0 -translate-x-2 pointer-events-none'}
              `}
            >
              Fixed-Weight Mode
            </span>
          </div>
          <p
            className={`
              text-xs text-tracker-textMuted mt-1.5 leading-relaxed whitespace-nowrap transition-all duration-200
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
