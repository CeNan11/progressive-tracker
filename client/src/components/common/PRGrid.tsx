import React from 'react';
import { Trophy, TrendingUp } from 'lucide-react';
import { Exercise } from '../../types';
import { useTheme } from '../../context/ThemeContext';

interface PRCardProps {
  exercise: Exercise;
  onClick?: () => void;
}

export const PRCard: React.FC<PRCardProps> = ({ exercise, onClick }) => {
  const { colors } = useTheme();
  const pr = exercise.personal_record_reps || 0;
  const lastReps = exercise.last_performance?.total_reps;
  const delta = pr > 0 && lastReps ? lastReps - (exercise.last_performance?.sets?.[0]?.repetitions ?? 0) : null;
  const improvePct =
    pr > 0 && exercise.last_performance?.total_reps && exercise.last_performance.total_reps < pr
      ? Math.round(((pr - exercise.last_performance.total_reps) / exercise.last_performance.total_reps) * 100)
      : null;

  return (
    <div
      onClick={onClick}
      className={`
        relative overflow-hidden rounded-2xl p-4
        bg-tracker-surface/70 border border-tracker-border/60
        backdrop-blur-sm
        transition-all duration-200 ease-out
        hover:border-tracker-accent/50 hover:bg-tracker-surfaceLight/60 hover:scale-[1.02]
        ${onClick ? 'cursor-pointer' : ''}
        group
      `}
    >
      {/* Subtle glow overlay */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
        style={{
          background: `radial-gradient(ellipse at top left, ${colors.accent}10 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 space-y-2">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-tracker-textDim uppercase tracking-wide truncate">
              {exercise.muscle_group}
            </p>
            <p className="text-sm font-bold text-tracker-text leading-tight truncate mt-0.5">
              {exercise.name}
            </p>
          </div>
          <div className="shrink-0 p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
          </div>
        </div>

        {/* PR Value */}
        <div className="flex items-end gap-2">
          <span className="font-display text-2xl font-extrabold text-tracker-text font-mono-numbers leading-none">
            {pr > 0 ? pr : '—'}
          </span>
          <span className="text-xs text-tracker-textMuted mb-0.5 font-semibold">
            reps PR
          </span>
        </div>

        {/* Delta badge */}
        {improvePct !== null && improvePct > 0 && (
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30">
            <TrendingUp className="w-3 h-3 text-emerald-400" />
            <span className="text-[10px] font-bold text-emerald-400">
              +{improvePct}% from last
            </span>
          </div>
        )}

        {/* Weight */}
        {exercise.default_weight > 0 && (
          <p className="text-[11px] text-tracker-textDim font-mono-numbers">
            @ {exercise.default_weight} kg
          </p>
        )}
      </div>
    </div>
  );
};

interface PRGridProps {
  exercises: Exercise[];
  onExerciseClick?: (exerciseId: number) => void;
  maxShow?: number;
}

export const PRGrid: React.FC<PRGridProps> = ({
  exercises,
  onExerciseClick,
  maxShow = 6,
}) => {
  const withPRs = exercises
    .filter((ex) => (ex.personal_record_reps || 0) > 0)
    .sort((a, b) => (b.personal_record_reps || 0) - (a.personal_record_reps || 0))
    .slice(0, maxShow);

  if (withPRs.length === 0) {
    return (
      <div className="py-8 text-center text-tracker-textMuted">
        <Trophy className="w-8 h-8 text-tracker-accent/30 mx-auto mb-2" />
        <p className="text-sm">No personal records yet — start logging workouts!</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {withPRs.map((ex) => (
        <PRCard
          key={ex.id}
          exercise={ex}
          onClick={onExerciseClick ? () => onExerciseClick(ex.id) : undefined}
        />
      ))}
    </div>
  );
};
