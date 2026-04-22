interface LoadingSkeletonProps {
  variant?: 'text' | 'card' | 'avatar' | 'table' | 'stat';
  lines?: number;
  className?: string;
}

function SkeletonPulse({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-surface-container-low rounded-xl ${className}`} />;
}

export function LoadingSkeleton({ variant = 'text', lines = 3, className = '' }: LoadingSkeletonProps) {
  switch (variant) {
    case 'avatar':
      return (
        <div className={`flex items-center gap-4 ${className}`}>
          <SkeletonPulse className="w-12 h-12 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonPulse className="h-4 w-3/4" />
            <SkeletonPulse className="h-3 w-1/2" />
          </div>
        </div>
      );

    case 'card':
      return (
        <div className={`bg-surface-container-lowest rounded-2xl p-6 editorial-shadow space-y-4 ${className}`}>
          <SkeletonPulse className="h-5 w-2/5" />
          <SkeletonPulse className="h-8 w-1/3" />
          <SkeletonPulse className="h-3 w-3/4" />
        </div>
      );

    case 'stat':
      return (
        <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 ${className}`}>
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-surface-container-lowest rounded-2xl p-6 editorial-shadow space-y-3">
              <SkeletonPulse className="h-4 w-1/2" />
              <SkeletonPulse className="h-8 w-2/3" />
              <SkeletonPulse className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      );

    case 'table':
      return (
        <div className={`space-y-3 ${className}`}>
          <SkeletonPulse className="h-12 w-full" />
          {[...Array(lines)].map((_, i) => (
            <SkeletonPulse key={i} className="h-16 w-full" />
          ))}
        </div>
      );

    default:
      return (
        <div className={`space-y-3 ${className}`}>
          {[...Array(lines)].map((_, i) => (
            <SkeletonPulse key={i} className={`h-4 ${i === lines - 1 ? 'w-3/5' : 'w-full'}`} />
          ))}
        </div>
      );
  }
}
