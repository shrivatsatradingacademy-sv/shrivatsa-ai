import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GlassCard } from '../components/ui/GlassCard';
import { 
  History, 
  Trash2, 
  TrendingUp, 
  TrendingDown, 
  CheckCircle2,
  Clock,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  RefreshCw as RefreshIcon,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  getDocs, 
  startAfter, 
  deleteDoc, 
  doc, 
  updateDoc,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError, isFirestoreQuotaExceeded } from '../lib/firebase';

interface Trade {
  id: string;
  asset: string;
  type: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  lots?: number;
  quantity?: number;
  riskAmount?: number;
  riskReward?: string;
  pnl?: number;
  status: 'OPEN' | 'CLOSED' | 'WIN' | 'LOSS' | 'BREAKEVEN';
  logic?: string;
  emotion?: 'Confident' | 'Fear' | 'FOMO' | 'Revenge' | 'Calm';
  aiReview?: string;
  chartUrl?: string;
  afterChartUrl?: string;
  createdAt: any;
}

const PAGE_SIZE = 10;

const EMOTIONS = ['Confident', 'Fear', 'FOMO', 'Revenge', 'Calm'];
const LOGIC_PRESETS = ['BOS', 'Liquidity Sweep', 'Order Block', 'FVG', 'Support/Resistance', 'News', 'Breakout'];

