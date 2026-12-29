import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BarChartIcon,
  CreditCardIcon,
  LayersIcon,
  LockIcon,
  ReceiptIcon,
} from './Icons.jsx';
import './AppLayout.css';

const NAV_ITEMS = [
  { to: '/pos', label: 'Kasir', shortLabel: 'Kasir', icon: CreditCardIcon, adminOnly: false },
  { to: '/products', label: 'Produk & Stok', shortLabel: 'Produk', icon: LayersIcon, adminOnly: true },
  { to: '/history', label: 'Riwayat', shortLabel: 'Riwayat', icon: ReceiptIcon, adminOnly: false },
  { to: '/report', label: 'Laporan', shortLabel: 'Laporan', icon: BarChartIcon, adminOnly: true },
];

function getInitials(name) {
  if (!name) return 'CB';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function AppLayout() {
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();

  const isAdmin = profile?.role === 'admin';
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const roleLabel = isAdmin ? 'Admin' : 'Kasir';

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      {/* Sidebar mengambang bulat ala FoodMeal (Desktop >= 1024px) */}
      <aside className="app-sidebar" aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <div className="brand-wordmark">
            Crumbella Bakery<span className="brand-dot">.</span>
          </div>
          <span className="brand-sub">Point of Sale</span>
        </div>

        <nav className="sidebar-nav">
          {visibleItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `sidebar-link${isActive ? ' sidebar-link-active' : ''}`
              }
            >
              <span className="sidebar-link-icon-wrap" aria-hidden="true">
                <Icon size={18} className="nav-icon" />
              </span>
              <span className="sidebar-link-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Kartu profil mengambang di bawah sidebar */}
        <div className="sidebar-profile-card">
          <div className="account-preview">
            <div className="account-avatar" aria-hidden="true">
              {getInitials(profile?.full_name)}
            </div>
            <div className="account-meta">
              <span className="account-name">{profile?.full_name || 'Pengguna'}</span>
              <span className="account-role">{roleLabel}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={handleLogout}
          >
            <LockIcon size={16} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Topbar untuk HP (< 768px) dan Tablet (768px - 1023px) */}
      <header className="app-topbar">
        <div className="topbar-brand">
          <div className="brand-mark brand-mark-sm" aria-hidden="true">CB</div>
          <span className="brand-name">
            Crumbella Bakery<span className="brand-dot-dark">.</span>
          </span>
        </div>

        {/* Navigasi horizontal khusus Tablet (768px - 1023px) */}
        <nav className="topbar-nav" aria-label="Navigasi tablet">
          {visibleItems.map(({ to, shortLabel, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `topbar-link${isActive ? ' topbar-link-active' : ''}`
              }
            >
              <Icon size={16} />
              <span>{shortLabel}</span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="btn btn-quiet topbar-login-btn"
          onClick={handleLogout}
        >
          <LockIcon size={16} />
          <span>Keluar</span>
        </button>
      </header>

      {/* Kanvas konten utama bulat lembut */}
      <main className="app-main">
        <div className="app-main-surface">
          <div className="app-content">
            <Outlet />
          </div>
        </div>
      </main>

      {/* Bottom navigation bar mengambang di HP (< 768px) */}
      <nav
        className={`app-bottom-nav${!isAdmin ? ' app-bottom-nav-kasir' : ''}`}
        aria-label="Navigasi bawah"
      >
        {visibleItems.map(({ to, shortLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `bottom-nav-link${isActive ? ' bottom-nav-link-active' : ''}`
            }
          >
            <span className="bottom-nav-icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
