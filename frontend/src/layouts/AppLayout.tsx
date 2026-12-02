import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity, AlertTriangle, ArrowLeftRight, Bell, Boxes, ChevronDown,
  ClipboardList, LayoutDashboard, LogOut, Settings, ShieldCheck, Users,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/inventory', label: 'Tools inventory', icon: Boxes },
  { to: '/users', label: 'User accounts', icon: Users, admin: true },
  { to: '/alerts', label: 'Alerts', icon: AlertTriangle },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const pageName = navItems.find(item => item.to === location.pathname)?.label ?? 'Settings'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-symbol"><Activity size={20} /></span>
          <span>MAINTAIN<span className="brand-accent">IQ</span><small>RFID CONTROL CENTER</small></span>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {navItems.filter(item => !item.admin || user?.role === 'admin').map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Alerts' && <span className="nav-count">1</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-section-label system-label">SYSTEM</div>
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
        </NavLink>

        <div className="sidebar-spacer" />
        <div className="sidebar-system"><span className="online-pulse" /><div><strong>Monitoring active</strong><small>Demo data source</small></div></div>
        <div className="sidebar-user">
          <div className="user-avatar">{user?.full_name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</div>
          <div className="sidebar-user-info"><strong>{user?.full_name}</strong><small>{user?.role}</small></div>
          <button className="logout-icon" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="top-header">
          <div className="mobile-brand"><Activity size={19} /> MAINTAIN<span className="brand-accent">IQ</span></div>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-separator">/</span><strong>{pageName}</strong></div>
          <div className="header-actions">
            <div className="header-system"><span className="online-pulse" /> <span>System status</span><strong>Demo mode</strong></div>
            <button className="icon-button" aria-label="Open alerts" title="Alerts"><Bell size={18} /><i /></button>
            <div className="header-user"><div className="user-avatar">{user?.full_name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</div><div><strong>{user?.full_name}</strong><small>{user?.role}</small></div><ChevronDown size={15} /></div>
          </div>
        </header>
        <div className="page-container"><Outlet /></div>
        <footer className="app-footer"><span>MAINTAINIQ · RFID CABINET MONITORING</span><span><ShieldCheck size={13} /> Authenticated workspace</span></footer>
      </main>
    </div>
  )
}
