import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GlassCard } from '../components/ui/GlassCard';
import { 
  Upload, 
  X, 
  Scan, 
  TrendingUp, 
  TrendingDown, 
  Target, 
  ShieldAlert, 
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  BookOpen,
  RefreshCw as RefreshIcon,
  Zap,
  Activity
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { NewsTicker } from '../components/NewsTicker';

interface AnalysisResult {
  market: string;
  trend: string;
  confidence: number;
  explanation: string;
  tradeSetup: {
    entry: number;
    stopLoss: number;
    takeProfit: number[];
    riskReward: string;
  };
  structure: {
    bos: boolean;
    choch: boolean;
    details: string;
  };
  liquidityLevels: Array<{
    level: number;
    type: 'BSL' | 'SSL' | 'POI' | 'OB' | 'FVG';
    description: string;
    yCoord: number; // Normalized Y coordinate (0 to 1, where 0 is top)
  }>;
  liquidityHunt: {
    hunted: boolean;
    details: string;
  };
}

export default function Analyze() {
  const [image, setImage] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleQuotaError = () => setQuotaExceeded(true);
    window.addEventListener('firestore-quota-exceeded', handleQuotaError);
    return () => window.removeEventListener('firestore-quota-exceeded', handleQuotaError);
  }, []);

  const handleFile = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setImage(e.target?.result as string);
        setResult(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setAnalyzing(true);
    setError(null);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Gemini API Key is not configured. Please check your environment settings.");
      }

      const ai = new GoogleGenAI({ apiKey });
      const base64Data = image.split(',')[1] || image;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              {
                text: `You are an elite Institutional Trader specializing in SMC (Smart Money Concepts) and ICT (Inner Circle Trader) methodologies. 
                Your task is to perform an exhaustive analysis of this chart with 99% precision. Focus on high-probability setups only.

                1. **Structural Integrity**: Identify the current internal and swing structure (BOS/CHOCH/MSS).
                2. **Liquidity Analysis**: Locate where the 'retail' stop losses are (Buy-Side/Sell-Side Liquidity). Has there been a clear Liquidity Sweep (Hunt)?
                3. **Visual Coordinates**: For all Liquidity Levels (BSL/SSL), provide a normalized 'yCoord' (a value from 0.0 to 1.0, where 0.0 is the very top of the image and 1.0 is the very bottom) indicating where that horizontal price line should be drawn on the chart image.
                4. **Point of Interest (POI)**: Find the most significant Order Block or Fair Value Gap (FVG) where institutional displacement originated.
                5. **Market Bias**: Determine if the market is in a Premium or Discount zone using Fibonacci OTE levels.
                6. **Trade Execution Strategy**: 
                   - Provide an entry ONLY if a liquidity sweep has occurred followed by a Market Structure Shift (MSS) on the lower timeframes shown.
                   - Entry must be at the 50% equilibrium of the recent displacement leg or a high-probability FVG.
                   - Stop Loss must be placed strictly below/above the Liquidity Hunt candle.
                   - Take Profit targets must be the next major Liquidity Draw (BSL or SSL).

                Return the data in the specified JSON format. Be extremely critical. If the setup is low quality, lower the confidence score.`,
              },
              {
                inlineData: {
                  mimeType: "image/png",
                  data: base64Data,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              market: { type: Type.STRING },
              trend: { type: Type.STRING },
              support: { type: Type.ARRAY, items: { type: Type.NUMBER } },
              resistance: { type: Type.ARRAY, items: { type: Type.NUMBER } },
              liquidityLevels: { 
                type: Type.ARRAY, 
                items: { 
                  type: Type.OBJECT,
                  properties: {
                    level: { type: Type.NUMBER },
                    type: { type: Type.STRING, enum: ['BSL', 'SSL', 'POI', 'OB', 'FVG'] },
                    description: { type: Type.STRING },
                    yCoord: { type: Type.NUMBER, description: "Normalized Y-coordinate from 0 (top) to 1 (bottom)" }
                  },
                  required: ["level", "type", "description", "yCoord"]
                } 
              },
              liquidityHunt: { 
                type: Type.OBJECT,
                properties: {
                  hunted: { type: Type.BOOLEAN },
                  details: { type: Type.STRING }
                }
              },
              orderBlocks: { type: Type.ARRAY, items: { type: Type.STRING } },
              structure: { 
                type: Type.OBJECT, 
                properties: {
                  bos: { type: Type.BOOLEAN },
                  choch: { type: Type.BOOLEAN },
                  details: { type: Type.STRING }
                }
              },
              tradeSetup: {
                type: Type.OBJECT,
                properties: {
                  entry: { type: Type.NUMBER },
                  stopLoss: { type: Type.NUMBER },
                  takeProfit: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                  riskReward: { type: Type.STRING }
                }
              },
              confidence: { type: Type.NUMBER },
              explanation: { type: Type.STRING }
            },
            required: ["market", "trend", "tradeSetup", "confidence", "explanation", "liquidityLevels", "liquidityHunt"]
          }
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("No response from AI");
      }

      const analysis = JSON.parse(responseText);
      setResult(analysis);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "AI analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  const [saving, setSaving] = useState(false);
  const [lots, setLots] = useState('0.10');
  const [accountBalance, setAccountBalance] = useState('10000');
  const [riskPercent, setRiskPercent] = useState('1');

  const calculateLots = () => {
    if (!result) return;
    const balance = parseFloat(accountBalance);
    const risk = parseFloat(riskPercent);
    const stopLossDistance = Math.abs(result.tradeSetup.entry - result.tradeSetup.stopLoss);
    if (!stopLossDistance) return;

    // Standard formula: (Balance * Risk%) / (SL Distance * 100)
    // Multilpier 100 for standard FX feel
    const riskAmount = balance * (risk / 100);
    const proposedLots = riskAmount / (stopLossDistance * 100);
    setLots(proposedLots.toFixed(2));
  };

  const saveTrade = async () => {
    if (!result) return;
    if (!auth.currentUser) {
      setError("Please sign in to save trades to your journal.");
      return;
    }
    
    setSaving(true);
    const path = 'trades';
    try {
      const chartUrl = image && image.length < 900000 ? image : null;
      const lotValue = parseFloat(lots) || 0.01;
      const riskAmt = parseFloat(accountBalance) * (parseFloat(riskPercent) / 100);

      await addDoc(collection(db, path), {
        userId: auth.currentUser.uid,
        asset: result.market,
        type: result.trend?.toLowerCase()?.includes('bull') ? 'BUY' : 'SELL',
        entryPrice: result.tradeSetup.entry,
        stopLoss: result.tradeSetup.stopLoss,
        takeProfit: result.tradeSetup.takeProfit[0],
        lots: lotValue,
        riskAmount: riskAmt,
        riskReward: result.tradeSetup.riskReward,
        status: 'OPEN',
        logic: result.explanation.substring(0, 100),
        chartUrl: chartUrl,
        createdAt: serverTimestamp()
      });
      setResult(null);
      setImage(null);
      alert("Trade successfully committed to journal.");
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 md:space-y-8 pb-12">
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
              <p className="text-sm font-black text-blue-400 uppercase tracking-widest leading-none mb-1">Analyzer Online</p>
              <p className="text-[10px] md:text-xs text-slate-400 text-balance">Institutional scanning is active. AI processing unaffected by sync status.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="-mx-4 md:-mx-8">
        <NewsTicker />
      </div>

      <div className="text-center space-y-1.5 md:space-y-2">
        <h1 className="text-xl md:text-4xl font-black bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent italic uppercase tracking-tighter leading-none">
          SMC Intelligence Scan
        </h1>
        <p className="text-slate-500 text-[10px] md:text-sm max-w-[200px] mx-auto md:max-w-none underline decoration-blue-500/20 underline-offset-4 italic">Advanced Institutional Liquidity Analysis</p>
      </div>

      {!image ? (
        <motion.div
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            handleFile(file);
          }}
          className="h-48 md:h-80 border-2 border-dashed border-white/10 rounded-[28px] md:rounded-[40px] bg-white/5 hover:bg-white/10 transition-all flex flex-col items-center justify-center cursor-pointer group px-4 text-center"
        >
          <div className="p-4 md:p-6 bg-blue-500/20 rounded-full mb-3 md:mb-6 group-hover:scale-110 transition-transform">
            <Upload className="w-6 h-6 md:w-10 md:h-10 text-blue-500 shadow-glow" />
          </div>
          <p className="text-sm md:text-lg font-black text-white italic uppercase tracking-tight">Upload Screenshot</p>
          <p className="text-[8px] md:text-sm text-white/30 mt-1.5 font-black tracking-widest uppercase">Institutional Engine Ready</p>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={(e) => e.target.files && handleFile(e.target.files[0])}
            className="hidden" 
            accept="image/*"
          />
        </motion.div>
      ) : (
        <div className="space-y-6 md:space-y-8">
          <GlassCard className="relative p-0 overflow-hidden group rounded-[24px] md:rounded-[32px] bg-[#0a0a0f]">
            <div className="relative flex items-center justify-center min-h-[300px]">
              <img 
                src={image} 
                alt="Chart" 
                className="w-full h-auto max-h-[600px] object-contain block" 
              />
              
              {/* Liquidity Overlay Layer */}
              {result && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  {/* SVG Lines */}
                  <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
                    {result.liquidityLevels.map((l, i) => {
                      const isBSL = l.type === 'BSL';
                      const isSSL = l.type === 'SSL';
                      const color = isBSL ? '#10b981' : isSSL ? '#f43f5e' : '#3b82f6';
                      const glowColor = isBSL ? 'rgba(16,185,129,0.3)' : isSSL ? 'rgba(244,63,94,0.3)' : 'rgba(59,130,246,0.3)';
                      const yPos = l.yCoord * 100;
                      
                      return (
                        <g key={i}>
                          <line 
                            x1="0" 
                            y1={yPos} 
                            x2="100" 
                            y2={yPos} 
                            stroke={glowColor} 
                            strokeWidth="1.5" 
                            className="blur-[2px]"
                          />
                          <line 
                            x1="0" 
                            y1={yPos} 
                            x2="100" 
                            y2={yPos} 
                            stroke={color} 
                            strokeWidth="0.5" 
                            strokeDasharray="1,1"
                            className="opacity-80"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* HTML Labels (placed outside SVG to avoid distortion) */}
                  {result.liquidityLevels.map((l, i) => {
                    const isBSL = l.type === 'BSL';
                    const isSSL = l.type === 'SSL';
                    const color = isBSL ? '#10b981' : isSSL ? '#f43f5e' : '#3b82f6';
                    
                    return (
                      <div 
                        key={i}
                        className="absolute right-0 -translate-y-1/2 flex items-center gap-1 pr-1 md:pr-3"
                        style={{ top: `${l.yCoord * 100}%` }}
                      >
                        <div 
                          className="px-1.5 py-0.5 rounded border border-white/10 shadow-lg"
                          style={{ backgroundColor: color }}
                        >
                          <span className="text-[7px] md:text-[9px] font-black text-white uppercase leading-none tracking-tighter">
                            {l.type}
                          </span>
                        </div>
                        <div className="bg-black/80 backdrop-blur-md px-1.5 py-0.5 rounded border border-white/10 shadow-lg">
                          <span className="text-[7px] md:text-[9px] font-black text-white italic leading-none whitespace-nowrap">
                            {l.level.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button 
              onClick={() => {
                setImage(null);
                setResult(null);
              }}
              className="absolute top-4 right-4 p-2 bg-black/60 backdrop-blur-md rounded-full hover:bg-red-500 transition-colors z-10"
            >
              <X className="w-5 h-5 text-white" />
            </button>
            <div className="absolute inset-x-0 bottom-0 p-4 md:p-6 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center md:justify-between">
              <button 
                onClick={handleAnalyze}
                disabled={analyzing}
                className="w-full md:w-auto flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-white/10 text-white px-8 py-3.5 rounded-2xl font-black text-sm transition-all shadow-lg shadow-blue-600/30 active:scale-95"
              >
                {analyzing ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <Scan className="w-5 h-5" />
                )}
                {analyzing ? 'SCANNING SMC STRUCTURE...' : 'RUN SMC SCAN'}
              </button>
            </div>
          </GlassCard>

          {error && (
            <GlassCard className="border-red-500/30 bg-red-500/5 flex items-center gap-4 py-4 px-6 rounded-2xl">
              <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0" />
              <p className="text-red-200 text-xs md:text-sm font-medium">{error}</p>
            </GlassCard>
          )}

          <AnimatePresence>
            {result && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                {/* Result Summary */}
                <div className="md:col-span-2">
                  <AnimatePresence>
                    {result.liquidityHunt?.hunted && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        className="mb-6"
                      >
                        <GlassCard intensity="high" className="bg-orange-500/10 border-orange-500/30 overflow-hidden relative p-6 rounded-[24px]">
                          <div className="absolute -right-8 -top-8 w-32 h-32 bg-orange-500/20 blur-3xl rounded-full" />
                          <div className="relative flex flex-col md:flex-row items-center gap-6">
                            <div className="flex-shrink-0 w-16 h-16 bg-orange-500/20 rounded-full flex items-center justify-center border border-orange-500/30">
                              <motion.div
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ duration: 2, repeat: Infinity }}
                              >
                                <Zap className="w-8 h-8 text-orange-500" />
                              </motion.div>
                            </div>
                            <div className="flex-1 text-center md:text-left space-y-1">
                              <div className="flex items-center justify-center md:justify-start gap-2">
                                <span className="text-[10px] font-black text-orange-400 uppercase tracking-[0.3em]">Institutional Trap Detected</span>
                                <span className="bg-orange-500 text-black px-1.5 py-0.5 rounded text-[8px] font-black">CRITICAL</span>
                              </div>
                              <h2 className="text-xl md:text-2xl font-black italic text-white uppercase tracking-tighter">Liquidity Sweep Confirmed</h2>
                              <p className="text-orange-200/70 text-xs md:text-sm italic font-medium">"{result.liquidityHunt.details}"</p>
                            </div>
                            <div className="flex-shrink-0 animate-pulse">
                              <div className="px-4 py-2 bg-orange-500/20 border border-orange-500/40 rounded-xl">
                                <span className="text-orange-500 text-[10px] font-black italic">HIGH PROBABILITY ENTRY AREA</span>
                              </div>
                            </div>
                          </div>
                        </GlassCard>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <GlassCard className="space-y-5 md:space-y-6 pt-0 px-0 overflow-hidden rounded-[24px] md:rounded-[32px]">
                  <div className="p-4 flex items-center justify-between border-b border-white/5 bg-white/5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 text-[10px] font-black uppercase tracking-wider border border-blue-500/20">SMC Intelligence</span>
                    </div>
                    <div className="flex gap-2 text-[10px] items-center">
                      <span className="text-slate-500 italic font-medium hidden sm:block">Liquidity scan complete</span>
                      <ShieldCheck className="w-4 h-4 text-blue-500" />
                    </div>
                  </div>
                  
                  <div className="px-5 md:px-6 space-y-5 md:space-y-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-2xl font-black text-white tracking-tighter italic">{result.market}</h3>
                         <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black mt-1">Institutional Bias</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black tracking-widest border ${
                          result.trend?.toLowerCase()?.includes('bull') 
                            ? 'bg-green-500/10 text-green-400 border-green-500/20' 
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {result.trend?.toLowerCase()?.includes('bull') ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                          {result.trend?.toUpperCase()}
                        </div>
                        <div className="flex items-center gap-2 px-2">
                           <div className="w-16 h-1 bg-white/10 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${result.confidence}%` }}
                                className={`h-full ${
                                  result.confidence >= 80 ? 'bg-green-500' : result.confidence >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                }`}
                              />
                           </div>
                           <span className={`text-[10px] font-black italic ${
                             result.confidence >= 80 ? 'text-green-400' : result.confidence >= 60 ? 'text-yellow-400' : 'text-red-400'
                           }`}>
                             {result.confidence}%
                           </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="p-4 md:p-5 rounded-2xl bg-white/5 border border-white/5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Activity className="w-4 h-4 text-blue-400" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Institutional Confidence</span>
                          </div>
                          <span className={`text-sm font-black italic ${
                            result.confidence >= 80 ? 'text-green-400' : result.confidence >= 60 ? 'text-yellow-400' : 'text-red-400'
                          }`}>
                            {result.confidence}%
                          </span>
                        </div>
                        <div className="relative h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${result.confidence}%` }}
                            transition={{ duration: 1, ease: "easeOut" }}
                            className={`absolute top-0 left-0 h-full rounded-full ${
                              result.confidence >= 80 ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 
                              result.confidence >= 60 ? 'bg-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.5)]' : 
                              'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                            }`}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[8px] font-black uppercase tracking-tighter text-slate-600">
                          <span>Speculative</span>
                          <span>Conservative</span>
                          <span>High Conviction</span>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-blue-400" />
                          <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Market Explanation</span>
                        </div>
                        <p className="text-xs md:text-sm text-slate-400 leading-relaxed italic font-medium">
                          "{result.explanation}"
                        </p>
                      </div>
                    </div>
                  </div>
                </GlassCard>

                {/* Trade Setup & SMC Levels */}
                <div className="space-y-6">
                  {/* SMC Levels */}
                  <GlassCard className="p-5 md:p-6 space-y-4 rounded-[24px] md:rounded-[32px] border-blue-500/10">
                    <h3 className="text-sm font-black flex items-center gap-2 uppercase tracking-[0.2em] text-slate-400">
                      <Scan className="w-4 h-4" />
                      SMC Levels
                    </h3>
                    <div className="space-y-2">
                      {result.liquidityLevels?.map((l: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                          <div>
                            <span className={`text-[10px] font-black px-1.5 py-0.5 rounded mr-2 ${l.type === 'BSL' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                              {l.type}
                            </span>
                            <span className="text-xs font-bold text-white tracking-widest">{l.level}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 italic truncate w-32 text-right">{l.description}</span>
                        </div>
                      ))}
                    </div>
                  </GlassCard>

                  <GlassCard intensity="high" className="bg-gradient-to-br from-blue-600/10 to-purple-600/10 space-y-6 p-5 md:p-6 rounded-[24px] md:rounded-[32px]">
                    <h3 className="text-lg md:text-xl font-black flex items-center gap-2 italic uppercase tracking-tighter text-white">
                      <Target className="w-6 h-6 text-blue-400" />
                      Trade Execution
                    </h3>
                    <div className="grid grid-cols-2 gap-3 md:gap-4">
                      <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
                        <p className="text-[10px] text-white/40 uppercase font-black tracking-widest mb-1">Entry</p>
                        <p className="text-lg md:text-xl font-black text-blue-400 tracking-tighter">{result.tradeSetup.entry}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-black/40 border border-red-500/20">
                        <p className="text-[10px] text-red-500/60 uppercase font-black tracking-widest mb-1">SL</p>
                        <p className="text-lg md:text-xl font-black text-red-400 tracking-tighter">{result.tradeSetup.stopLoss}</p>
                      </div>
                    </div>

                    <p className="text-[10px] text-white/40 uppercase font-black tracking-widest px-1">Institutional Targets</p>
                    <div className="flex flex-wrap gap-2">
                      {result.tradeSetup.takeProfit.map((tp, i) => (
                        <div key={i} className="px-3 py-1.5 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-xs font-black tracking-tighter italic">
                          TP{i+1}: {tp}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                      <div className="flex flex-col gap-4 w-full">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white/5 border border-white/10 rounded-xl md:rounded-2xl p-2.5 md:p-3 space-y-1">
                            <span className="text-[8px] md:text-[9px] font-black text-white/40 uppercase tracking-widest">Balance</span>
                            <div className="flex items-center gap-1">
                              <span className="text-white/40 text-[10px] md:text-xs">$</span>
                              <input 
                                type="number" 
                                value={accountBalance}
                                onChange={(e) => setAccountBalance(e.target.value)}
                                className="w-full bg-transparent text-white font-black text-[10px] md:text-xs focus:outline-none"
                              />
                            </div>
                          </div>
                          <div className="bg-white/5 border border-white/10 rounded-xl md:rounded-2xl p-2.5 md:p-3 space-y-1">
                            <span className="text-[8px] md:text-[9px] font-black text-white/40 uppercase tracking-widest">Risk %</span>
                            <div className="flex items-center gap-1">
                              <input 
                                type="number" 
                                value={riskPercent}
                                onChange={(e) => setRiskPercent(e.target.value)}
                                className="w-full bg-transparent text-white font-black text-[10px] md:text-xs focus:outline-none"
                              />
                              <span className="text-white/40 text-[10px] md:text-xs">%</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between bg-blue-600/10 border border-blue-500/20 rounded-xl md:rounded-2xl p-3 md:p-4">
                          <div className="space-y-0.5">
                            <p className="text-[8px] md:text-[9px] font-black text-blue-400 uppercase tracking-widest">Lots</p>
                            <div className="flex items-center gap-2">
                              <input 
                                type="number" 
                                value={lots}
                                onChange={(e) => setLots(e.target.value)}
                                step="0.01"
                                className="w-12 md:w-16 bg-transparent text-white font-black text-sm md:text-lg focus:outline-none tracking-tighter italic"
                              />
                              <button 
                                onClick={calculateLots}
                                className="text-[8px] bg-blue-500 text-white px-1.5 py-0.5 rounded-md font-black"
                              >
                                AUTO
                              </button>
                            </div>
                          </div>
                          <div className="text-right">
                             <p className="text-[8px] md:text-[9px] font-black text-white/40 uppercase tracking-widest">RR Ratio</p>
                             <p className="text-sm md:text-lg font-black text-white italic tracking-tighter">{result.tradeSetup.riskReward}</p>
                          </div>
                        </div>
                      </div>
                      <button 
                        onClick={saveTrade}
                        disabled={saving}
                        className="w-full flex items-center justify-center gap-3 bg-white text-black p-4 md:p-5 rounded-2xl md:rounded-[24px] font-black text-[10px] md:text-sm uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all active:scale-95 shadow-2xl disabled:opacity-50"
                      >
                        {saving ? (
                          <RefreshIcon className="w-4 h-4 md:w-5 md:h-5 animate-spin" />
                        ) : (
                          <BookOpen className="w-4 h-4 md:w-5 md:h-5" />
                        )}
                        {saving ? 'Syncing...' : 'Deploy to Journal'}
                      </button>
                    </div>
                  </GlassCard>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function RefreshCw(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      {...props}
    >
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}
