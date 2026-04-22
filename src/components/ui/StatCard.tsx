import { Card } from './Card';

export interface StatCardProps {
  title: string;
  value: string | number;
  change?: {
    value: number;
    trend: 'up' | 'down';
  };
  icon?: string; // Material icon name
  iconColor?: 'primary' | 'secondary' | 'tertiary' | 'error';
  description?: string;
}

export const StatCard = ({
  title,
  value,
  change,
  icon,
  iconColor = 'primary',
  description,
}: StatCardProps) => {
  const iconColorStyles = {
    primary: 'bg-primary-fixed text-primary',
    secondary: 'bg-secondary-fixed text-secondary',
    tertiary: 'bg-tertiary-fixed text-tertiary',
    error: 'bg-error-container text-error',
  };

  return (
    <Card padding="lg" hover>
      <div className="flex items-start gap-4">
        {icon && (
          <div
            className={`
              w-12 h-12 rounded-xl
              flex items-center justify-center
              ${iconColorStyles[iconColor]}
            `}
          >
            <span className="material-symbols-outlined text-2xl">{icon}</span>
          </div>
        )}

        <div className="flex-1">
          <p className="text-sm font-label text-on-surface-variant mb-1">
            {title}
          </p>
          <p className="text-3xl font-headline font-bold text-on-surface">
            {value}
          </p>

          <div className="flex items-center gap-3 mt-2">
            {change && (
              <div
                className={`
                  flex items-center gap-1 text-sm font-medium
                  ${change.trend === 'up' ? 'text-secondary' : 'text-error'}
                `}
              >
                <span className="material-symbols-outlined text-base">
                  {change.trend === 'up' ? 'trending_up' : 'trending_down'}
                </span>
                <span>{Math.abs(change.value)}%</span>
              </div>
            )}
            {description && (
              <p className="text-sm text-on-surface-variant">{description}</p>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};
