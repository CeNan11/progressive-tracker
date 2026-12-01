import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'gold' | 'default' | 'success' | 'danger' | 'info';
  size?: 'sm' | 'md';
  className?: string;
  icon?: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  icon,
}) => {
  const variants = {
    gold: 'bg-tracker-surfaceLight text-tracker-text border-tracker-border',
    default: 'bg-tracker-bg text-tracker-textMuted border-tracker-border/80',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    danger: 'bg-red-500/10 text-red-400 border-red-500/25',
    info: 'bg-tracker-surfaceLight text-tracker-textMuted border-tracker-border',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 rounded font-medium leading-4',
    md: 'text-xs px-2.5 py-0.5 rounded-md font-medium leading-4',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 border ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </span>
  );
};
