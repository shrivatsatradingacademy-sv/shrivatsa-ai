import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { SectorData } from '../../services/intelligenceService';
import { Box, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { marketService, MarketUpdate } from '../../services/marketService';

interface Props {
  sectors: SectorData[];
}

export const MarketHeatmap: React.FC<Props> = ({ sectors }) => {
  const [marketData, setMarketData] = useState<MarketUpdate | null>(marketService.getLastUpdate());

  useEffect(() => {
    return marketService.subscribe((update) => {
      setMarketData(update);
    });
  }, []);

  const getIndexData = (symbol: string) => {
    const market = marketData?.markets.find(m => m.symbol === symbol);
    if (market) return market;
    return marketData?.crypto.find(c => c.symbol === symbol.replace('USDT', '')) || { symbol, price: 0, change: 0 };
  };

  const indices = [
    { name: 'NIFTY 50', symbol: '^NSEI' },
    { name: 'BANK NIFTY', symbol: '^NSEBANK' },
    { name: 'SENSEX', symbol: '^BSESN' },
    { name: 'BTC/USDT', symbol: 'BTCUSDT' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-xl font-black text-white italic tracking-tight uppercase">Institutional Heatmap</h3>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Real-time sector strength allocation</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {sectors.map((sector, idx) => (
          <motion.div
            key={sector.name}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ scale: 1.02, y: -2 }}
            className={`
              relative p-5 rounded-[24px] border transition-all duration-300 overflow-hidden group cursor-pointer
              ${sector.strength > 40 ? 'bg-emerald-500/10 border-emerald-500/20 shadow-lg shadow-emerald-500/5' : 
                sector.strength < -40 ? 'bg-red-500/10 border-red-500/20 shadow-lg shadow-red-500/5' : 
                'bg-white/[0.02] border-white/5 shadow-lg shadow-white/5'}
            `}
          >
            {/* Background Glow */}
            <div className={`
              absolute -right-4 -bottom-4 w-16 h-16 blur-2xl rounded-full opacity-20
              ${sector.strength > 40 ? 'bg-emerald-500' : sector.strength < -40 ? 'bg-red-500' : 'bg-slate-500'}
            `} />

            <div className="relative z-10 flex flex-col h-full justify-between gap-4">
              <div className="flex items-start justify-between">
                <p className="font-black text-sm text-white tracking-widest uppercase italic group-hover:text-blue-400 transition-colors">
                  {sector.name}
                </p>
                <div className={`p-1.5 rounded-lg border ${
                  sector.status === 'Bullish' ? 'bg-emerald-500/20 border-emerald-500/20 text-emerald-400' :
                  sector.status === 'Bearish' ? 'bg-red-500/20 border-red-500/20 text-red-400' :
                  'bg-white/5 border-white/10 text-slate-400'
                }`}>
                  {sector.status === 'Bullish' ? <TrendingUp className="w-3 h-3" /> : 
                   sector.status === 'Bearish' ? <TrendingDown className="w-3 h-3" /> : 
                   <Minus className="w-3 h-3" />}
                </div>
              </div>

              <div>
                <p className={`text-2xl font-black italic tracking-tighter ${
                  sector.strength > 0 ? 'text-emerald-400' : 
                  sector.strength < 0 ? 'text-red-400' : 'text-slate-400'
                }`}>
                  {sector.strength > 0 ? '+' : ''}{sector.strength}
                  <span className="text-[10px] ml-1 opacity-50 not-italic uppercase tracking-widest font-black">Score</span>
                </p>
                <div className="mt-2 h-1 w-full bg-black/40 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(Math.abs(sector.strength), 100)}%` }}
                    className={`h-full ${sector.strength > 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                  />
                </div>
                <div className="flex justify-between items-center mt-1">
                  <p className="text-[7px] font-black uppercase text-slate-600 tracking-widest leading-none">Momentum</p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Indices Grid - Important for verification */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {indices.map((item) => {
          const data = getIndexData(item.symbol);
          const isUp = (data?.change || 0) >= 0;
          
          return (
            <div key={item.name} className="bg-white/[0.01] border border-white/5 rounded-2xl p-3 flex items-center justify-between group hover:bg-white/[0.03] transition-all">
               <div className="flex items-center gap-2">
                 <div className="w-7 h-7 rounded-lg bg-blue-600/10 border border-blue-500/10 flex items-center justify-center">
                   <Box className="w-3.5 h-3.5 text-blue-500" />
                 </div>
                 <div className="flex flex-col">
                   <span className="text-[8px] font-black text-white italic tracking-widest uppercase">{item.name}</span>
                   <span className="text-[8px] font-mono text-slate-500 leading-none">{data?.price ? data.price.toLocaleString() : '---'}</span>
                 </div>
               </div>
               <div className="text-right">
                 <span className={`text-[9px] font-black italic block ${isUp ? 'text-emerald-400' : 'text-red-400'}`}>
                   {isUp ? '+' : ''}{data?.change != null ? data.change.toFixed(2) : '0.00'}%
                 </span>
               </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
