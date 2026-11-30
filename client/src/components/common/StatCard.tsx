import React from 'react';
import { useCountUp } from '../../hooks/useCountUp';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  trend?: {
    positive?: boolean;
    text: string;
  };
  /** If true and value is a number, animates count-up on mount */
  animate?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon,
  trend,
  animate = true,
}) => {
  const isNumeric = typeof value === 'number';
  const animated = useCountUp(isNumeric && animate ? (value as number) : 0, 900, isNumeric && animate);
  const displayValue = isNumeric && animate ? animated.toLocaleString() : value;

  return (
    <div className="group bg-tracker-surface border border-tracker-border/80 rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-all duration-150 ease-out hover:border-tracker-accent/45 hover:bg-tracker-surfaceLight/40">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="type-kicker text-tracker-textDim truncate">
          {label}
        </p>
        <p className="font-display text-xl sm:text-2xl font-semibold text-tracker-text font-mono-numbers leading-none tracking-tight truncate">
          {displayValue}
        </p>
        {(subtext || trend) && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-xs leading-snug">
            {trend && (
              <span className={trend.positive ? 'text-emerald-400 font-medium' : 'text-tracker-textMuted'}>
                {trend.text}
              </span>
            )}
            {subtext && <span className="text-tracker-textMuted truncate">{subtext}</span>}
          </div>
        )}
      </div>
      <div className="p-2.5 rounded-xl bg-tracker-surfaceLight border border-tracker-border/80 text-tracker-accent shrink-0 transition-all duration-200 group-hover:scale-105 group-hover:border-tracker-accent/40 group-hover:bg-tracker-accent/15">
        {icon}
      </div>
    </div>
  );
};
