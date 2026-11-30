import React from 'react';
import { Dumbbell, Moon, ChevronRight, Flame, Clock } from 'lucide-react';
import { DashboardTemplateSummary } from '../../types';
import { formatDaysAgo } from '../../utils/date';
import { useTheme } from '../../context/ThemeContext';

interface WorkoutLaunchCardProps {
  template: DashboardTemplateSummary;
  isNext?: boolean;
  isToday?: boolean;
  onStart: (templateId: number, workoutType: string) => void;
}

const TEMPLATE_COLORS: Record<string, { text: string; bg: string; border: string; glow: string; icon: string }> = {
  arms: {
    text: 'text-cyan-300',
    bg: 'bg-cyan-950/40',
    border: 'border-cyan-700/40',
    glow: 'rgba(34,211,238,0.08)',
    icon: 'text-cyan-400',
  },
  back: {
    text: 'text-violet-300',
    bg: 'bg-violet-950/40',
    border: 'border-violet-700/40',
    glow: 'rgba(139,92,246,0.08)',
    icon: 'text-violet-400',
  },
  legs: {
    text: 'text-emerald-300',
    bg: 'bg-emerald-950/40',
    border: 'border-emerald-700/40',
    glow: 'rgba(16,185,129,0.08)',
    icon: 'text-emerald-400',
  },
};

function getTemplateColors(name: string) {
  const key = name.toLowerCase();
  return TEMPLATE_COLORS[key] || {
    text: 'text-tracker-accent',
    bg: 'bg-tracker-surfaceLight/40',
    border: 'border-tracker-accent/30',
    glow: 'rgba(255,255,255,0.04)',
    icon: 'text-tracker-accent',
  };
}

export const WorkoutLaunchCard: React.FC<WorkoutLaunchCardProps> = ({
  template,
  isNext,
  isToday,
  onStart,
}) => {
  const { colors } = useTheme();
  const tc = getTemplateColors(template.name);

  return (
    <button
      onClick={() => onStart(template.id, template.name)}
      className={`
        relative w-full text-left rounded-2xl p-5 border
        bg-tracker-surface/80 ${tc.border}
        backdrop-blur-sm
        transition-all duration-200 ease-out group
        hover:scale-[1.02] hover:border-opacity-80 hover:shadow-lg
        active:scale-[0.99]
        overflow-hidden
      `}
      style={{ boxShadow: `0 0 0 0 ${tc.glow}` }}
    >
      {/* Background glow on hover */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at top left, ${tc.glow} 0%, transparent 70%)` }}
      />

      {/* Today / Next badge */}
      {(isToday || isNext) && (
        <div className={`
          absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide
          ${isToday
            ? 'bg-tracker-accent/20 border border-tracker-accent/40 text-tracker-accent'
            : 'bg-tracker-surfaceLight border border-tracker-border text-tracker-textMuted'}
        `}>
          {isToday ? <Flame className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
          {isToday ? "Today's Pick" : 'Up Next'}
        </div>
      )}

      <div className="relative z-10 flex items-center gap-4">
        {/* Icon block */}
        <div className={`
          p-3 rounded-xl border ${tc.bg} ${tc.border} shrink-0
          transition-transform duration-200 group-hover:scale-110
        `}>
          <Dumbbell className={`w-6 h-6 ${tc.icon}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className={`font-display text-base font-bold ${tc.text} leading-tight`}>
            {template.name}
          </p>
          {template.description && (
            <p className="text-xs text-tracker-textMuted mt-0.5 truncate">
              {template.description}
            </p>
          )}
          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-tracker-textDim font-mono-numbers">
            {template.last_performed_date ? (
              <>
                <span>Last: {formatDaysAgo(template.last_performed_date)}</span>
                {template.last_total_reps && (
                  <span className="text-tracker-textMuted font-semibold">
                    {template.last_total_reps} reps
                  </span>
                )}
              </>
            ) : (
              <span className="text-tracker-textDim italic">Not trained yet</span>
            )}
          </div>
        </div>

        {/* Arrow */}
        <ChevronRight className="w-5 h-5 text-tracker-textDim group-hover:text-tracker-accent group-hover:translate-x-1 transition-all duration-200 shrink-0" />
      </div>
    </button>
  );
};

interface WorkoutSelectorProps {
  templates: DashboardTemplateSummary[];
  todayWorkoutType?: string;
  onStart: (templateId: number, workoutType: string) => void;
}

export const WorkoutSelector: React.FC<WorkoutSelectorProps> = ({
  templates,
  todayWorkoutType,
  onStart,
}) => {
  if (templates.length === 0) {
    return (
      <div className="py-8 text-center text-tracker-textMuted">
        <Moon className="w-8 h-8 mx-auto mb-2 text-tracker-accent/30" />
        <p className="text-sm">No workout templates configured yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {templates.map((tpl, i) => {
        const isToday = todayWorkoutType
          ? tpl.name.toLowerCase() === todayWorkoutType.toLowerCase()
          : i === 0;
        return (
          <WorkoutLaunchCard
            key={tpl.id}
            template={tpl}
            isToday={isToday}
            onStart={onStart}
          />
        );
      })}
    </div>
  );
};
