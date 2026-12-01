import React from 'react';
import { Trophy, TrendingUp, Flame } from 'lucide-react';
import { Exercise } from '../../types';
import { useTheme } from '../../context/ThemeContext';

interface PRCardProps {
  exercise: Exercise;
  onClick?: () => void;
}

/**
 * Generates a compact sparkline SVG path from an exercise's last performance sets
 * (inspired by wingfit's sparkline-backed PR showcase cards).
 */
const MiniSetSparkline: React.FC<{ sets?: { set_number: number; repetitions: number }[]; accent: string }> = ({
  sets,
  accent,
}) => {
  if (!sets || sets.length < 2) return null;

  const values = sets.map((s) => s.repetitions);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 68;
  const h = 24;
  const pad = 3;

  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPoint = points[points.length - 1].split(',');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0 opacity-85">
      <polyline
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(' ')}
      />
      <circle cx={lastPoint[0]} cy={lastPoint[1]} r="2.5" fill={accent} />
    </svg>
  );
};

export const PRCard: React.FC<PRCardProps> = ({ exercise, onClick }) => {
  const { colors } = useTheme();
  const pr = exercise.personal_record_reps || 0;
  const lastReps = exercise.last_performance?.total_reps ?? null;
  const isAtPR = pr > 0 && lastReps !== null && lastReps >= pr;
  const gapToPR = pr > 0 && lastReps !== null && lastReps < pr ? pr - lastReps : null;

  return (
    <div
      onClick={onClick}
      className={`
        relative overflow-hidden rounded-2xl p-4
        bg-tracker-surface/75 border border-tracker-border/70
        backdrop-blur-sm
        transition-all duration-200 ease-out
        hover:border-tracker-accent/55 hover:bg-tracker-surfaceLight/60 hover:-translate-y-0.5
        ${onClick ? 'cursor-pointer' : ''}
        group
      `}
    >
      {/* Subtle glow overlay */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
        style={{
          background: `radial-gradient(ellipse at top left, ${colors.accent}14 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 space-y-2.5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="type-kicker text-tracker-textDim truncate">
              {exercise.muscle_group}
            </p>
            <p className="font-display text-sm font-semibold text-tracker-text leading-tight truncate mt-0.5">
              {exercise.name}
            </p>
          </div>
          <div className="shrink-0 p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
          </div>
        </div>

        {/* PR Value + Inline Set Sparkline */}
        <div className="flex items-end justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-tracker-text font-mono-numbers leading-none">
              {pr > 0 ? pr : '—'}
            </span>
            <span className="text-[11px] text-tracker-textMuted font-semibold">
              reps PR
            </span>
          </div>

          <MiniSetSparkline
            sets={exercise.last_performance?.sets}
            accent={isAtPR ? '#10B981' : colors.accent}
          />
        </div>

        {/* Footer: Weight + Momentum Pill */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-tracker-border/45">
          <span className="text-[11px] text-tracker-textDim font-mono-numbers">
            @ {exercise.last_performance?.weight_used ?? exercise.default_weight} kg
          </span>

          {isAtPR ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-400">
              <TrendingUp className="w-3 h-3" /> Peak PR
            </span>
          ) : gapToPR !== null ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/30 text-[10px] font-bold text-amber-300 font-mono-numbers">
              <Flame className="w-3 h-3 text-amber-400" /> {gapToPR} to PR
            </span>
          ) : null}
        </div>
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
