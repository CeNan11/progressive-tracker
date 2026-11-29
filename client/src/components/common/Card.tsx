import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  onClick?: () => void;
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  title,
  subtitle,
  action,
  onClick,
  hoverable = false,
}) => {
  return (
    <div
      onClick={onClick}
      className={`
        bg-tracker-surface border border-tracker-border rounded-2xl p-5 sm:p-6 shadow-sm transition-all duration-200 ease-out
        ${hoverable ? 'hover:-translate-y-0.5 hover:border-tracker-accent/50 hover:bg-tracker-surfaceLight/50 hover:shadow-lg hover:shadow-tracker-accent/10 cursor-pointer' : ''}
        ${className}
      `}
    >
      {(title || action || subtitle) && (
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5 pb-3.5 border-b border-tracker-border/60">
          <div className="space-y-1 max-w-2xl">
            {title && (
              <h3 className="font-display text-base sm:text-lg font-semibold tracking-tight text-tracker-text flex items-center gap-2 leading-snug">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-[13px] text-tracker-textMuted leading-relaxed">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
