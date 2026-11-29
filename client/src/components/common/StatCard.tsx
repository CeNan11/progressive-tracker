import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  trend?: {
    positive?: boolean;
    text: string;
  };
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon,
  trend,
}) => {
  return (
    <div className="group bg-tracker-surface border border-tracker-border rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-tracker-accent/50 hover:bg-tracker-surfaceLight/40 hover:shadow-lg hover:shadow-tracker-accent/10">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="type-kicker text-tracker-textDim truncate">
          {label}
        </p>
        <p className="font-display text-xl sm:text-2xl font-bold text-tracker-text font-mono-numbers leading-none tracking-tight truncate">
          {value}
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
