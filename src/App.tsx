import React, { useEffect, useState } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate, 
  Link, 
  useLocation 
} from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { 
  LayoutDashboard, 
  ScanLine, 
  TrendingUp, 
  BookOpen, 
  LogOut,
  Bell,
  Search,
  Menu,
  X,
  Zap,
  Brain
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Pages
import Dashboard from './pages/Dashboard';
import Analyze from './pages/Analyze';
import Market from './pages/Market';
import Journal from './pages/Journal';
import Strategy from './pages/Strategy';
import Login from './pages/Login';
import Intelligence from './pages/Intelligence';

import { Logo } from './components/ui/Logo';

const navItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Intelligence', path: '/intelligence', icon: Brain },
  { name: 'Institutional Plan', path: '/strategy', icon: Zap },
  { name: 'AI Analyze', path: '/analyze', icon: ScanLine },
  { name: 'Markets', path: '/market', icon: TrendingUp },
  { name: 'Journal', path: '/journal', icon: BookOpen },
];

const Sidebar = ({ user }: { user: User | null }) => {
  const location = useLocation();
  
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-[#08080c] border-r border-slate-800/50 z-50 hidden lg:flex flex-col py-8 px-6 transition-all duration-300">
      <div className="flex items-center gap-3 mb-10 px-2">
        <Logo size="sm" />
        <h1 className="text-xl font-bold tracking-tight text-white italic">
          ShriVatsa <span className="text-blue-400">Insights</span>
        </h1>
      </div>

      <nav className="flex-1 space-y-1.5">
        {navItems.map((item) => (
          <Link key={item.path} to={item.path}>
            <div className={`
              relative flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group
              ${location.pathname === item.path 
                ? 'bg-blue-600/10 text-blue-400 border border-blue-500/10' 
                : 'text-slate-500 hover:text-white hover:bg-white/5'}
            `}>
              <item.icon className={`w-5 h-5 transition-transform duration-200 group-hover:scale-110`} />
              <span className="font-medium text-sm">{item.name}</span>
              {location.pathname === item.path && (
                <motion.div layoutId="sidebar-active" className="absolute left-0 w-1 h-6 bg-blue-500 rounded-r-full" />
              )}
            </div>
          </Link>
        ))}
      </nav>

      <div className="mt-auto pt-6 border-t border-slate-800/50">
        {user && (
          <div className="flex items-center justify-between group">
            <div className="flex items-center gap-3">
              <img src={user.photoURL || ''} className="w-9 h-9 rounded-full border border-white/10" alt="Profile" />
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate max-w-[100px]">{user.displayName?.split(' ')[0]}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest">Premium</p>
              </div>
            </div>
            <button 
              onClick={() => auth.signOut()} 
              className="p-2 text-slate-500 hover:text-red-400 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

const BottomNav = () => {
  const location = useLocation();
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 safe-bottom bg-[#08080c]/80 backdrop-blur-xl border-t border-slate-800/50 z-50 lg:hidden">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link key={item.path} to={item.path} className="relative flex flex-col items-center justify-center flex-1 h-full">
              <div className={`
                flex flex-col items-center gap-1 transition-all duration-200
                ${isActive ? 'text-blue-400 scale-110' : 'text-slate-500 scale-100'}
              `}>
                <item.icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />
                <span className={`text-[8px] font-black uppercase tracking-tighter ${isActive ? 'opacity-100' : 'opacity-60'}`}>
                  {item.name === 'Institutional Plan' ? 'Plan' : item.name.replace('AI ', '')}
                </span>
              </div>
              {isActive && (
                <motion.div 
                  layoutId="bottom-nav-active" 
                  className="absolute top-0 w-8 h-0.5 bg-blue-500 rounded-full" 
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

const Header = ({ user }: { user: User | null }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 right-0 left-0 lg:left-64 h-14 md:h-16 bg-[#050508]/60 backdrop-blur-md border-b border-slate-800/30 z-[45] px-4 md:px-8 flex items-center justify-between">
      <div className="flex items-center gap-4 lg:hidden">
        <Logo size="xs" />
        <span className="font-black italic text-base tracking-tighter text-white">SV<span className="text-blue-500">I</span></span>
      </div>

      <div className="hidden lg:flex gap-6 items-center text-[9px] font-black tracking-[0.2em] text-slate-500 uppercase">
        <div className="flex items-center gap-2">
          <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
          <span>NIFTY 50 • 24,320.15</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
          <span>BTC/USD • $64,892</span>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-6">
        <div className="relative group hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500" />
          <input 
            type="text" 
            placeholder="SEARCH TERMINAL"
            className="bg-slate-900/40 border border-slate-800/50 rounded-lg py-1.5 pl-9 pr-4 text-[9px] focus:outline-none focus:border-blue-500/50 transition-all w-32 md:w-48 text-white uppercase font-bold tracking-widest placeholder:text-slate-700"
          />
        </div>
        
        <div className="flex items-center gap-2 md:gap-4">
          <button className="p-2 text-slate-500 hover:text-white transition-colors">
            <Bell className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </button>
          <div className="h-7 w-7 md:h-8 md:w-8 rounded-full bg-slate-800 border border-slate-700 overflow-hidden relative group cursor-pointer lg:hidden">
             <img src={user?.photoURL || ''} alt="" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>
    </header>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  if (loading) return (
    <div className="h-screen w-screen flex items-center justify-center bg-[#050508]">
      <div className="relative">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="w-14 h-14 border-2 border-blue-500/5 border-t-blue-500 rounded-full"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );

  return (
    <Router>
      <div className="min-h-screen bg-[#050508] text-slate-200 selection:bg-blue-500/30">
        <div className="fixed inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(59,130,246,0.08),transparent_55%)] pointer-events-none -z-10" />

        <AnimatePresence mode="wait">
          {!user ? (
            <Routes>
              <Route path="*" element={<Login />} />
            </Routes>
          ) : (
            <>
              <Sidebar user={user} />
              <Header user={user} />
              <BottomNav />
              <main className="lg:pl-64 pt-14 md:pt-16 pb-20 lg:pb-8">
                <div className="px-4 py-4 md:px-8 md:py-8 max-w-[1400px] mx-auto">
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/intelligence" element={<Intelligence />} />
                    <Route path="/strategy" element={<Strategy />} />
                    <Route path="/analyze" element={<Analyze />} />
                    <Route path="/market" element={<Market />} />
                    <Route path="/journal" element={<Journal />} />
                    <Route path="*" element={<Navigate to="/" />} />
                  </Routes>
                </div>
              </main>
            </>
          )}
        </AnimatePresence>
      </div>
    </Router>
  );
}
