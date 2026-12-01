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
        bg-tracker-surface border border-tracker-border rounded-xl p-5 transition-colors duration-150
        ${hoverable ? 'hover:border-tracker-textDim/50 hover:bg-tracker-surfaceLight/40 cursor-pointer' : ''}
        ${className}
      `}
    >
      {(title || action || subtitle) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-tracker-border/70">
          <div className="space-y-0.5 min-w-0">
            {title && (
              <h3 className="text-[15px] font-semibold tracking-tight text-tracker-text flex items-center gap-2 leading-snug">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-tracker-textMuted leading-relaxed">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
