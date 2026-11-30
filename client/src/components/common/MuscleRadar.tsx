import React from 'react';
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

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const { subject, value } = payload[0].payload;
  return (
    <div className="bg-tracker-surface border border-tracker-border rounded-xl px-3 py-2 text-xs shadow-lg">
      <p className="font-bold text-tracker-text">{subject}</p>
      <p className="text-tracker-accent font-mono-numbers">{value} sessions</p>
    </div>
  );
};

export const MuscleRadar: React.FC<MuscleRadarProps> = ({ exerciseSnapshots }) => {
  const { colors } = useTheme();

  const volumeMap: Record<string, number> = {};
  exerciseSnapshots.forEach((ex) => {
    const mg = ex.muscle_group;
    volumeMap[mg] = (volumeMap[mg] || 0) + (ex.times_performed || 1);
  });

  const radarData = ALL_MUSCLE_GROUPS.map((mg) => ({
    subject: mg,
    value: volumeMap[mg] || 0,
    fullMark: Math.max(...Object.values(volumeMap), 1),
  }));

  const hasAnyData = radarData.some((d) => d.value > 0);

  if (!hasAnyData) {
    return (
      <div className="h-48 flex items-center justify-center text-tracker-textMuted text-sm">
        No muscle group data yet — log some workouts first.
      </div>
    );
  }

  return (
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
          fillOpacity={0.18}
          strokeWidth={2}
          dot={{ fill: colors.accent, r: 3, strokeWidth: 0 }}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
};
