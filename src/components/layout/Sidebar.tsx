import { Link, useLocation } from 'react-router-dom';
import { Avatar } from '@/components/ui';

export interface NavItem {
  label: string;
  icon: string;
  path: string;
  badge?: number;
}

export interface SidebarProps {
  user: {
    name: string;
    role: string;
    avatar?: string;
  };
  navItems: NavItem[];
  onLogout?: () => void;
}

export const Sidebar = ({ user, navItems, onLogout }: SidebarProps) => {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <aside className="h-screen w-72 fixed top-0 end-0 bg-surface-container-low border-s border-outline-variant/15 flex flex-col py-8 z-40">
      {/* Logo */}
      <div className="px-8 mb-8">
        <h1 className="text-xl font-black text-primary">Smart Clinic</h1>
      </div>

      {/* User Profile */}
      <div className="px-6 mb-8">
        <div className="flex items-center gap-3 p-3 bg-surface-container-lowest/50 rounded-xl">
          <Avatar
            src={user.avatar}
            name={user.name}
            size="md"
            status="online"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-on-surface truncate">
              {user.name}
            </p>
            <p className="text-xs text-on-surface-variant truncate">
              {user.role}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 overflow-y-auto">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.path}>
              <Link
                to={item.path}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl
                  font-label text-sm font-medium
                  transition-all duration-200
                  ${
                    isActive(item.path)
                      ? 'bg-primary-fixed text-primary shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }
                `}
              >
                <span className="material-symbols-outlined text-xl">
                  {item.icon}
                </span>
                <span className="flex-1">{item.label}</span>
                {item.badge && item.badge > 0 && (
                  <span className="px-2 py-0.5 bg-error text-on-error text-xs font-bold rounded-full min-w-[20px] text-center">
                    {item.badge}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Logout Button */}
      {onLogout && (
        <div className="px-4 pt-4 border-t border-outline-variant">
          <button
            onClick={onLogout}
            className="
              w-full flex items-center gap-3 px-4 py-3 rounded-xl
              text-error hover:bg-error-container/20
              font-label text-sm font-medium
              transition-all duration-200
            "
          >
            <span className="material-symbols-outlined text-xl">logout</span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      )}
    </aside>
  );
};
