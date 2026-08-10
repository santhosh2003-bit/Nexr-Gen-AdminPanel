import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Receipt,
  Users,
  FolderTree,
  Tags,
  Gift,
  Megaphone,
  ClipboardList,
  Building2,
  MessageSquare,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'All products', icon: Package },
  { to: '/products/new', label: 'Create product', icon: PlusCircle },
  { to: '/orders', label: 'Orders', icon: Receipt },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/brands', label: 'Brands', icon: Tags },
  { to: '/coupons', label: 'Offers & coupons', icon: Gift },
  { to: '/ads', label: 'Advertisements', icon: Megaphone },
  { to: '/requests', label: 'Product requests', icon: ClipboardList },
  { to: '/business', label: 'Business profile', icon: Building2 },
  { to: '/feedback', label: 'Feedback', icon: MessageSquare },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 flex w-64 flex-col border-r border-line bg-white">
        <div className="border-b border-line px-5 py-5">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-sm font-black text-white">GG</div>
            <div>
              <p className="text-sm font-bold leading-tight text-ink">Good &amp; Green</p>
              <p className="text-[11px] text-muted">Admin studio</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-primary text-white' : 'text-ink hover:bg-bg'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line px-4 py-3">
          <p className="truncate text-xs text-muted">{user?.email}</p>
          <button onClick={handleLogout} className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-danger hover:bg-danger/5">
            <LogOut size={16} /> Log out
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="ml-64 flex-1 bg-bg">
        <div className="mx-auto max-w-6xl px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
