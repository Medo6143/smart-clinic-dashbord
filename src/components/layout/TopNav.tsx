export interface TopNavProps {
  title?: string;
  breadcrumbs?: Array<{
    label: string;
    path?: string;
  }>;
  actions?: React.ReactNode;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
}

export const TopNav = ({
  title,
  breadcrumbs,
  actions,
  showSearch = false,
  onSearch,
}: TopNavProps) => {
  return (
    <div className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30">
      <div className="px-8 py-4">
        <div className="flex items-center justify-between gap-6">
          <div className="flex-1 min-w-0">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav className="flex items-center gap-2 text-sm mb-2">
                {breadcrumbs.map((crumb, index) => (
                  <div key={index} className="flex items-center gap-2">
                    {index > 0 && (
                      <span className="material-symbols-outlined text-xs text-on-surface-variant">
                        chevron_left
                      </span>
                    )}
                    {crumb.path ? (
                      <a
                        href={crumb.path}
                        className="text-on-surface-variant hover:text-primary transition-colors"
                      >
                        {crumb.label}
                      </a>
                    ) : (
                      <span className="text-on-surface font-medium">
                        {crumb.label}
                      </span>
                    )}
                  </div>
                ))}
              </nav>
            )}

            {title && (
              <h1 className="text-2xl font-headline font-bold text-on-surface truncate">
                {title}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {showSearch && (
              <div className="relative">
                <input
                  type="search"
                  placeholder="بحث..."
                  className="
                    w-64 px-4 py-2 pe-10
                    bg-surface-container
                    border border-outline-variant
                    rounded-xl
                    text-sm
                    focus:outline-none focus:ring-2 focus:ring-primary
                  "
                  onChange={(e) => onSearch?.(e.target.value)}
                />
                <span className="material-symbols-outlined absolute end-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
                  search
                </span>
              </div>
            )}

            {actions}
          </div>
        </div>
      </div>
    </div>
  );
};
