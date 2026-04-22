import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  status?: 'online' | 'offline' | 'busy' | 'away';
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  (
    {
      src,
      alt,
      name = '',
      size = 'md',
      status,
      className = '',
      ...props
    },
    ref
  ) => {
    const sizeStyles = {
      xs: 'w-6 h-6 text-xs',
      sm: 'w-8 h-8 text-sm',
      md: 'w-10 h-10 text-base',
      lg: 'w-12 h-12 text-lg',
      xl: 'w-16 h-16 text-xl',
      '2xl': 'w-20 h-20 text-2xl',
    };

    const statusIndicatorSizes = {
      xs: 'w-1.5 h-1.5',
      sm: 'w-2 h-2',
      md: 'w-2.5 h-2.5',
      lg: 'w-3 h-3',
      xl: 'w-4 h-4',
      '2xl': 'w-5 h-5',
    };

    const statusColors = {
      online: 'bg-secondary',
      offline: 'bg-on-surface-variant',
      busy: 'bg-error',
      away: 'bg-tertiary',
    };

    // Get initials from name
    const getInitials = (name: string) => {
      const parts = name.trim().split(' ');
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    };

    return (
      <div
        ref={ref}
        className={`relative inline-flex shrink-0 ${className}`}
        {...props}
      >
        <div
          className={`
            ${sizeStyles[size]}
            rounded-full
            overflow-hidden
            bg-surface-container
            flex items-center justify-center
            font-label font-medium
            text-on-surface
            ring-2 ring-surface-container-lowest
          `}
        >
          {src ? (
            <img
              src={src}
              alt={alt || name}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{getInitials(name)}</span>
          )}
        </div>

        {status && (
          <span
            className={`
              absolute bottom-0 end-0
              ${statusIndicatorSizes[size]}
              ${statusColors[status]}
              rounded-full
              ring-2 ring-surface-container-lowest
            `}
          />
        )}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';

// Avatar Group Component
export interface AvatarGroupProps {
  avatars: Array<{
    src?: string;
    name: string;
    alt?: string;
  }>;
  max?: number;
  size?: AvatarProps['size'];
}

export const AvatarGroup = ({ avatars, max = 3, size = 'md' }: AvatarGroupProps) => {
  const displayAvatars = avatars.slice(0, max);
  const remaining = avatars.length - max;

  return (
    <div className="flex items-center -space-x-2 rtl:space-x-reverse">
      {displayAvatars.map((avatar, index) => (
        <Avatar
          key={index}
          src={avatar.src}
          name={avatar.name}
          alt={avatar.alt}
          size={size}
          className="ring-2 ring-surface-container-lowest"
        />
      ))}
      {remaining > 0 && (
        <div
          className={`
            ${size === 'xs' ? 'w-6 h-6 text-xs' : ''}
            ${size === 'sm' ? 'w-8 h-8 text-sm' : ''}
            ${size === 'md' ? 'w-10 h-10 text-base' : ''}
            ${size === 'lg' ? 'w-12 h-12 text-lg' : ''}
            ${size === 'xl' ? 'w-16 h-16 text-xl' : ''}
            ${size === '2xl' ? 'w-20 h-20 text-2xl' : ''}
            rounded-full
            bg-surface-container
            flex items-center justify-center
            font-label font-medium
            text-on-surface
            ring-2 ring-surface-container-lowest
          `}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
};
