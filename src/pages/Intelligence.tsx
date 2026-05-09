import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, Zap, ShieldCheck, Activity, Globe, Scale, TrendingUp, TrendingDown } from 'lucide-react';
import { getMarketIntelligence, IntelligenceData } from '../services/intelligenceService';
import { marketService } from '../services/marketService';
import { SentimentMeter } from '../components/Intelligence/SentimentMeter';
import { MarketHeatmap } from '../components/Intelligence/MarketHeatmap';
import { VoiceAssistant } from '../components/Intelligence/VoiceAssistant';

export default function Intelligence() {
  const [data, setData] = useState<IntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchIntelligence = async () => {
    setRefreshing(true);
    try {
      const marketContext = await marketService.fetchInitialData();
      const result = await getMarketIntelligence(marketContext);
      setData(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchIntelligence();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
        <div className="relative">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
            className="w-20 h-20 border-t-2 border-r-2 border-blue-500/10 border-t-blue-500 rounded-full"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <Zap className="w-6 h-6 text-blue-500 animate-pulse" />
          </div>
        </div>
        <div className="text-center space-y-1">
          <p className="text-[10px] font-black text-blue-400 uppercase tracking-[0.4em] italic">Synchronizing Data</p>
          <p className="text-sm text-slate-500 italic">Consulting institutional liquidity pools...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
        <div className="space-y-1 md:space-y-2">
          <div className="flex items-center gap-2 md:gap-3">
             <div className="p-1.5 md:p-2 rounded-xl bg-blue-600/10 border border-blue-500/10">
               <Zap className="w-3.5 h-3.5 md:w-5 md:h-5 text-blue-500 shadow-glow" />
             </div>
             <h1 className="text-xl md:text-5xl font-black bg-gradient-to-r from-white to-white/40 bg-clip-text text-transparent italic tracking-tighter uppercase leading-none">
               Market Intelligence
             </h1>
          </div>
          <p className="text-slate-500 text-[10px] md:text-sm italic flex flex-wrap items-center gap-2">
            AI-powered institutional analysis. 
            <span className="flex items-center gap-1.5">
              <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
              <span className="text-green-500/80 uppercase font-black tracking-widest text-[8px] md:text-[10px]">Realtime Active</span>
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={fetchIntelligence}
            disabled={refreshing}
            className="flex-1 md:flex-initial flex items-center justify-center gap-2 bg-white/[0.03] border border-white/5 hover:border-blue-500/30 px-4 md:px-6 py-2.5 md:py-3 rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-widest italic transition-all group"
          >
            <RefreshCw className={`w-3 h-3 text-blue-400 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing...' : 'Force Sync'}
          </button>
        </div>
      </div>

      {/* Global Indicators Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 md:gap-3">
        {data.indicators.map((item, i) => {
          const isUp = item.trend.startsWith('+') || item.trend.toLowerCase().includes('bullish') || item.trend.toLowerCase().includes('strong');
          const Icon = i % 3 === 0 ? Globe : (i % 3 === 1 ? Activity : Scale);
          
          return (
            <motion.div 
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className="bg-white/[0.02] border border-white/5 p-3 md:p-4 rounded-xl md:rounded-2xl flex flex-col justify-between h-24 md:h-28 hover:bg-white/[0.04] transition-all cursor-default relative overflow-hidden group"
            >
               <div className="absolute top-0 right-0 p-1 md:p-2 opacity-5 group-hover:opacity-10 transition-opacity">
                 <Icon className="w-8 h-8 md:w-12 md:h-12" />
               </div>
               <div className="flex items-center justify-between relative z-10">
                 <div className="p-0.5 px-1.5 rounded-md bg-white/5 border border-white/10">
                   <p className="text-[7px] md:text-[8px] font-black text-slate-500 uppercase tracking-tighter">{item.label}</p>
                 </div>
                 <div className={`flex items-center gap-1 text-[7px] md:text-[8px] font-black uppercase italic ${isUp ? 'text-emerald-500' : 'text-red-500'}`}>
                   {item.trend}
                 </div>
               </div>
               <div className="relative z-10 mt-2">
                 <p className="text-base md:text-lg font-mono font-bold text-white tracking-tighter">{item.value}</p>
                 <div className="h-0.5 w-full bg-white/5 rounded-full mt-1.5 md:mt-2 overflow-hidden">
                   <motion.div 
                     initial={{ x: '-100%' }}
                     animate={{ x: '0%' }}
                     className={`h-full w-2/3 ${isUp ? 'bg-emerald-500/50' : 'bg-red-500/50'}`}
                   />
                 </div>
               </div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-1 gap-10">
        {data && <SentimentMeter sentiment={data.sentiment} />}
        {data && <MarketHeatmap sectors={data.sectors} />}
      </div>

      <VoiceAssistant context={data || undefined} />
    </div>
  );
}
