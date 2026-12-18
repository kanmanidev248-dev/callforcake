import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Cake, Tags, Users, FileText, Settings, LogOut, ExternalLink, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Loader } from '../../components/Common';
import '../../styles/admin.css';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/products', label: 'Products', icon: Cake },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/pages', label: 'Pages', icon: FileText },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const AdminLayout = () => {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  if (loading) return <div className="page-pad"><Loader /></div>;
  if (!user) return <Navigate to={`/my-account?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role !== 'admin') return <Navigate to="/my-account" replace />;

  return (
    <div className={`admin${open ? ' nav-open' : ''}`}>
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand">
          <img src="/images/logo.png" alt="" />
          <span>Call for Cake</span>
        </Link>
        <nav onClick={() => setOpen(false)}>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <Link to="/" target="_blank">
            <ExternalLink size={16} /> View site
          </Link>
          <button onClick={logout}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-toggle" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <span>
            Signed in as <strong>{user.email}</strong>
          </span>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
