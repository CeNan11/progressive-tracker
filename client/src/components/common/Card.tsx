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
        surface-card rounded-2xl p-5 sm:p-6 transition-all duration-150
        ${hoverable ? 'hover:-translate-y-[1px] hover:border-white/15 cursor-pointer' : ''}
        ${className}
      `}
    >
      {(title || action || subtitle) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3.5 border-b border-white/[0.06]">
          <div className="space-y-0.5 min-w-0">
            {title && (
              <h3 className="font-display text-[15px] font-bold tracking-tight text-tracker-text flex items-center gap-2 leading-snug">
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
