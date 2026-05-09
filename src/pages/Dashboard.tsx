import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GlassCard } from '../components/ui/GlassCard';
import { 
  TrendingUp, 
  TrendingDown, 
  ArrowUpRight, 
  ArrowDownRight, 
  RefreshCw,
  Wallet,
  PieChart,
  History,
  Globe,
  Newspaper,
  Clock,
  ExternalLink,
  Zap,
  Activity
} from 'lucide-react';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError, isFirestoreQuotaExceeded } from '../lib/firebase';
import { NewsTicker } from '../components/NewsTicker';
import { marketService, MarketData, MarketUpdate } from '../services/marketService';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

interface NewsItem {
  uuid: string;
  title: string;
  publisher: string;
  link: string;
  providerPublishTime: string;
  thumbnail?: {
    resolutions: Array<{ url: string }>;
  };
}

export default function Dashboard() {
  const [crypto, setCrypto] = useState<MarketData[]>([]);
  const [indian, setIndian] = useState<MarketData[]>([]);
  const [forex, setForex] = useState<MarketData[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [stats, setStats] = useState({ pnl: 0, active: 0, total: 0, winRate: 0 });
  const [quotaExceeded, setQuotaExceeded] = useState(isFirestoreQuotaExceeded());
  const [pulseData, setPulseData] = useState<any[]>([]);
  const [pulseSymbol, setPulseSymbol] = useState('^NSEI');

  const fetchChartData = async (symbol: string) => {
    try {
      const apiSymbol = symbol === 'BTC' ? 'BTC-USD' : symbol;
      const res = await axios.get(`/api/chart/${encodeURIComponent(apiSymbol)}?interval=15m`);
      if (Array.isArray(res.data)) {
        setPulseData(res.data.slice(-30)); // Show last 30 points
      }
    } catch (e) {
      console.error('Failed to fetch chart data:', e);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setNewsLoading(true);
    setError(null);
    try {
      const [newsRes] = await Promise.all([
        axios.get('/api/news'),
        fetchChartData(pulseSymbol)
      ]);
      setNews(Array.isArray(newsRes.data) ? newsRes.data : []);
      
      await marketService.fetchInitialData();
    } catch (e: any) {
      console.error(e);
      setError('Market data currently unavailable. Retrying...');
      setTimeout(fetchData, 10000);
    } finally {
      setLoading(false);
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const unsubscribe = marketService.subscribe((data: MarketUpdate) => {
      if (data.crypto) setCrypto(data.crypto);
      if (data.markets) {
        const ind = data.markets.filter(m => m.symbol.endsWith('.NS') || m.symbol.startsWith('^'));
        const fx = data.markets.filter(m => !m.symbol.endsWith('.NS') && !m.symbol.startsWith('^'));
        setIndian(ind);
        setForex(fx);

        // Update Pulse Chart Live
        const pulseAsset = [...data.markets, ...data.crypto].find(m => m.symbol === pulseSymbol);
        if (pulseAsset) {
          setPulseData(prev => {
            const last = prev[prev.length - 1];
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            // If it's a new minute/interval or if chart is empty, add new point
            if (!last || last.time !== timeStr) {
              const next = [...prev.slice(-29)]; // Keep last 30
              next.push({ time: timeStr, value: pulseAsset.price });
              return next;
            } else {
              // Update last point with latest price
              const next = [...prev];
              next[next.length - 1] = { ...last, value: pulseAsset.price };
              return next;
            }
          });
        }
      }
      setLoading(false);
      setError(null);
    });

    return () => {
      unsubscribe();
    };
  }, [pulseSymbol]);

  useEffect(() => {
    const handleQuotaError = () => setQuotaExceeded(true);
    window.addEventListener('firestore-quota-exceeded', handleQuotaError);
    return () => window.removeEventListener('firestore-quota-exceeded', handleQuotaError);
  }, []);

  useEffect(() => {
    // We listen to auth state changes implicitly by checking auth.currentUser 
    // but better to use onAuthStateChanged or just react to auth.currentUser if we know it updates
    const checkAuth = async (force = false) => {
      if (auth.currentUser) {
        const path = 'trades';
        const cacheKey = `trades_cache_${auth.currentUser.uid}`;
        
        try {
          const cacheTimeKey = `${cacheKey}_timestamp`;
          const cached = localStorage.getItem(cacheKey);
          const cachedTime = localStorage.getItem(cacheTimeKey);
          const now = Date.now();

          // 5 minute cache to avoid unnecessary reads on sub-navigation
          if (!force && cached && cachedTime && (now - parseInt(cachedTime) < 300000)) {
            processTrades(JSON.parse(cached));
            return;
          }

          if (isFirestoreQuotaExceeded()) {
            if (cached) {
              processTrades(JSON.parse(cached));
              return;
            }
          }

          const q = query(
            collection(db, path),
            where('userId', '==', auth.currentUser.uid),
            orderBy('createdAt', 'desc'),
            limit(100)
          );
          
          const snapshot = await getDocs(q);
          const trades = snapshot.docs.map(d => d.data());
          
          localStorage.setItem(cacheKey, JSON.stringify(trades));
          localStorage.setItem(cacheTimeKey, now.toString());
          processTrades(trades);
        } catch (error) {
          const cached = localStorage.getItem(cacheKey);
          if (cached) {
            processTrades(JSON.parse(cached));
          }
          handleFirestoreError(error, OperationType.GET, path);
        }
      }
    };

    const processTrades = (trades: any[]) => {
      const active = trades.filter(t => t.status === 'OPEN').length;
      const wins = trades.filter(t => t.status === 'WIN');
      const losses = trades.filter(t => t.status === 'LOSS');
      const pnl = trades.reduce((acc, t) => acc + (t.pnl || 0), 0);
      
      const closed = trades.filter(t => t.status !== 'OPEN');
      const winnersCount = wins.length;
      const winRate = closed.length > 0 ? (winnersCount / closed.length) * 100 : 0;
      
      setStats({
        pnl,
        active,
        total: trades.length,
        winRate
      });
    };

    // Firebase Auth might take a second to initialize
    const unregisterAuth = auth.onAuthStateChanged((user) => {
      if (user) {
        checkAuth();
      } else {
        setStats({ pnl: 0, active: 0, total: 0, winRate: 0 });
      }
    });

    return () => {
      unregisterAuth();
    };
  }, []);

  return (
    <div className="space-y-6 md:space-y-10 pb-12">
      <AnimatePresence>
        {quotaExceeded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl flex items-center gap-4"
          >
            <div className="p-2 bg-blue-500/20 rounded-xl">
              <RefreshCw className="w-5 h-5 text-blue-400 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-black text-blue-400 uppercase tracking-widest">Market Feed Syncing</p>
              <p className="text-xs text-slate-400">Our data bridge is optimizing your connection. Performance remains unaffected.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white italic">
            Institutional Dashboard
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1">Real-time global market feed powered by AI.</p>
        </div>
        <div className="flex items-center justify-between md:justify-end gap-3 md:gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/20">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[9px] md:text-[10px] font-bold text-green-400 uppercase tracking-widest">Live Feed</span>
          </div>
          <button 
            onClick={fetchData}
            disabled={loading}
            className="p-2.5 md:p-3 rounded-xl bg-slate-900/50 border border-slate-800 hover:bg-slate-800 active:scale-95 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 md:w-4 h-4 text-blue-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="-mx-4 md:-mx-8">
        <NewsTicker />
      </div>

      {/* Hero Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        <GlassCard intensity="high" className="bg-gradient-to-br from-blue-600/10 to-transparent p-4 md:p-6 rounded-[24px]">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 md:p-3 bg-blue-500/20 rounded-xl md:rounded-2xl">
              <Wallet className="w-5 h-5 md:w-6 md:h-6 text-blue-400" />
            </div>
            <span className={`text-[10px] md:text-sm font-black flex items-center gap-1 ${stats.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {stats.pnl >= 0 ? '+' : ''}{stats.pnl === 0 ? '0.00' : stats.pnl.toFixed(2)} 
              {stats.pnl >= 0 ? <ArrowUpRight className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <ArrowDownRight className="w-3.5 h-3.5 md:w-4 md:h-4" />}
            </span>
          </div>
          <div>
            <p className="text-white/40 text-[8px] md:text-xs font-bold uppercase tracking-widest">Total Realized PnL</p>
            <h3 className="text-xl md:text-3xl font-black mt-0.5 tracking-tight">${stats.pnl.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3>
          </div>
        </GlassCard>

        <GlassCard intensity="high" className="bg-gradient-to-br from-purple-600/10 to-transparent p-4 md:p-6 rounded-[24px]">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 md:p-3 bg-purple-500/20 rounded-xl md:rounded-2xl">
              <PieChart className="w-5 h-5 md:w-6 md:h-6 text-purple-400" />
            </div>
            <span className="text-white/40 text-[10px] text-right leading-none">
              <span className="font-black text-white block">{stats.winRate.toFixed(1)}%</span> WR
            </span>
          </div>
          <div>
            <p className="text-white/40 text-[8px] md:text-xs font-bold uppercase tracking-widest">Active Positions</p>
            <h3 className="text-xl md:text-3xl font-black mt-0.5 tracking-tight">{stats.active}</h3>
          </div>
        </GlassCard>

        <GlassCard intensity="high" className="bg-gradient-to-br from-indigo-600/10 to-transparent p-4 md:p-6 rounded-[24px] sm:col-span-2 lg:col-span-1">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 md:p-3 bg-indigo-500/20 rounded-xl md:rounded-2xl">
              <History className="w-5 h-5 md:w-6 md:h-6 text-indigo-400" />
            </div>
          </div>
          <div>
            <p className="text-white/40 text-[8px] md:text-xs font-bold uppercase tracking-widest">Lifetime History</p>
            <h3 className="text-xl md:text-3xl font-black mt-0.5 tracking-tight">{stats.total} Trades</h3>
          </div>
        </GlassCard>
      </div>

      {/* Market Pulse Chart */}
      <GlassCard className="p-6 md:p-8 bg-[#0a0a0f] border-white/5">
        <div className="flex flex-col lg:flex-row justify-between gap-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-500/20 rounded-xl">
                <Activity className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">Institutional Market Pulse</h3>
                <p className="text-[10px] text-slate-600 font-bold italic">Real-time aggregate order flow liquidity</p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-white/5 p-1 rounded-xl border border-white/10">
              {[
                { label: 'Nifty', symbol: '^NSEI' },
                { label: 'Bank Nifty', symbol: '^NSEBANK' },
                { label: 'Bitcoin', symbol: 'BTC' }
              ].map((opt) => (
                <button
                  key={opt.symbol}
                  onClick={() => setPulseSymbol(opt.symbol)}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                    pulseSymbol === opt.symbol 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="flex items-center gap-6 justify-between md:justify-end">
            <div className="text-right">
              <p className="text-[10px] text-slate-500 font-black uppercase tracking-tighter">Current Index</p>
              <p className="text-lg font-black text-white italic tracking-tighter">
                {pulseData[pulseData.length - 1]?.value?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 font-black uppercase tracking-tighter">Status</p>
              <div className="flex items-center gap-1 justify-end">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                <p className="text-lg font-black text-blue-400 italic tracking-tighter uppercase">Live</p>
              </div>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-80 w-full overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={pulseData}>
              <defs>
                <linearGradient id="pulseGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
              <XAxis 
                dataKey="time" 
                hide 
              />
              <YAxis 
                domain={['auto', 'auto']} 
                hide 
              />
              <Tooltip 
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-black/80 backdrop-blur-md border border-white/10 p-2 rounded-lg shadow-2xl">
                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">{payload[0].payload.time}</p>
                        <p className="text-sm font-black text-white italic">{payload[0].value.toFixed(2)}</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke="#3b82f6" 
                strokeWidth={3}
                fillOpacity={1} 
                fill="url(#pulseGradient)" 
                animationDuration={1000}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      <section className="space-y-4 md:space-y-6">
        <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-3">
          <span className="w-1 h-1 bg-blue-500 rounded-full" />
          Indian Market Watch
        </h2>
        {error && indian.length === 0 && !loading && (
          <div className="p-8 rounded-[32px] bg-slate-900/50 border border-slate-800 text-center space-y-3">
            <Globe className="w-8 h-8 text-slate-700 mx-auto animate-pulse" />
            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">{error}</p>
            <button onClick={fetchData} className="text-blue-400 text-xs font-black uppercase tracking-tighter hover:underline">Manual Relink</button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {Array.isArray(indian) && indian.map((item) => (
            <MarketCard key={item.symbol} item={item} />
          ))}
          {loading && indian.length === 0 && Array(4).fill(0).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </section>

      <section className="space-y-4 md:space-y-6">
        <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-3">
          <span className="w-1 h-1 bg-yellow-500 rounded-full" />
          Digital Assets
        </h2>
        {error && crypto.length === 0 && !loading && (
          <div className="p-8 rounded-[32px] bg-slate-900/50 border border-slate-800 text-center space-y-3">
            <Zap className="w-8 h-8 text-slate-700 mx-auto animate-pulse" />
            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">{error}</p>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {Array.isArray(crypto) && crypto.map((item) => (
            <MarketCard key={item.symbol} item={item} />
          ))}
          {loading && crypto.length === 0 && Array(4).fill(0).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </section>

      <section className="space-y-4 md:space-y-6">
        <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-3">
          <span className="w-1 h-1 bg-purple-500 rounded-full" />
          Forex & Commodities
        </h2>
        {error && forex.length === 0 && !loading && (
          <div className="p-8 rounded-[32px] bg-slate-900/50 border border-slate-800 text-center space-y-3">
            <Activity className="w-8 h-8 text-slate-700 mx-auto animate-pulse" />
            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">{error}</p>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {Array.isArray(forex) && forex.map((item) => (
            <MarketCard key={item.symbol} item={item} />
          ))}
          {loading && forex.length === 0 && Array(4).fill(0).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </section>

      <section className="space-y-4 md:space-y-6">
        <h2 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-3">
          <span className="w-1 h-1 bg-blue-400 rounded-full" />
          Institutional News Feed
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {Array.isArray(news) && news.map((item, idx) => (
              <NewsCard key={item.uuid} item={item} idx={idx} />
            ))}
            {newsLoading && Array(6).fill(0).map((_, i) => <SkeletonNewsCard key={i} />)}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}

function NewsCard({ item, idx }: { item: NewsItem; idx: number; key?: React.Key }) {
  const date = new Date(item.providerPublishTime);
  const timeAgo = Math.floor((new Date().getTime() - date.getTime()) / 60000);
  const timeStr = timeAgo < 60 ? `${timeAgo}m ago` : `${Math.floor(timeAgo / 60)}h ago`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.05 }}
    >
      <GlassCard className="h-full group hover:border-blue-500/30 flex flex-col p-0 overflow-hidden rounded-3xl">
        <a href={item.link} target="_blank" rel="noopener noreferrer" className="flex flex-col h-full">
          <div className="p-5 flex-1 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">{item.publisher}</span>
              <div className="flex items-center gap-1.5 text-slate-500 text-[10px] font-bold">
                <Clock className="w-3 h-3" />
                {timeStr}
              </div>
            </div>
            <h3 className="text-sm font-bold text-white group-hover:text-blue-400 transition-colors line-clamp-3 leading-relaxed italic">
              {item.title}
            </h3>
          </div>
          <div className="px-5 py-3 bg-white/5 border-t border-white/5 flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter italic">Read full report</span>
            <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-white transition-colors" />
          </div>
        </a>
      </GlassCard>
    </motion.div>
  );
}

function SkeletonNewsCard() {
  return (
    <div className="h-40 bg-white/5 border border-slate-800/40 rounded-[32px] animate-pulse" />
  );
}

interface MarketCardProps {
  item: MarketData;
  key?: React.Key;
}

function MarketCard({ item }: MarketCardProps) {
  const isUp = item.change >= 0;
  const isIndian = item.symbol.endsWith('.NS') || item.symbol.startsWith('^');
  const currencySymbol = isIndian ? '₹' : (item.symbol.includes('USD') || item.symbol.includes('=X') ? '$' : '');

  const openTerminal = (symbol: string) => {
    let url = '';
    if (symbol.endsWith('.NS')) {
      url = `https://www.tradingview.com/chart/?symbol=NSE:${symbol.replace('.NS', '')}`;
    } else if (symbol.startsWith('^')) {
      url = `https://www.tradingview.com/chart/?symbol=INDEX:${symbol.substring(1).replace('NSEI', 'NIFTY').replace('NSEBANK', 'BANKNIFTY')}`;
    } else if (symbol.includes('=X') || symbol.endsWith('=F')) {
      url = `https://www.tradingview.com/chart/?symbol=${symbol.replace('=X', '').replace('=F', '')}`;
    } else {
      url = `https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}USDT`;
    }
    window.open(url, '_blank');
  };

  return (
    <GlassCard className="group cursor-pointer p-4 md:p-6 rounded-[24px] md:rounded-[32px] hover:bg-white/[0.04] transition-all" onClick={() => openTerminal(item.symbol)}>
      <div className="flex justify-between items-start">
        <div className="overflow-hidden flex-1 mr-2">
          <h4 className="font-black text-sm md:text-lg group-hover:text-blue-400 transition-colors truncate italic uppercase tracking-tighter">{item.symbol.replace('=X', '').replace('^NSEI', 'NIFTY').replace('^NSEBANK', 'BANK NIFTY')}</h4>
          <p className="text-white/20 text-[9px] md:text-xs truncate uppercase tracking-widest font-bold">{item.name || 'Digital Asset'}</p>
        </div>
        <div className={`p-1.5 md:p-2 rounded-lg md:rounded-xl flex-shrink-0 ${isUp ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
          {isUp ? <TrendingUp className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-400" /> : <TrendingDown className="w-3.5 h-3.5 md:w-4 md:h-4 text-red-400" />}
        </div>
      </div>
      <div className="mt-4 md:mt-6 flex items-end justify-between">
        <div className="space-y-0.5">
          <p className="text-lg md:text-2xl font-black italic tracking-tighter leading-none">{currencySymbol}{item.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p className={`text-[10px] md:text-sm font-black flex items-center gap-1 italic ${isUp ? 'text-emerald-400' : 'text-red-400'}`}>
            {isUp ? '+' : ''}{Number(item.change).toFixed(2)}%
            {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          </p>
        </div>
        <div className="w-12 h-6 md:w-16 md:h-8 flex items-end gap-0.5 md:gap-1">
          <motion.div 
            initial={false}
            animate={{ scaleY: [1, 1.2, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="flex items-end gap-0.5 md:gap-1 w-full h-full"
          >
            {Array(4).fill(0).map((_, i) => (
              <div 
                key={i} 
                style={{ height: `${30 + Math.random() * 70}%` }} 
                className={`w-full rounded-sm ${isUp ? 'bg-emerald-500/20' : 'bg-red-500/20'} group-hover:opacity-100 opacity-40 transition-opacity`}
              />
            ))}
          </motion.div>
        </div>
      </div>
    </GlassCard>
  );
}

function SkeletonCard() {
  return (
    <div className="h-44 bg-white/5 border border-slate-800/40 rounded-[32px] animate-pulse p-6" />
  );
}
