import React from 'react';
import { useCountUp } from '../../hooks/useCountUp';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  trend?: {
    positive?: boolean;
    text: string;
  };
  animate?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  trend,
  animate = false,
}) => {
  const isNumeric = typeof value === 'number';
  const animated = useCountUp(isNumeric && animate ? (value as number) : 0, 500, isNumeric && animate);
  const displayValue = isNumeric && animate ? animated.toLocaleString() : value;

  return (
    <div className="bg-tracker-surface border border-tracker-border rounded-xl p-4 space-y-1">
      <p className="text-xs text-tracker-textMuted truncate">{label}</p>
      <p className="text-xl sm:text-2xl font-semibold text-tracker-text font-mono-numbers leading-tight tracking-tight truncate">
        {displayValue}
      </p>
      {(subtext || trend) && (
        <div className="flex flex-wrap items-center gap-x-2 text-xs">
          {trend && (
            <span className={trend.positive ? 'text-emerald-400 font-medium' : 'text-tracker-textMuted'}>
              {trend.text}
            </span>
          )}
          {subtext && <span className="text-tracker-textDim truncate">{subtext}</span>}
        </div>
      )}
    </div>
  );
};
