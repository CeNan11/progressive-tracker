import React, { useMemo } from 'react';
import { Flame, CheckCircle2, Moon, Target } from 'lucide-react';
import { getLocalDateString } from '../../utils/date';

interface WeekDayItem {
  day: string;
  date: string;
  has_workout: boolean;
  workout_type?: string;
  status?: string;
}

interface WeekStripProps {
  weeklyConsistency?: WeekDayItem[];
  currentStreak: number;
  weeklyGoal?: number;
  onStartToday?: () => void;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getTypeAccent(type?: string): { dot: string; text: string; bg: string } {
  switch ((type || '').toLowerCase()) {
    case 'arms':
      return { dot: 'bg-cyan-400', text: 'text-cyan-300', bg: 'bg-cyan-950/50 border-cyan-500/40' };
    case 'back':
      return { dot: 'bg-violet-400', text: 'text-violet-300', bg: 'bg-violet-950/50 border-violet-500/40' };
    case 'legs':
      return { dot: 'bg-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-950/50 border-emerald-500/40' };
    case 'rest':
      return { dot: 'bg-purple-400', text: 'text-purple-300', bg: 'bg-purple-950/40 border-purple-500/30' };
    default:
      return { dot: 'bg-tracker-accent', text: 'text-tracker-accent', bg: 'bg-tracker-accent/15 border-tracker-accent/40' };
  }
}

export const WeekStrip: React.FC<WeekStripProps> = ({
  weeklyConsistency = [],
  currentStreak,
  weeklyGoal = 4,
}) => {
  const todayStr = getLocalDateString();

  const days = useMemo(() => {
    const map = new Map<string, WeekDayItem>();
    weeklyConsistency.forEach((d) => map.set(d.date, d));

    // Build last 7 days ending today (rolling 7-day strip)
    const result: {
      date: string;
      dayLabel: string;
      dayNum: number;
      isToday: boolean;
      hasWorkout: boolean;
      isRest: boolean;
      workoutType?: string;
    }[] = [];

    const now = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${day}`;
      const match = map.get(dateStr);
      const isRest = (match?.workout_type || '').toLowerCase() === 'rest' || match?.status === 'rest';

      result.push({
        date: dateStr,
        dayLabel: DAY_NAMES[d.getDay()],
        dayNum: d.getDate(),
        isToday: dateStr === todayStr,
        hasWorkout: Boolean(match?.has_workout && !isRest),
        isRest: Boolean(match?.has_workout && isRest),
        workoutType: match?.workout_type,
      });
    }
    return result;
  }, [weeklyConsistency, todayStr]);

  const trainedThisWeek = days.filter((d) => d.hasWorkout).length;
  const goalPct = Math.min(100, Math.round((trainedThisWeek / Math.max(1, weeklyGoal)) * 100));
  const goalHit = trainedThisWeek >= weeklyGoal;

  return (
    <div className="rounded-2xl bg-tracker-surface border border-tracker-border/80 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      {/* Left: 7-day horizontal cells (inspired by openGym & lifttrace) */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 flex-1">
        {days.map((d) => {
          const accent = getTypeAccent(d.workoutType);
          return (
            <div
              key={d.date}
              title={
                d.hasWorkout
                  ? `${d.date} · ${d.workoutType} workout completed`
                  : d.isRest
                    ? `${d.date} · Rest day logged`
                    : `${d.date} · No session`
              }
              className={`
                relative rounded-xl px-1.5 py-2 sm:px-2.5 sm:py-2.5 border text-center transition-all duration-150
                flex flex-col items-center justify-center gap-1
                ${d.hasWorkout
                  ? `${accent.bg}`
                  : d.isRest
                    ? 'bg-purple-950/25 border-purple-700/30'
                    : d.isToday
                      ? 'bg-tracker-surfaceLight/70 border-tracker-accent/70 ring-1 ring-tracker-accent/30'
                      : 'bg-tracker-bg/60 border-tracker-border/50'
                }
              `}
            >
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider leading-none ${
                  d.isToday ? 'text-tracker-accent' : 'text-tracker-textDim'
                }`}
              >
                {d.dayLabel}
              </span>

              <span
                className={`font-display text-sm sm:text-base font-bold font-mono-numbers leading-none ${
                  d.hasWorkout || d.isToday ? 'text-tracker-text' : 'text-tracker-textMuted'
                }`}
              >
                {d.dayNum}
              </span>

              <div className="h-3.5 flex items-center justify-center">
                {d.hasWorkout ? (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className={`w-3 h-3 ${accent.text}`} />
                    <span className={`hidden sm:inline text-[9px] font-bold uppercase tracking-wide ${accent.text} truncate max-w-[44px]`}>
                      {d.workoutType?.slice(0, 4)}
                    </span>
                  </span>
                ) : d.isRest ? (
                  <Moon className="w-3 h-3 text-purple-300/80" />
                ) : d.isToday ? (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-tracker-accent">
                    Today
                  </span>
                ) : (
                  <span className="w-1 h-1 rounded-full bg-tracker-border" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Right: Streak + Weekly Goal Ring Summary (inspired by lifttrace) */}
      <div className="flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-tracker-border/60 lg:pl-5 shrink-0">
        {/* Weekly Goal Pill */}
        <div className="flex items-center gap-2.5">
          <div className="relative w-10 h-10 shrink-0">
            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                className="text-tracker-border/70"
              />
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={`${(goalPct / 100) * 87.96} 87.96`}
                className={goalHit ? 'text-emerald-400' : 'text-tracker-accent'}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold font-mono-numbers text-tracker-text">
              {trainedThisWeek}/{weeklyGoal}
            </span>
          </div>
          <div className="leading-tight">
            <p className="type-kicker text-tracker-textDim flex items-center gap-1">
              <Target className="w-3 h-3 text-tracker-accent" />
              7-Day Pace
            </p>
            <p className={`text-xs font-semibold mt-0.5 ${goalHit ? 'text-emerald-400' : 'text-tracker-text'}`}>
              {goalHit ? 'Weekly goal hit!' : `${weeklyGoal - trainedThisWeek} more to goal`}
            </p>
          </div>
        </div>

        {/* Streak Badge */}
        <div
          className={`
            px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0
            ${currentStreak > 0
              ? 'bg-amber-500/12 border-amber-500/35 text-amber-300'
              : 'bg-tracker-bg/70 border-tracker-border/70 text-tracker-textMuted'
            }
          `}
        >
          <Flame className={`w-4 h-4 ${currentStreak > 0 ? 'text-amber-400' : 'text-tracker-textDim'}`} />
          <div className="leading-tight">
            <p className="font-display text-sm font-bold font-mono-numbers leading-none">
              {currentStreak}d
            </p>
            <p className="text-[10px] text-tracker-textDim uppercase tracking-wider font-semibold mt-0.5">
              Streak
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
