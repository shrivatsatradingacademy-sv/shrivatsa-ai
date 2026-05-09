import React from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, TrendingUp, TrendingDown, Info } from 'lucide-react';
import { MarketSentiment } from '../../services/intelligenceService';

interface Props {
  sentiment: MarketSentiment;
}

export const SentimentMeter: React.FC<Props> = ({ sentiment }) => {
  const rotation = (sentiment.fearGreedIndex / 100) * 180 - 90;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Bull/Bear Meter */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl md:rounded-[32px] p-4 md:p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 md:p-6 opacity-10 group-hover:opacity-20 transition-opacity">
            <TrendingUp className="w-8 h-8 md:w-12 md:h-12 text-blue-500" />
          </div>
          
          <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-4 md:mb-6 flex items-center gap-2">
            <ShieldAlert className="w-3 h-3 text-blue-500" />
            Market Sentiment Flow
          </p>

          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="space-y-1">
              <p className="text-2xl md:text-3xl font-black text-emerald-400 italic tracking-tighter leading-none">{sentiment.bullishPercent}%</p>
              <p className="text-[8px] md:text-[9px] font-bold text-slate-500 uppercase tracking-widest">Bullish</p>
            </div>
            <div className="text-right space-y-1">
              <p className="text-2xl md:text-3xl font-black text-red-500 italic tracking-tighter leading-none">{sentiment.bearishPercent}%</p>
              <p className="text-[8px] md:text-[9px] font-bold text-slate-500 uppercase tracking-widest">Bearish</p>
            </div>
          </div>

          <div className="h-2 md:h-3 w-full bg-slate-900 rounded-full overflow-hidden flex border border-white/5">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${sentiment.bullishPercent}%` }}
              className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400"
            />
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${sentiment.bearishPercent}%` }}
              className="h-full bg-gradient-to-r from-red-600 to-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
            />
          </div>
        </div>

        {/* Fear & Greed Index */}
        <div className="bg-white/[0.02] border border-white/5 rounded-2xl md:rounded-[32px] p-4 md:p-6 flex flex-col items-center">
          <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-4 md:mb-6 self-start">
            Institutional Psychology
          </p>

          <div className="relative w-40 h-20 md:w-56 md:h-28 mb-4">
            <svg viewBox="0 0 100 50" className="w-full h-full">
              <path 
                d="M 10 50 A 40 40 0 0 1 90 50" 
                fill="none" 
                stroke="#1e293b" 
                strokeWidth="10" 
                strokeLinecap="round"
              />
              <path 
                d="M 10 50 A 40 40 0 0 1 90 50" 
                fill="none" 
                stroke="url(#gaugeGradient)" 
                strokeWidth="10" 
                strokeLinecap="round" 
                strokeDasharray="125.6" 
                strokeDashoffset={125.6 - (125.6 * (sentiment.fearGreedIndex / 100))}
              />
              
              <defs>
                <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="33%" stopColor="#eab308" />
                  <stop offset="66%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
            </svg>

            {/* Labels inside Gauge */}
            <div className="absolute top-1/2 left-2 md:left-4 -translate-y-full text-[6px] md:text-[7px] font-black italic text-red-500/60 uppercase">Fear</div>
            <div className="absolute top-1 md:top-2 left-1/2 -translate-x-1/2 text-[6px] md:text-[7px] font-black italic text-yellow-500/60 uppercase">Neutral</div>
            <div className="absolute top-1/2 right-2 md:right-4 -translate-y-full text-[6px] md:text-[7px] font-black italic text-emerald-500/60 uppercase">Greed</div>

            <motion.div 
              className="absolute bottom-0 left-1/2 w-1 md:w-1.5 h-16 md:h-24 bg-white origin-bottom -translate-x-1/2 rounded-full shadow-[0_0_20px_rgba(255,255,255,0.4)]"
              style={{ rotate: rotation }}
              initial={{ rotate: -90 }}
              animate={{ rotate: rotation }}
              transition={{ type: 'spring', stiffness: 50, damping: 12 }}
            >
              <div className="w-full h-3 md:h-4 bg-blue-500 rounded-full" />
            </motion.div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-4 md:w-6 md:h-6 bg-[#0a0a0f] rounded-full border-2 md:border-4 border-blue-500 shadow-2xl" />
          </div>

          <p className={`text-sm md:text-xl font-black uppercase tracking-widest italic ${
            sentiment.fearGreedIndex > 70 ? 'text-emerald-400' : 
            sentiment.fearGreedIndex < 30 ? 'text-red-400' : 'text-yellow-400'
          }`}>
            {sentiment.fearGreedLabel}
          </p>
          <p className="text-[8px] md:text-[10px] font-bold text-slate-500 mt-1 uppercase tracking-[0.2em]">{sentiment.fearGreedIndex}</p>
        </div>
      </div>

      {/* AI Explanation */}
      <div className="bg-blue-600/5 border border-blue-500/10 rounded-2xl md:rounded-[24px] p-4 md:p-6 relative group overflow-hidden">
        <div className="absolute -right-8 -top-8 w-24 h-24 bg-blue-500/10 blur-3xl rounded-full group-hover:scale-150 transition-transform duration-1000" />
        <div className="flex gap-4 items-start relative z-10">
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-blue-600/20 flex items-center justify-center flex-shrink-0 border border-blue-500/20">
            <Info className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-400" />
          </div>
          <div className="space-y-1">
            <p className="text-[8px] md:text-[9px] font-black text-blue-400 uppercase tracking-[0.3em] italic mb-1">Institutional Breakdown</p>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed italic">
              "{sentiment.explanation}"
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
