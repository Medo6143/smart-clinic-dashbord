import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'neutral',
      size = 'md',
      dot = false,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const variantStyles = {
      success: 'bg-[#e7f9f3] text-secondary border-secondary/20',
      warning: 'bg-[#fff9e6] text-tertiary border-tertiary/20',
      error: 'bg-error-container text-error border-error/20',
      info: 'bg-primary-fixed text-primary border-primary/20',
      neutral: 'bg-surface-container text-on-surface-variant border-outline-variant',
    };

    const sizeStyles = {
      sm: 'text-xs px-2 py-0.5',
      md: 'text-sm px-3 py-1',
      lg: 'text-base px-4 py-1.5',
    };

    return (
      <span
        ref={ref}
        className={`
          inline-flex items-center gap-1.5
          font-label font-medium
          rounded-full
          border
          whitespace-nowrap
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {dot && (
          <span
            className={`
              w-1.5 h-1.5 rounded-full
              ${variant === 'success' ? 'bg-secondary' : ''}
              ${variant === 'warning' ? 'bg-tertiary' : ''}
              ${variant === 'error' ? 'bg-error' : ''}
              ${variant === 'info' ? 'bg-primary' : ''}
              ${variant === 'neutral' ? 'bg-on-surface-variant' : ''}
            `}
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';

// Appointment Status Badge Helper
export interface AppointmentStatusBadgeProps {
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export const AppointmentStatusBadge = ({ status }: AppointmentStatusBadgeProps) => {
  const statusConfig = {
    pending: { variant: 'warning' as const, label: 'قيد الانتظار', labelEn: 'Pending' },
    confirmed: { variant: 'info' as const, label: 'مؤكد', labelEn: 'Confirmed' },
    completed: { variant: 'success' as const, label: 'مكتمل', labelEn: 'Completed' },
    cancelled: { variant: 'error' as const, label: 'ملغي', labelEn: 'Cancelled' },
  };

  const config = statusConfig[status];

  return (
    <Badge variant={config.variant} dot>
      {config.label}
    </Badge>
  );
};

// Priority Badge Helper
export interface PriorityBadgeProps {
  priority: 'normal' | 'urgent' | 'emergency';
}

export const PriorityBadge = ({ priority }: PriorityBadgeProps) => {
  const priorityConfig = {
    normal: { variant: 'neutral' as const, label: 'عادي', labelEn: 'Normal' },
    urgent: { variant: 'warning' as const, label: 'عاجل', labelEn: 'Urgent' },
    emergency: { variant: 'error' as const, label: 'طارئ', labelEn: 'Emergency' },
  };

  const config = priorityConfig[priority];

  return <Badge variant={config.variant}>{config.label}</Badge>;
};
