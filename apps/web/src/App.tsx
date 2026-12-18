import { useEffect, useMemo, useState, createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Bell, ChevronDown, CircleHelp, LayoutDashboard, LogOut, Map, Menu, Plus, Radio, Search, ShieldCheck, X, BrainCircuit, MapPinned } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from './lib/api';
import { socket } from './lib/socket';
import type { User } from './types';
import Dashboard from './pages/Dashboard';
import Alerts from './pages/Alerts';
import MapPage from './pages/MapPage';
import Report from './pages/Report';
import Auth from './pages/Auth';
import Admin from './pages/Admin';
import MyReports from './pages/MyReports';
import Intelligence from './pages/Intelligence';
import Notifications from './pages/Notifications';
import CityAnalytics from './pages/CityAnalytics';

interface AuthContextValue { user: User | null; setUser: (u: User | null) => void; logout: () => void; }
const AuthContext = createContext<AuthContextValue>({ user: null, setUser: () => {}, logout: () => {} });
export const useAuth = () => useContext(AuthContext);

function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const title = location.pathname === '/' ? 'City overview' : location.pathname.slice(1).replace('-', ' ').replace(/^./, c => c.toUpperCase());
  const nav = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/alerts', label: 'Live alerts', icon: Radio, count: true },
    { to: '/map', label: 'Explore map', icon: Map },
    { to: '/report', label: 'Report an incident', icon: Plus },
    ...(user ? [{ to: '/my-reports', label: 'My reports', icon: LayoutDashboard }] : []),
    ...(user?.role === 'admin' || user?.role === 'moderator' || user?.role === 'authority' ? [{ to: '/admin', label: 'Moderation center', icon: ShieldCheck }] : []),
    ...(user?.role === 'admin' || user?.role === 'moderator' || user?.role === 'authority' ? [{ to: '/intelligence', label: 'Incident intelligence', icon: BrainCircuit }, { to: '/city-analytics', label: 'City analytics', icon: MapPinned }] : []),
    ...(user ? [{ to: '/notifications', label: 'Notifications', icon: Bell }] : [])
  ];
  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Activity size={19}/></div><div><b>urban<span>signal</span></b><small>COMMUNITY INTELLIGENCE</small></div><button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
      <div className="city-switch"><div className="city-dot"/><div><small>MONITORING CITY</small><strong>Pune, Maharashtra</strong></div><ChevronDown size={15}/></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="side-nav">{nav.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setMobileOpen(false)} className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}><item.icon size={18}/><span>{item.label}</span>{item.count && <i className="nav-live-dot"/>}</NavLink>)}</nav>
      <div className="nav-caption nav-caption-spaced">YOUR CITY</div>
      <div className="city-status-card"><div className="status-card-top"><span className="pulse-dot"/> LIVE MONITORING</div><strong>All systems operational</strong><p>Community reports are being monitored continuously.</p><div className="status-divider"/><div className="status-foot"><span>Last sync</span><b>Just now</b></div></div>
      <div className="sidebar-bottom"><a className="help-link" href="https://ndma.gov.in/" target="_blank" rel="noreferrer"><CircleHelp size={17}/> Help & safety guide</a><div className="profile-row"><div className="avatar">{user?.name?.slice(0,1).toUpperCase() || 'G'}</div><div className="profile-copy"><b>{user?.name || 'Guest explorer'}</b><small>{user?.role || 'Browsing publicly'}</small></div>{user ? <button className="icon-button subtle" title="Sign out" onClick={logout}><LogOut size={16}/></button> : <button className="text-button" onClick={() => navigate('/login')}>Sign in</button>}</div></div>
    </aside>
    {mobileOpen && <button className="mobile-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)}><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{title}</b></div></div><div className="topbar-right"><label className="global-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>e.key==='Enter'&&navigate(`/alerts?q=${encodeURIComponent(search)}`)} placeholder="Search city alerts..."/><kbd>↵</kbd></label><button className="icon-button notification-button" onClick={()=>navigate(user ? '/notifications' : '/alerts')} title="View notifications"><Bell size={18}/><i/></button><div className="top-user"><div className="avatar avatar-small">{user?.name?.slice(0,1).toUpperCase() || 'G'}</div><span>{user?.name?.split(' ')[0] || 'Guest'}</span></div></div></header>
      <div className="page-content">{children}</div>
      <footer className="footer"><span>© 2026 UrbanSignal</span><span><ShieldCheck size={13}/> Community-powered · Safety-first information</span><span>Reports are not official emergency instructions.</span></footer>
    </main>
  </div>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();
  useEffect(() => {
    const token = localStorage.getItem('urbansignal_token');
    if (!token) { setReady(true); return; }
    api.get('/auth/me').then(r=>setUser(r.data.user)).catch(()=>localStorage.removeItem('urbansignal_token')).finally(()=>setReady(true));
  }, []);
  useEffect(() => {
    // Keep Socket.IO for the local Docker server. Vercel production uses
    // short polling so updates remain reliable across independent function instances.
    if (!import.meta.env.DEV) return;
    socket.auth = { token: localStorage.getItem('urbansignal_token') || undefined };
    socket.connect();
    socket.on('notification:new', () => { queryClient.invalidateQueries({queryKey:['notifications']}); });
    socket.on('incident:created', () => { queryClient.invalidateQueries({queryKey:['incidents']}); queryClient.invalidateQueries({queryKey:['stats']}); });
    socket.on('incident:updated', () => { queryClient.invalidateQueries({queryKey:['incidents']}); queryClient.invalidateQueries({queryKey:['stats']}); });
    return () => { socket.off('notification:new'); socket.off('incident:created'); socket.off('incident:updated'); socket.disconnect(); };
  }, [queryClient, user]);
  const logout = () => { localStorage.removeItem('urbansignal_token'); setUser(null); };
  const authValue = useMemo(()=>({user,setUser,logout}),[user]);
  if (!ready) return <div className="boot-screen"><div className="brand-mark"><Activity/></div><b>UrbanSignal</b><span>Preparing your city view…</span></div>;
  return <AuthContext.Provider value={authValue}><Shell><Routes><Route path="/" element={<Dashboard/>}/><Route path="/alerts" element={<Alerts/>}/><Route path="/map" element={<MapPage/>}/><Route path="/report" element={<Report/>}/><Route path="/login" element={<Auth mode="login"/>}/><Route path="/register" element={<Auth mode="register"/>}/><Route path="/admin" element={<Admin/>}/><Route path="/my-reports" element={<MyReports/>}/><Route path="/intelligence" element={<Intelligence/>}/><Route path="/notifications" element={<Notifications/>}/><Route path="/city-analytics" element={<CityAnalytics/>}/><Route path="*" element={<Dashboard/>}/></Routes></Shell></AuthContext.Provider>;
}
