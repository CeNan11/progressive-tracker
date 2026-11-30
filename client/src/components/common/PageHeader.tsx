import React from 'react';

interface PageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

/**
 * Consistent page-level heading block with constrained reading measure.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  description,
  icon,
  action,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div className="space-y-1.5 max-w-2xl">
        {kicker && (
          <p className="type-kicker text-tracker-accent">{kicker}</p>
        )}
        <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-tracker-text leading-tight flex items-center gap-2.5">
          {icon && <span className="text-tracker-accent shrink-0">{icon}</span>}
          <span>{title}</span>
        </h1>
        {description && (
          <p className="text-sm text-tracker-textMuted leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
};
