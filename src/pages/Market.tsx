import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { 
  TrendingUp, 
  TrendingDown, 
  Search, 
  Globe,
  Coins,
  Gem,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Star,
  StarOff,
  AlertCircle
} from 'lucide-react';
import axios from 'axios';
import { marketService, MarketData, MarketUpdate } from '../services/marketService';

export default function Market() {
  const [crypto, setCrypto] = useState<MarketData[]>([]);
  const [indian, setIndian] = useState<MarketData[]>([]);
  const [forex, setForex] = useState<MarketData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'crypto' | 'indian' | 'forex' | 'watchlist'>('indian');
  const [watchlistSymbols, setWatchlistSymbols] = useState<string[]>(() => {
    const saved = localStorage.getItem('trading_watchlist');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('trading_watchlist', JSON.stringify(watchlistSymbols));
  }, [watchlistSymbols]);

  const toggleWatchlist = (symbol: string) => {
    setWatchlistSymbols(prev => 
      prev.includes(symbol) 
        ? prev.filter(s => s !== symbol) 
        : [...prev, symbol]
    );
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      await marketService.fetchInitialData();
    } catch (e: any) {
      console.error(e);
      setError('System offline. Reconnecting to global feeds...');
      setTimeout(fetchData, 10000);
    } finally {
      setLoading(false);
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
      }
      setLoading(false);
      setError(null);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const getCurrentData = () => {
    switch(activeTab) {
      case 'crypto': return crypto;
      case 'indian': return indian;
      case 'watchlist': 
        const allData = [...crypto, ...indian, ...forex];
        return allData.filter(item => watchlistSymbols.includes(item.symbol));
      default: return forex;
    }
  };

  const tabs = [
    { id: 'indian', name: 'Indian Markets', icon: Globe },
    { id: 'crypto', name: 'Crypto', icon: Coins },
    { id: 'forex', name: 'Forex & Commodities', icon: Gem },
    { id: 'watchlist', name: 'Watchlist', icon: Star },
  ];

  const openTerminal = (symbol: string) => {
    let url = '';
    if (symbol.endsWith('.NS')) {
      url = `https://www.tradingview.com/chart/?symbol=NSE:${symbol.replace('.NS', '')}`;
    } else if (symbol.startsWith('^')) {
      url = `https://www.tradingview.com/chart/?symbol=INDEX:${symbol.substring(1)}`;
    } else if (symbol.includes('=X') || symbol.endsWith('=F')) {
      url = `https://www.tradingview.com/chart/?symbol=${symbol.replace('=X', '').replace('=F', '')}`;
    } else {
      url = `https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}USDT`;
    }
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 md:space-y-8 pb-12">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white italic text-center md:text-left">
            Live Market Explorer
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1 text-center md:text-left">Institutional-grade real-time market data feed.</p>
        </div>
        
        <div className="flex bg-slate-900/50 border border-slate-800 p-1 rounded-xl overflow-x-auto no-scrollbar self-center md:self-start">
          <div className="flex min-w-max">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-[10px] md:text-xs transition-all whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20 shadow-lg' 
                    : 'text-slate-500 hover:text-white'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5 md:w-4 h-4" />
                <span className="uppercase tracking-widest">{tab.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-[9px] md:text-[10px] font-bold text-blue-400 uppercase tracking-[0.15em]">Live</span>
          </div>
          <span className="hidden sm:inline text-[10px] text-slate-500 italic">Refreshing every 5s</span>
        </div>
        <button 
          onClick={fetchData}
          className="p-2 rounded-lg bg-slate-900/50 border border-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <GlassCard className="p-0 overflow-hidden bg-slate-900/40 border-slate-800/60 rounded-[24px] md:rounded-[32px] border-none md:border md:bg-slate-900/40">
        {error && getCurrentData().length === 0 && !loading ? (
          <div className="p-10 md:p-20 text-center space-y-4">
            <div className="w-12 h-12 md:w-16 md:h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6 md:w-8 md:h-8 text-red-400 animate-pulse" />
            </div>
            <div>
              <h3 className="text-white font-black text-sm md:text-lg uppercase tracking-widest">Feed Sync Delayed</h3>
              <p className="text-slate-500 text-[10px] md:text-sm max-w-xs mx-auto mt-2 italic">Re-establishing link to liquidity providers...</p>
            </div>
            <button 
              onClick={fetchData}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95"
            >
              Force Link
            </button>
          </div>
        ) : (
          <div>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto no-scrollbar">
              <table className="w-full text-left min-w-full">
                <thead>
                  <tr className="border-b border-slate-800/50 bg-white/5">
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Asset</th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Price</th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Variance</th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Intelligence</th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Watchlist</th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Terminal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {getCurrentData().map((item) => (
                    <AssetRow key={item.symbol} item={item} activeTab={activeTab} toggleWatchlist={toggleWatchlist} isWatchlisted={watchlistSymbols.includes(item.symbol)} openTerminal={openTerminal} />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Asset List */}
            <div className="md:hidden divide-y divide-slate-800/30">
              {getCurrentData().map((item) => (
                <AssetMobileCard key={item.symbol} item={item} activeTab={activeTab} toggleWatchlist={toggleWatchlist} isWatchlisted={watchlistSymbols.includes(item.symbol)} openTerminal={openTerminal} />
              ))}
            </div>

            {loading && getCurrentData().length === 0 && (
              <div className="p-6 md:p-8 space-y-4">
                {Array(6).fill(0).map((_, i) => (
                  <div key={i} className="h-16 bg-slate-800/20 border border-slate-800/50 rounded-2xl animate-pulse" />
                ))}
              </div>
            )}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

const AssetRow: React.FC<{ 
  item: MarketData; 
  activeTab: string; 
  toggleWatchlist: (s: string) => void;
  isWatchlisted: boolean;
  openTerminal: (s: string) => void;
}> = ({ item, activeTab, toggleWatchlist, isWatchlisted, openTerminal }) => {
  const isUp = item.change >= 0;
  return (
    <tr className={`transition-all group relative overflow-hidden ${isUp ? 'hover:bg-emerald-500/[0.05]' : 'hover:bg-rose-500/[0.05]'}`}>
      <td className="px-8 py-6 relative">
        <div className={`absolute left-0 top-0 bottom-0 w-1 opacity-0 group-hover:opacity-100 transition-opacity ${isUp ? 'bg-emerald-500' : 'bg-rose-500'}`} />
        <div className="flex items-center gap-4">
          <div className={`w-10 h-10 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center font-black text-xs transition-colors ${isUp ? 'text-emerald-400 group-hover:border-emerald-500' : 'text-rose-400 group-hover:border-rose-500'}`}>
            {item.symbol.substring(0, 2)}
          </div>
          <div className="overflow-hidden">
            <p className="font-black text-white text-base tracking-tighter italic uppercase">{item.symbol.replace('=X', '')}</p>
            <p className="text-[10px] text-slate-500 font-bold truncate w-40 uppercase tracking-widest leading-none mt-0.5">{item.name || 'Financial Asset'}</p>
          </div>
        </div>
      </td>
      <td className="px-8 py-6 font-mono font-bold text-slate-200 text-lg tracking-tighter">
        {activeTab === 'indian' ? '₹' : '$'}{item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </td>
      <td className="px-8 py-6">
        <div className={`flex items-center gap-2 font-black tracking-tighter italic ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
          {isUp ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
          <span className="text-base">{isUp ? '+' : ''}{Number(item.change).toFixed(2)}%</span>
        </div>
      </td>
      <td className="px-8 py-6 text-[10px] font-black uppercase tracking-widest italic">
        <span className={`px-2.5 py-1 rounded-lg border ${
          item.change >= 1 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
          item.change <= -1 ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : 
          'bg-slate-800/50 text-slate-500 border-slate-700'
        }`}>
          {item.change >= 1 ? 'Bullish' : item.change <= -1 ? 'Bearish' : 'Neutral'}
        </span>
      </td>
      <td className="px-8 py-6 text-right">
        <button onClick={() => toggleWatchlist(item.symbol)} className={`w-10 h-10 rounded-xl border flex items-center justify-center ml-auto transition-all ${isWatchlisted ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-500' : 'bg-slate-900/50 border-slate-800 text-slate-500 hover:text-white'}`}>
          <Star className={`w-4 h-4 ${isWatchlisted ? 'fill-current' : ''}`} />
        </button>
      </td>
      <td className="px-8 py-6 text-right">
        <button onClick={() => openTerminal(item.symbol)} className="w-10 h-10 rounded-xl bg-slate-900/50 border border-slate-800 opacity-60 group-hover:opacity-100 group-hover:bg-blue-600 transition-all flex items-center justify-center ml-auto">
          <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </button>
      </td>
    </tr>
  );
};

const AssetMobileCard: React.FC<{ 
  item: MarketData; 
  activeTab: string; 
  toggleWatchlist: (s: string) => void;
  isWatchlisted: boolean;
  openTerminal: (s: string) => void;
}> = ({ item, activeTab, toggleWatchlist, isWatchlisted, openTerminal }) => {
  const isUp = item.change >= 0;
  return (
    <div className="p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 overflow-hidden flex-1" onClick={() => openTerminal(item.symbol)}>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-[10px] flex-shrink-0 border ${isUp ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'}`}>
          {item.symbol.substring(0, 2)}
        </div>
        <div className="overflow-hidden">
          <h4 className="font-black text-white text-sm tracking-tight italic uppercase truncate">{item.symbol.replace('=X', '')}</h4>
          <p className={`text-[10px] font-black italic ${isUp ? 'text-emerald-500' : 'text-rose-400'}`}>
            {isUp ? '+' : ''}{Number(item.change).toFixed(2)}%
          </p>
        </div>
      </div>
      <div className="text-right space-y-1">
        <p className="text-base font-black italic tracking-tighter text-white">
          {activeTab === 'indian' ? '₹' : '$'}{item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </p>
        <div className="flex items-center justify-end gap-2">
          <button onClick={() => toggleWatchlist(item.symbol)} className={`p-2 rounded-lg ${isWatchlisted ? 'text-yellow-500' : 'text-slate-600'}`}>
            <Star className={`w-3.5 h-3.5 ${isWatchlisted ? 'fill-current' : ''}`} />
          </button>
          <ExternalLink className="w-3 h-3 text-slate-700" />
        </div>
      </div>
    </div>
  );
};
