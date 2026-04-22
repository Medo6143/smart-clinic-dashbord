import React, { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      leftIcon,
      rightIcon,
      className = '',
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles = 'inline-flex items-center justify-center gap-2 font-label font-medium rounded-full transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2';

    const variantStyles = {
      primary: 'bg-primary-container hover:bg-primary text-on-primary shadow-sm hover:shadow-md hover:-translate-y-0.5 focus:ring-primary',
      secondary: 'bg-secondary-container hover:bg-secondary text-on-secondary shadow-sm hover:shadow-md hover:-translate-y-0.5 focus:ring-secondary',
      outline: 'border border-outline bg-transparent hover:bg-surface-container-low text-on-surface focus:ring-primary',
      ghost: 'hover:bg-surface-container-low text-on-surface focus:ring-primary',
      danger: 'bg-error-container hover:bg-error text-on-error shadow-sm hover:shadow-md hover:-translate-y-0.5 focus:ring-error',
    };

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-sm h-8',
      md: 'px-6 py-2.5 text-base h-10',
      lg: 'px-8 py-3 text-lg h-12',
    };

    const widthStyles = fullWidth ? 'w-full' : '';

    return (
      <button
        ref={ref}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${widthStyles} ${className}`}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <span className="material-symbols-outlined animate-spin">
            progress_activity
          </span>
        )}
        {!loading && leftIcon && leftIcon}
        {children}
        {!loading && rightIcon && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
