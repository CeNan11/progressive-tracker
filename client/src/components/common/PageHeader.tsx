import React from 'react';

interface PageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  action,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-tracker-border/80">
      <div className="space-y-1 max-w-2xl">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-tracker-text leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-[13px] text-tracker-textMuted leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
};
