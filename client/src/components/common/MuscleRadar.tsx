import React, { useState } from 'react';
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { MuscleGroup } from '../../types';

interface MuscleRadarProps {
  exerciseSnapshots: {
    muscle_group: MuscleGroup;
    times_performed?: number;
    last_performance?: { total_reps: number } | null;
  }[];
}

const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  'Biceps',
  'Triceps',
  'Shoulders',
  'Back',
  'Chest',
  'Legs',
  'Forearms',
];

const MUSCLE_BAR_COLORS: Record<string, string> = {
  Biceps: 'bg-cyan-400',
  Triceps: 'bg-sky-400',
  Shoulders: 'bg-indigo-400',
  Back: 'bg-violet-400',
  Legs: 'bg-emerald-400',
  Chest: 'bg-amber-400',
  Forearms: 'bg-teal-400',
  Other: 'bg-slate-400',
};

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const { subject, value } = payload[0].payload;
  return (
    <div className="bg-tracker-surface border border-tracker-border rounded-xl px-3 py-2 text-xs shadow-lg">
      <p className="font-bold text-tracker-text">{subject}</p>
      <p className="text-tracker-accent font-mono-numbers">{value} logged sessions</p>
    </div>
  );
};

export const MuscleRadar: React.FC<MuscleRadarProps> = ({ exerciseSnapshots }) => {
  const { colors } = useTheme();
  const [viewMode, setViewMode] = useState<'bars' | 'radar'>('bars');

  const volumeMap: Record<string, number> = {};
  const repMap: Record<string, number> = {};
  exerciseSnapshots.forEach((ex) => {
    const mg = ex.muscle_group;
    const count = ex.times_performed || 0;
    volumeMap[mg] = (volumeMap[mg] || 0) + count;
    if (ex.last_performance?.total_reps) {
      repMap[mg] = (repMap[mg] || 0) + ex.last_performance.total_reps;
    }
  });

  const totalSessions = Object.values(volumeMap).reduce((sum, n) => sum + n, 0);
  const maxVal = Math.max(...Object.values(volumeMap), 1);

  const radarData = ALL_MUSCLE_GROUPS.map((mg) => ({
    subject: mg,
    value: volumeMap[mg] || 0,
    fullMark: maxVal,
  }));

  const sortedBreakdown = ALL_MUSCLE_GROUPS
    .map((mg) => ({
      muscle: mg,
      sessions: volumeMap[mg] || 0,
      lastReps: repMap[mg] || 0,
      pct: totalSessions > 0 ? Math.round(((volumeMap[mg] || 0) / totalSessions) * 100) : 0,
    }))
    .filter((item) => item.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions);

  const hasAnyData = totalSessions > 0;

  if (!hasAnyData) {
    return (
      <div className="h-52 flex flex-col items-center justify-center text-center text-tracker-textMuted text-sm px-4">
        <p className="font-medium text-tracker-text">No muscle volume logged yet</p>
        <p className="text-xs text-tracker-textDim mt-1">
          Complete a session to unlock your muscle balance breakdown.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mode Switcher (inspired by lyftr's Muscle Balance breakdown + radar) */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-tracker-textDim font-mono-numbers">
          {totalSessions} total exercise logs
        </span>
        <div className="inline-flex items-center bg-tracker-bg p-0.5 rounded-lg border border-tracker-border/70">
          <button
            type="button"
            onClick={() => setViewMode('bars')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              viewMode === 'bars'
                ? 'bg-tracker-accent text-tracker-accentText font-bold'
                : 'text-tracker-textMuted hover:text-tracker-text'
            }`}
          >
            Balance
          </button>
          <button
            type="button"
            onClick={() => setViewMode('radar')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              viewMode === 'radar'
                ? 'bg-tracker-accent text-tracker-accentText font-bold'
                : 'text-tracker-textMuted hover:text-tracker-text'
            }`}
          >
            Radar
          </button>
        </div>
      </div>

      {viewMode === 'bars' ? (
        <div className="space-y-2.5 pt-1">
          {sortedBreakdown.map((item) => {
            const barWidth = Math.max(8, Math.round((item.sessions / maxVal) * 100));
            const barColor = MUSCLE_BAR_COLORS[item.muscle] || 'bg-tracker-accent';
            return (
              <div key={item.muscle} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-tracker-text flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${barColor}`} />
                    {item.muscle}
                  </span>
                  <span className="font-mono-numbers text-tracker-textMuted">
                    <strong className="text-tracker-text">{item.sessions}</strong> logs ·{' '}
                    <span className="text-tracker-accent font-semibold">{item.pct}%</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-tracker-bg border border-tracker-border/50 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColor} transition-all duration-500 ease-out`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
            <PolarGrid stroke={colors.border} strokeOpacity={0.6} />
            <PolarAngleAxis
              dataKey="subject"
              tick={{
                fill: colors.textMuted,
                fontSize: 11,
                fontWeight: 600,
              }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Radar
              name="Volume"
              dataKey="value"
              stroke={colors.accent}
              fill={colors.accent}
              fillOpacity={0.2}
              strokeWidth={2}
              dot={{ fill: colors.accent, r: 3, strokeWidth: 0 }}
            />
          </RadarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};
