import type { HTMLAttributes } from 'react';

export interface PageContainerProps extends HTMLAttributes<HTMLDivElement> {
  maxWidth?: 'full' | 'xl' | '2xl' | '4xl' | '6xl' | '7xl';
}

export const PageContainer = ({
  maxWidth = '7xl',
  className = '',
  children,
  ...props
}: PageContainerProps) => {
  const maxWidthStyles = {
    full: 'max-w-full',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
  };

  return (
    <div
      className={`w-full ${maxWidthStyles[maxWidth]} mx-auto px-8 py-6 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