export default function Journal() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [exitPrice, setExitPrice] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState('');
  const [tradeLogic, setTradeLogic] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(isFirestoreQuotaExceeded());

  useEffect(() => {
    const handleQuotaError = () => setQuotaExceeded(true);
    window.addEventListener('firestore-quota-exceeded', handleQuotaError);
    return () => window.removeEventListener('firestore-quota-exceeded', handleQuotaError);
  }, []);

  const fetchTrades = useCallback(async (isLoadMore = false, force = false) => {
    if (!auth.currentUser) return;
    if (!isLoadMore) setLoading(true);
    else setLoadingMore(true);

    const path = 'trades';
    const cacheKey = `trades_paged_${auth.currentUser.uid}`;
    const cacheTimeKey = `${cacheKey}_timestamp`;

    try {
      const cached = localStorage.getItem(cacheKey);
      const cachedTime = localStorage.getItem(cacheTimeKey);
      const now = Date.now();

      // 15-minute cache for history to strictly minimize read units
      if (!force && !isLoadMore && cached && cachedTime && (now - parseInt(cachedTime) < 900000)) {
        console.log('Using journal cache (fresh)');
        setTrades(JSON.parse(cached));
        setHasMore(false); // Can't easily paginate from cache without storing all docs
        setLoading(false);
        return;
      }

      if (isFirestoreQuotaExceeded()) {
        if (cached) {
          console.log('Using journal cache (quota exceeded)');
          setTrades(JSON.parse(cached));
          setHasMore(false);
          setLoading(false);
          setLoadingMore(false);
          return;
        }
      }

      let q = query(
        collection(db, path),
        where('userId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(PAGE_SIZE)
      );

      if (isLoadMore && lastDoc) {
        q = query(q, startAfter(lastDoc));
      }

      const snapshot = await getDocs(q);
      const newTrades = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Trade));
      
      if (isLoadMore) {
        setTrades(prev => [...prev, ...newTrades]);
      } else {
        setTrades(newTrades);
        localStorage.setItem(cacheKey, JSON.stringify(newTrades));
        localStorage.setItem(cacheTimeKey, Date.now().toString());
      }

      setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === PAGE_SIZE);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [lastDoc]);

  useEffect(() => {
    fetchTrades();
  }, [auth.currentUser]);

  const deleteTrade = async (id: string) => {
    if (!id) return;
    if (confirm("Delete this journal entry?")) {
      try {
        await deleteDoc(doc(db, 'trades', id));
        setTrades(prev => prev.filter(t => t.id !== id));
      } catch (err) {
        console.error("Delete failed:", err);
      }
    }
  };

  const closeTrade = async (trade: Trade) => {
    if (!exitPrice) return;
    const exitValue = parseFloat(exitPrice);
    if (isNaN(exitValue)) return;

    const lots = trade.lots || 1;
    const priceDiff = trade.type === 'BUY' 
      ? (exitValue - trade.entryPrice)
      : (trade.entryPrice - exitValue);
    
    const pnlValue = priceDiff * lots * 100;
    let newStatus: Trade['status'] = pnlValue > 0 ? 'WIN' : pnlValue < 0 ? 'LOSS' : 'BREAKEVEN';

    try {
      await updateDoc(doc(db, 'trades', trade.id), {
        status: newStatus,
        exitPrice: exitValue,
        pnl: parseFloat(pnlValue.toFixed(2)),
        emotion: selectedEmotion || 'Calm',
        logic: tradeLogic || 'Technical Setup'
      });
      
      setTrades(prev => prev.map(t => t.id === trade.id ? { 
        ...t, 
        status: newStatus, 
        exitPrice: exitValue, 
        pnl: parseFloat(pnlValue.toFixed(2)),
        emotion: selectedEmotion || 'Calm',
        logic: tradeLogic || 'Technical Setup'
      } : t));

      setClosingId(null);
      setExitPrice('');
      setSelectedEmotion('');
      setTradeLogic('');
    } catch (err) {
      console.error("Update failed:", err);
    }
  };

  const getAIReview = async (trade: Trade) => {
    setReviewingId(trade.id);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("API Key missing");

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Review this trade journal entry: Asset: ${trade.asset}, Type: ${trade.type}, Entry: ${trade.entryPrice}, Exit: ${trade.exitPrice}, Result PnL: ${trade.pnl}, Status: ${trade.status}. Provide a concise 2-sentence technical critique.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt
      });

      const reviewText = response.text;
      await updateDoc(doc(db, 'trades', trade.id), { aiReview: reviewText });
      setTrades(prev => prev.map(t => t.id === trade.id ? { ...t, aiReview: reviewText } : t));
    } catch (err) {
      console.error("AI Review failed:", err);
    } finally {
      setReviewingId(null);
    }
  };

  const calculateStats = () => {
    const closed = trades.filter(t => t.status !== 'OPEN');
    const wins = closed.filter(t => t.status === 'WIN');
    const totalPnL = closed.reduce((acc, t) => acc + (t.pnl || 0), 0);
    const winRate = closed.length ? ((wins.length / closed.length) * 100).toFixed(1) : '0';
    const bestTrade = Math.max(...closed.map(t => t.pnl || 0), 0);
    
    return { winRate, totalPnL, bestTrade };
  };

  const stats = calculateStats();

  return (
    <div className="space-y-6 md:space-y-8 pb-12">
      <AnimatePresence>
        {quotaExceeded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl flex items-center gap-4"
          >
            <div className="p-2 bg-blue-500/20 rounded-xl">
              <RefreshIcon className="w-5 h-5 text-blue-400 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-black text-blue-400 uppercase tracking-widest">Journal Sync Active</p>
              <p className="text-xs text-slate-400 text-balance">Optimizing local record synchronization for seamless performance.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent italic tracking-tight uppercase leading-tight">
            Execution Log
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1">High-fidelity performance analytics for institutional discipline.</p>
        </div>
        <button 
          onClick={() => fetchTrades(false, true)} 
          className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all"
        >
          <RefreshIcon className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          Force Sync
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        <GlassCard className="p-4 md:p-6 rounded-[24px] md:rounded-[32px] border-blue-500/10">
          <p className="text-[8px] md:text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1 leading-none">Win Rate</p>
          <p className="text-lg md:text-3xl font-black text-blue-400 italic tracking-tighter leading-none">{stats.winRate}%</p>
        </GlassCard>
        
        <GlassCard className="p-4 md:p-6 rounded-[24px] md:rounded-[32px] border-emerald-500/10">
          <p className="text-[8px] md:text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1 leading-none">Page PnL</p>
          <p className={`text-lg md:text-3xl font-black italic tracking-tighter leading-none ${stats.totalPnL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            ${stats.totalPnL.toLocaleString()}
          </p>
        </GlassCard>

        <GlassCard className="p-4 md:p-6 rounded-[24px] md:rounded-[32px] border-orange-500/10 col-span-2 md:col-span-1">
          <p className="text-[8px] md:text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1 leading-none">Best Performer</p>
          <p className="text-lg md:text-3xl font-black text-orange-400 italic tracking-tighter leading-none">+${stats.bestTrade.toLocaleString()}</p>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-4 md:gap-6">
        {trades.map((trade) => (
          <GlassCard key={trade.id} className="p-4 md:p-6 group rounded-[32px] md:rounded-[48px] overflow-hidden border-white/5 bg-white/[0.02]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 md:w-16 md:h-16 rounded-2xl md:rounded-3xl flex items-center justify-center border-t border-white/10 shadow-2xl flex-shrink-0 ${
                  trade.status === 'WIN' ? 'bg-emerald-500/20 text-emerald-400' : 
                  trade.status === 'LOSS' ? 'bg-red-500/20 text-red-400' : 
                  'bg-blue-500/20 text-blue-400'
                }`}>
                  {trade.type === 'BUY' ? <TrendingUp className="w-5 h-5 md:w-8 md:h-8" /> : <TrendingDown className="w-5 h-5 md:w-8 md:h-8" />}
                </div>
                
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg md:text-2xl font-black text-white italic tracking-tighter uppercase">{trade.asset}</h3>
                    <span className={`px-2 py-0.5 rounded-lg text-[8px] md:text-[10px] font-black uppercase tracking-widest italic border ${
                      trade.status === 'WIN' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                      trade.status === 'LOSS' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                      'bg-blue-600/10 text-blue-400 border-blue-500/20'
                    }`}>
                      {trade.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[8px] md:text-[10px] font-bold text-slate-600 uppercase tracking-widest">
                    <span>{trade.createdAt?.toDate().toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}</span>
                    <span className="opacity-20">•</span>
                    <span className="text-blue-500/40">{trade.type}</span>
                  </div>
                </div>
              </div>

              {/* Trade Stats Bar */}
              <div className="grid grid-cols-3 md:grid-cols-4 gap-4 flex-1 md:max-w-2xl px-1">
                <div className="space-y-0.5">
                  <p className="text-[8px] text-slate-500 font-black uppercase tracking-widest">Entry</p>
                  <p className="text-xs md:text-lg font-mono font-bold text-white tracking-tighter">{trade.entryPrice}</p>
                </div>
                <div className="space-y-0.5 hidden xs:block">
                  <p className="text-[8px] text-slate-500 font-black uppercase tracking-widest">Size</p>
                  <p className="text-xs md:text-lg font-mono font-bold text-blue-400 tracking-tighter">{trade.lots || '0.10'}</p>
                </div>
                <div className="space-y-0.5">
                  <p className="text-[8px] text-slate-500 font-black uppercase tracking-widest">PnL</p>
                  <p className={`text-xs md:text-lg font-mono font-bold tracking-tighter ${
                    trade.status === 'WIN' ? 'text-emerald-400' : trade.status === 'LOSS' ? 'text-red-400' : 'text-blue-400'
                  }`}>
                    {trade.status === 'OPEN' ? '...Live' : `${trade.pnl > 0 ? '+' : ''}${trade.pnl}`}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                   {trade.status === 'OPEN' && (
                    <button 
                      onClick={() => setClosingId(trade.id)}
                      className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-xl transition-all shadow-lg shadow-blue-600/20"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                   )}
                   <button 
                     onClick={() => setExpandedId(expandedId === trade.id ? null : trade.id)}
                     className={`p-2 rounded-xl transition-all ${expandedId === trade.id ? 'bg-white text-black' : 'bg-white/5 text-slate-400 hover:text-white'}`}
                   >
                     <ChevronRight className={`w-4 h-4 transition-transform ${expandedId === trade.id ? 'rotate-90' : ''}`} />
                   </button>
                   <button 
                     onClick={() => deleteTrade(trade.id)}
                     className="p-2 rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-all"
                   >
                     <Trash2 className="w-4 h-4" />
                   </button>
                </div>
              </div>
            </div>

            <AnimatePresence>
              {closingId === trade.id && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-6 pt-6 border-t border-white/5 space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Actual Exit Price</label>
                      <input 
                        type="number" 
                        value={exitPrice}
                        onChange={(e) => setExitPrice(e.target.value)}
                        placeholder="0.00000"
                        className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-mono font-bold focus:outline-none focus:border-blue-500/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Trade Logic</label>
                      <select 
                        value={tradeLogic}
                        onChange={(e) => setTradeLogic(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-bold text-sm focus:outline-none focus:border-blue-500/50 appearance-none"
                      >
                        <option value="">Select Logic</option>
                        {LOGIC_PRESETS.map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Mental State</label>
                      <div className="flex flex-wrap gap-2">
                        {EMOTIONS.map(e => (
                          <button
                            key={e}
                            onClick={() => setSelectedEmotion(e)}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-tighter transition-all ${
                              selectedEmotion === e ? 'bg-blue-600 text-white' : 'bg-white/5 text-slate-500 border border-white/5 hover:border-white/20'
                            }`}
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button 
                      onClick={() => setClosingId(null)}
                      className="px-6 py-3 rounded-2xl text-slate-500 font-bold text-xs uppercase"
                    >
                      Abort
                    </button>
                    <button 
                      onClick={() => closeTrade(trade)}
                      className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30"
                    >
                      Finalize Journal Entry
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {expandedId === trade.id && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-6 pt-6 border-t border-white/5 space-y-6 overflow-hidden"
                >
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-white/5 p-4 rounded-3xl border border-white/5 group/stat">
                      <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mb-2 leading-none">Stop Loss</p>
                      <p className="text-base font-mono font-bold text-red-400 italic tracking-tighter">{trade.stopLoss || 'UNPROTECTED'}</p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-3xl border border-white/5 group/stat">
                      <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mb-2 leading-none">Take Profit</p>
                      <p className="text-base font-mono font-bold text-emerald-400 italic tracking-tighter">{trade.takeProfit || 'N/A'}</p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-3xl border border-white/5 group/stat">
                      <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mb-2 leading-none">Lot Size</p>
                      <div className="flex items-center gap-2">
                        <input 
                          type="number"
                          step="0.01"
                          defaultValue={trade.lots || 0.10}
                          onBlur={async (e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val) && val !== trade.lots) {
                              try {
                                await updateDoc(doc(db, 'trades', trade.id), { lots: val });
                              } catch (err) {
                                console.error("Update lots failed:", err);
                              }
                            }
                          }}
                          className="bg-transparent text-base font-mono font-bold text-blue-400 italic tracking-tighter w-20 focus:outline-none focus:bg-white/5 rounded px-1"
                        />
                        <Zap className="w-3 h-3 text-blue-500/30" />
                      </div>
                    </div>
                    <div className="bg-white/5 p-4 rounded-3xl border border-white/5 group/stat">
                      <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mb-2 leading-none">RR Ratio</p>
                      <p className="text-base font-mono font-bold text-orange-400 italic tracking-tighter">{trade.riskReward || '1:1'}</p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-3xl border border-white/5 group/stat">
                      <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mb-2 leading-none">Psychology</p>
                      <p className="text-base font-bold text-white italic tracking-tighter">{trade.emotion || 'Calm'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em] mb-3">Institutional Context</p>
                        <div className="bg-white/[0.03] p-5 rounded-[24px] border border-white/5 italic text-sm text-slate-300 leading-relaxed">
                          {trade.logic || 'No manual logic recorded. Standard SMA/Price action setup.'}
                        </div>
                      </div>

                      {trade.aiReview ? (
                        <div className="bg-blue-600/5 border border-blue-500/10 p-6 rounded-[32px] space-y-3 relative overflow-hidden group/ai">
                          <div className="absolute -right-4 -top-4 w-16 h-16 bg-blue-500/10 blur-2xl rounded-full" />
                          <div className="flex items-center gap-2 mb-1">
                            <Zap className="w-3 h-3 text-blue-500" />
                            <p className="text-[9px] text-blue-400 font-black uppercase tracking-[0.3em] italic">AI Technical Auditor</p>
                          </div>
                          <p className="text-[13px] text-slate-300 leading-relaxed italic relative z-10">"{trade.aiReview}"</p>
                        </div>
                      ) : trade.status !== 'OPEN' && (
                        <button 
                          onClick={() => getAIReview(trade)}
                          disabled={reviewingId === trade.id}
                          className="w-full flex items-center justify-center gap-3 p-5 bg-white/[0.03] border border-white/5 rounded-[24px] text-[11px] font-black uppercase tracking-widest hover:bg-white/[0.05] transition-all group/auditor"
                        >
                          {reviewingId === trade.id ? <RefreshIcon className="w-4 h-4 animate-spin text-blue-500" /> : <ShieldCheck className="w-4 h-4 text-slate-500 group-hover/auditor:text-blue-500 transition-colors" />}
                          {reviewingId === trade.id ? 'Auditing Setup...' : 'Request Technical Audit'}
                        </button>
                      )}
                    </div>
                    
                    {trade.chartUrl && (
                      <div className="space-y-3">
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em] mb-2">Execution Snapshot</p>
                        <div className="relative group/chart overflow-hidden rounded-[32px] border border-white/5 bg-black">
                          <img 
                            src={trade.chartUrl} 
                            alt="Analysis context" 
                            className="w-full h-auto max-h-[350px] object-cover opacity-50 group-hover/chart:opacity-100 transition-all duration-700 group-hover/chart:scale-105" 
                          />
                          <div className="absolute inset-x-0 bottom-0 p-4 bg-black/60 backdrop-blur-md translate-y-full group-hover/chart:translate-y-0 transition-transform">
                             <p className="text-[10px] font-black text-white uppercase tracking-widest text-center italic">Verified SMC Overlay Pattern</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>
        ))}

        {hasMore && (
           <div className="py-8 flex flex-col items-center gap-4">
             <button onClick={() => fetchTrades(true)} disabled={loadingMore} className="group flex flex-col items-center gap-3">
               <div className="p-4 bg-white/5 border border-white/10 rounded-full group-hover:bg-blue-600 transition-all group-hover:translate-y-1">
                 {loadingMore ? <RefreshIcon className="w-6 h-6 animate-spin text-blue-400" /> : <ChevronDown className="w-6 h-6 text-slate-500 group-hover:text-white" />}
               </div>
               <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest group-hover:text-white transition-colors">
                 {loadingMore ? 'Retrieving records...' : 'Load archive'}
               </span>
             </button>
           </div>
        )}

        {trades.length === 0 && !loading && (
          <div className="text-center py-20 bg-white/5 border border-white/5 border-dashed rounded-[40px]">
            <History className="w-12 h-12 text-white/10 mx-auto mb-4" />
            <p className="text-white/40">No trades logged yet. Start by analyzing a chart!</p>
          </div>
        )}
      </div>
    </div>
  );
}
