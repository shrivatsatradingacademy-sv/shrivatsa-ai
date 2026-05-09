import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GlassCard } from '../components/ui/GlassCard';
import { 
  Zap, 
  Terminal, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Target, 
  ShieldAlert, 
  Newspaper,
  ArrowRight,
  RefreshCw,
  Wallet,
  Activity,
  Globe,
  Share2,
  Check
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import axios from 'axios';
import { marketService, MarketUpdate } from '../services/marketService';

interface StrategyPlan {
  news_bias: {
    bias: string;
    reason: string;
  };
  nifty: {
    trend: string;
    key_levels: {
      support: string[];
      resistance: string[];
    };
    action: string;
    setup: {
      entry: string;
      stop_loss: string;
      target: string;
    };
    option_idea: string;
  };
  banknifty: {
    trend: string;
    key_levels: {
      support: string[];
      resistance: string[];
    };
    action: string;
    setup: {
      entry: string;
      stop_loss: string;
      target: string;
    };
  };
  stocks: {
    bullish: Array<{
      name: string;
      reason: string;
      setup: {
        entry: string;
        stop_loss: string;
        target: string;
      };
    }>;
    bearish: Array<{
      name: string;
      reason: string;
      setup: {
        entry: string;
        stop_loss: string;
        target: string;
      };
    }>;
  };
  capital_plan: {
    capital: string;
    allocation: {
      index_trade: string;
      stock_trade: string;
      risk_per_trade: string;
    };
    strategy: string;
  };
}

export default function Strategy() {
  const [generating, setGenerating] = useState(false);
  const [plan, setPlan] = useState<StrategyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [marketData, setMarketData] = useState<MarketUpdate | null>(marketService.getLastUpdate());

  useEffect(() => {
    return marketService.subscribe((update) => {
      setMarketData(update);
    });
  }, []);

  const handleShare = () => {
    if (!plan) return;

    const text = `
🏛️ INSTITUTIONAL TRADING PLAN
--------------------------------
🎯 BIAS: ${plan.news_bias.bias}
📰 CONTEXT: ${plan.news_bias.reason}

📊 NIFTY 50: ${plan.nifty.trend.toUpperCase()}
   Action: ${plan.nifty.action}
   Entry: ${plan.nifty.setup.entry} | Target: ${plan.nifty.setup.target} | SL: ${plan.nifty.setup.stop_loss}
   Vision: ${plan.nifty.option_idea}

🌍 BANK NIFTY: ${plan.banknifty.trend.toUpperCase()}
   Action: ${plan.banknifty.action}
   Entry: ${plan.banknifty.setup.entry} | Target: ${plan.banknifty.setup.target} | SL: ${plan.banknifty.setup.stop_loss}

🚀 STOCKS - BULLISH:
${plan.stocks.bullish.map(s => `   • ${s.name}: ${s.setup.entry} (T: ${s.setup.target} | SL: ${s.setup.stop_loss})`).join('\n')}

📉 STOCKS - BEARISH:
${plan.stocks.bearish.map(s => `   • ${s.name}: ${s.setup.entry} (T: ${s.setup.target} | SL: ${s.setup.stop_loss})`).join('\n')}

🛡️ RISK PROTOCOL:
   Capital: ${plan.capital_plan.capital}
   Risk/Trade: ${plan.capital_plan.allocation.risk_per_trade}
   Strategy: ${plan.capital_plan.strategy}
    `.trim();

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const generatePlan = async () => {
    setGenerating(true);
    setError(null);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Gemini API Key is not configured.");
      }

      const ai = new GoogleGenAI({ apiKey });
      
      // Force an initial fetch if no data exists to be as real-time as possible
      let currentData = marketData;
      if (!currentData) {
        currentData = await marketService.fetchInitialData();
      }
      
      const marketContext = currentData ? {
        nifty: `${currentData.markets.find(m => m.symbol === '^NSEI')?.price || 'N/A'} (${currentData.markets.find(m => m.symbol === '^NSEI')?.change?.toFixed(2) || '0.00'}%)`,
        banknifty: `${currentData.markets.find(m => m.symbol === '^NSEBANK')?.price || 'N/A'} (${currentData.markets.find(m => m.symbol === '^NSEBANK')?.change?.toFixed(2) || '0.00'}%)`,
        crypto: currentData.crypto.slice(0, 5).map(c => `${c.symbol}: ${c.price}`).join(', '),
        markets: currentData.markets.slice(0, 10).map(m => `${m.symbol}: ${m.price} (${m.change?.toFixed(2)}%)`).join(', '),
        timestamp: currentData.timestamp
      } : null;

      const promptText = `
        You are a high-level Institutional Quantitative Analyst. Generate tomorrow's Daily Execution Plan.
        
        CRITICAL: YOU MUST USE THE FOLLOWING REAL-TIME MARKET DATA. DO NOT HALLUCINATE PRICES.
        
        ---
        # 🔴 LIVE MARKET DATA (AS OF ${marketContext?.timestamp || new Date().toISOString()})
        ${marketContext ? `
        NIFTY 50: ${marketContext.nifty}
        BANK NIFTY: ${marketContext.banknifty}
        CRYPTO SNAPSHOT: ${marketContext.crypto}
        GLOBAL/INDIAN EQUITIES: ${marketContext.markets}
        ` : 'WARNING: Live feed data unavailable. Use current global market sentiment (May 2024 context).'}
        ---

        # 📊 TASK: DAILY EXECUTION PLAN
        1. BIAS: Determine the institutional bias (BULLISH/BEARISH/NEUTRAL) based on the data.
        2. NIFTY/BANKNIFTY: Generate precise Entry, SL, and Target levels. SL must be logical institutional stop levels.
        3. KEY LEVELS: Identify 3 levels of Support and Resistance for both indices.
        4. STOCK RADAR: Suggest 2 bullish and 2 bearish stocks based on current sector strength.
        5. CAPITAL PLAN: Provide a professional risk management strategy.

        Return ONLY a JSON object which is valid according to the schema provided.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              news_bias: {
                type: Type.OBJECT,
                properties: {
                  bias: { type: Type.STRING },
                  reason: { type: Type.STRING }
                }
              },
              nifty: {
                type: Type.OBJECT,
                properties: {
                  trend: { type: Type.STRING },
                  key_levels: {
                    type: Type.OBJECT,
                    properties: {
                      support: { type: Type.ARRAY, items: { type: Type.STRING } },
                      resistance: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                  },
                  action: { type: Type.STRING },
                  setup: {
                    type: Type.OBJECT,
                    properties: {
                      entry: { type: Type.STRING },
                      stop_loss: { type: Type.STRING },
                      target: { type: Type.STRING }
                    }
                  },
                  option_idea: { type: Type.STRING }
                }
              },
              banknifty: {
                type: Type.OBJECT,
                properties: {
                  trend: { type: Type.STRING },
                  key_levels: {
                    type: Type.OBJECT,
                    properties: {
                      support: { type: Type.ARRAY, items: { type: Type.STRING } },
                      resistance: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                  },
                  action: { type: Type.STRING },
                  setup: {
                    type: Type.OBJECT,
                    properties: {
                      entry: { type: Type.STRING },
                      stop_loss: { type: Type.STRING },
                      target: { type: Type.STRING }
                    }
                  }
                }
              },
              stocks: {
                type: Type.OBJECT,
                properties: {
                  bullish: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        reason: { type: Type.STRING },
                        setup: {
                          type: Type.OBJECT,
                          properties: {
                            entry: { type: Type.STRING },
                            stop_loss: { type: Type.STRING },
                            target: { type: Type.STRING }
                          }
                        }
                      }
                    }
                  },
                  bearish: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        reason: { type: Type.STRING },
                        setup: {
                          type: Type.OBJECT,
                          properties: {
                            entry: { type: Type.STRING },
                            stop_loss: { type: Type.STRING },
                            target: { type: Type.STRING }
                          }
                        }
                      }
                    }
                  }
                }
              },
              capital_plan: {
                type: Type.OBJECT,
                properties: {
                  capital: { type: Type.STRING },
                  allocation: {
                    type: Type.OBJECT,
                    properties: {
                      index_trade: { type: Type.STRING },
                      stock_trade: { type: Type.STRING },
                      risk_per_trade: { type: Type.STRING }
                    }
                  },
                  strategy: { type: Type.STRING }
                }
              }
            },
            required: ["news_bias", "nifty", "banknifty", "stocks", "capital_plan"]
          }
        }
      });

      if (!response.text) throw new Error("Empty response");
      setPlan(JSON.parse(response.text));
    } catch (err) {
      console.error(err);
      setError("Failed to generate strategy. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const getTrendIcon = (trend: string) => {
    if (trend.toLowerCase().includes('bull')) return <TrendingUp className="w-4 h-4 text-green-400" />;
    if (trend.toLowerCase().includes('bear')) return <TrendingDown className="w-4 h-4 text-red-400" />;
    return <Minus className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-1">
        <div className="space-y-2">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-blue-500/20">Institutional Module</span>
            <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-purple-500/20">SMC/ICT Logic</span>
          </div>
          <h1 className="text-2xl md:text-5xl font-black italic tracking-tighter text-white uppercase leading-none">Daily <span className="text-blue-500">Execution Plan</span></h1>
          <p className="text-slate-500 text-[10px] md:text-sm max-w-lg font-medium italic underline decoration-blue-500/20 underline-offset-4">Advanced SMC market analysis for professional session planning.</p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          {plan && (
            <button 
              onClick={handleShare}
              className="w-full sm:w-auto bg-blue-600/10 text-blue-400 hover:bg-blue-600 hover:text-white px-6 py-3.5 md:py-4 rounded-xl md:rounded-[20px] font-black text-[10px] md:text-sm uppercase tracking-widest flex items-center justify-center gap-2 border border-blue-500/20 transition-all"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Share Plan'}</span>
            </button>
          )}

          <button 
            onClick={generatePlan}
            disabled={generating}
            className="relative group overflow-hidden bg-white text-black w-full sm:w-auto px-8 py-4 rounded-xl md:rounded-[20px] font-black text-[10px] md:text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all disabled:opacity-50"
          >
            <div className="absolute inset-0 bg-blue-600 translate-y-full group-hover:translate-y-0 transition-transform duration-300 -z-10" />
            <Zap className={`w-4 h-4 md:w-5 md:h-5 group-hover:text-white transition-colors ${generating ? 'animate-pulse' : ''}`} />
            <span className="group-hover:text-white transition-colors">
              {generating ? 'Syncing Feeds...' : 'Generate Plan'}
            </span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!plan ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center justify-center py-20 px-6 text-center"
          >
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6 border border-white/10">
              <Terminal className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Engine Ready for Deployment</h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto italic font-medium">Click generate to run the SMC Intelligence algorithm and receive professional market bias for tomorrow's opening bell.</p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Top Bar: Bias */}
            <div className="lg:col-span-12">
              <GlassCard intensity="high" className="bg-gradient-to-br md:bg-gradient-to-r from-blue-600/10 via-slate-900/50 to-purple-600/10 border-blue-500/20 p-6 md:p-8 rounded-[24px] md:rounded-[32px]">
                <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-center">
                  <div className="flex-shrink-0 text-center md:text-left">
                    <p className="text-[8px] md:text-[10px] font-black text-blue-400 uppercase tracking-[0.3em] mb-1">Global Outlook</p>
                    <h2 className={`text-3xl md:text-6xl font-black italic tracking-tighter uppercase ${
                      plan.news_bias.bias.toLowerCase().includes('bull') ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {plan.news_bias.bias}
                    </h2>
                  </div>
                  <div className="hidden md:block h-px w-full md:h-20 md:w-px bg-white/10" />
                  <div className="flex-1 text-center md:text-left">
                    <div className="flex items-center justify-center md:justify-start gap-2 mb-2 md:mb-3">
                      <Newspaper className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-slate-500">Sentiment Engine</span>
                    </div>
                    <p className="text-xs md:text-lg text-slate-200 leading-relaxed italic font-medium px-2 md:px-0">
                      "{plan.news_bias.reason}"
                    </p>
                  </div>
                </div>
              </GlassCard>
            </div>

            {/* Main Cards: Nifty & BankNifty */}
            <div className="lg:col-span-6">
              <GlassCard className="h-full border-white/5 space-y-6 rounded-[24px] md:rounded-[32px] p-5 md:p-6">
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500/10 rounded-xl">
                      <Activity className="w-4 h-4 md:w-5 md:h-5 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-lg md:text-xl font-black text-white tracking-tight italic uppercase">Nifty 50</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] text-slate-500 uppercase font-black tracking-widest">Main Index</span>
                      </div>
                    </div>
                  </div>
                  <div className={`px-2 py-0.5 md:px-3 md:py-1 rounded-full text-[8px] md:text-[10px] font-black flex items-center gap-2 border ${
                    plan.nifty.trend.toLowerCase().includes('bull') ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'
                  }`}>
                    {getTrendIcon(plan.nifty.trend)}
                    {plan.nifty.trend.toUpperCase()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black tracking-widest mb-1.5 leading-none">Support</p>
                    <div className="space-y-1">
                      {plan.nifty.key_levels.support.map((lvl, i) => (
                        <p key={i} className="text-sm md:text-lg font-black text-white italic tracking-tighter">{lvl}</p>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black tracking-widest mb-1.5 leading-none">Resistance</p>
                    <div className="space-y-1">
                      {plan.nifty.key_levels.resistance.map((lvl, i) => (
                        <p key={i} className="text-sm md:text-lg font-black text-white italic tracking-tighter">{lvl}</p>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 md:p-5 rounded-2xl md:rounded-3xl bg-blue-600/5 border border-blue-500/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] font-black uppercase text-blue-400 tracking-widest">SMC Setup</span>
                    <span className="px-2 py-0.5 rounded bg-blue-500 text-white text-[8px] font-black italic">{plan.nifty.action}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Entry</p>
                      <p className="text-[10px] md:text-sm font-black text-white italic">{plan.nifty.setup.entry}</p>
                    </div>
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Stop</p>
                      <p className="text-[10px] md:text-sm font-black text-red-500 italic">{plan.nifty.setup.stop_loss}</p>
                    </div>
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Target</p>
                      <p className="text-[10px] md:text-sm font-black text-emerald-500 italic">{plan.nifty.setup.target}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black mb-1 italic">Tactical Note:</p>
                    <p className="text-[10px] text-blue-200 italic font-medium leading-relaxed">{plan.nifty.option_idea}</p>
                  </div>
                </div>
              </GlassCard>
            </div>

            <div className="lg:col-span-6">
              <GlassCard className="h-full border-white/5 space-y-6 rounded-[24px] md:rounded-[32px] p-5 md:p-6">
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-500/10 rounded-xl">
                      <Globe className="w-4 h-4 md:w-5 md:h-5 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="text-lg md:text-xl font-black text-white tracking-tight italic uppercase">Bank Nifty</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] text-slate-500 uppercase font-black tracking-widest">Volatility Index</span>
                      </div>
                    </div>
                  </div>
                  <div className={`px-2 py-0.5 md:px-3 md:py-1 rounded-full text-[8px] md:text-[10px] font-black flex items-center gap-2 border ${
                    plan.banknifty.trend.toLowerCase().includes('bull') ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'
                  }`}>
                    {getTrendIcon(plan.banknifty.trend)}
                    {plan.banknifty.trend.toUpperCase()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black tracking-widest mb-1.5 leading-none">Demand Zones</p>
                    <div className="space-y-1">
                      {plan.banknifty.key_levels.support.map((lvl, i) => (
                        <p key={i} className="text-sm md:text-lg font-black text-white italic tracking-tighter">{lvl}</p>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-white/5 border border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black tracking-widest mb-1.5 leading-none">Supply Zones</p>
                    <div className="space-y-1">
                      {plan.banknifty.key_levels.resistance.map((lvl, i) => (
                        <p key={i} className="text-sm md:text-lg font-black text-white italic tracking-tighter">{lvl}</p>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 md:p-5 rounded-2xl md:rounded-3xl bg-purple-600/5 border border-purple-500/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] font-black uppercase text-purple-400 tracking-widest">Execution Core</span>
                    <span className="px-2 py-0.5 rounded bg-purple-500 text-white text-[8px] font-black uppercase tracking-widest italic">{plan.banknifty.action}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Entry</p>
                      <p className="text-[10px] md:text-sm font-black text-white italic">{plan.banknifty.setup.entry}</p>
                    </div>
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Stop</p>
                      <p className="text-[10px] md:text-sm font-black text-red-500 italic">{plan.banknifty.setup.stop_loss}</p>
                    </div>
                    <div className="text-center flex-1">
                      <p className="text-[8px] text-slate-500 uppercase font-black mb-0.5">Target</p>
                      <p className="text-[10px] md:text-sm font-black text-emerald-500 italic">{plan.banknifty.setup.target}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/5">
                    <p className="text-[8px] text-slate-500 uppercase font-black mb-1 italic">Institutional Strategy:</p>
                    <p className="text-[10px] text-purple-200 italic font-medium leading-relaxed">Wait for premium liquidity bridge before executing high-volume orders.</p>
                  </div>
                </div>
              </GlassCard>
            </div>

            {/* Stocks Focus */}
            <div className="lg:col-span-8">
              <GlassCard className="rounded-[24px] md:rounded-[32px] border-white/5 p-5 md:p-8">
                 <div className="flex items-center gap-3 mb-6 md:mb-8">
                  <div className="p-2 bg-white/5 rounded-xl border border-white/10">
                    <Target className="w-4 h-4 md:w-5 md:h-5 text-white" />
                  </div>
                  <h3 className="text-lg md:text-xl font-black italic uppercase tracking-tighter text-white">Stock Radar</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
                  <div className="space-y-4 md:space-y-6">
                    <div className="flex items-center gap-2 mb-2 md:mb-4">
                      <TrendingUp className="w-3.5 h-3.5 text-green-500" />
                      <span className="text-[8px] md:text-xs font-black uppercase tracking-[0.2em] text-green-500/80">Bullish Sector</span>
                    </div>
                    <div className="space-y-3 md:space-y-4">
                      {plan.stocks.bullish.map((stock, i) => (
                        <div key={i} className="group p-4 md:p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] transition-all">
                          <div className="flex items-center justify-between mb-1.5 md:mb-2">
                             <h4 className="font-black text-white italic text-sm md:text-base">{stock.name}</h4>
                             <ArrowRight className="w-3.5 h-3.5 text-slate-600" />
                          </div>
                          <p className="text-[10px] md:text-[11px] text-slate-500 font-medium mb-3 italic">"{stock.reason}"</p>
                          <div className="pt-2 md:pt-3 border-t border-white/5">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[8px] md:text-[10px]">
                              <span className="text-white/40 uppercase font-black">E: <strong className="text-white">{stock.setup.entry}</strong></span>
                              <span className="text-white/40 uppercase font-black">SL: <strong className="text-red-400">{stock.setup.stop_loss}</strong></span>
                              <span className="text-white/40 uppercase font-black">T: <strong className="text-emerald-400">{stock.setup.target}</strong></span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 md:space-y-6">
                    <div className="flex items-center gap-2 mb-2 md:mb-4">
                      <TrendingDown className="w-3.5 h-3.5 text-red-500" />
                      <span className="text-[8px] md:text-xs font-black uppercase tracking-[0.2em] text-red-500/80">Bearish Sector</span>
                    </div>
                    <div className="space-y-3 md:space-y-4">
                      {plan.stocks.bearish.map((stock, i) => (
                        <div key={i} className="group p-4 md:p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] transition-all">
                          <div className="flex items-center justify-between mb-1.5 md:mb-2">
                             <h4 className="font-black text-white italic text-sm md:text-base">{stock.name}</h4>
                             <ArrowRight className="w-3.5 h-3.5 text-slate-600" />
                          </div>
                          <p className="text-[10px] md:text-[11px] text-slate-500 font-medium mb-3 italic">"{stock.reason}"</p>
                          <div className="pt-2 md:pt-3 border-t border-white/5">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[8px] md:text-[10px]">
                              <span className="text-white/40 uppercase font-black">E: <strong className="text-white">{stock.setup.entry}</strong></span>
                              <span className="text-white/40 uppercase font-black">SL: <strong className="text-emerald-400">{stock.setup.stop_loss}</strong></span>
                              <span className="text-white/40 uppercase font-black">T: <strong className="text-red-400">{stock.setup.target}</strong></span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </GlassCard>
            </div>

            {/* Capital & Strategy Plan */}
            <div className="lg:col-span-4">
              <GlassCard intensity="high" className="rounded-[24px] md:rounded-[32px] bg-blue-600/10 border-blue-500/20 p-6 md:p-8 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-6 md:mb-8">
                  <div className="p-2.5 md:p-3 bg-blue-600 text-white rounded-xl md:rounded-2xl shadow-lg shadow-blue-600/40">
                    <Wallet className="w-5 h-5 md:w-6 md:h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-black italic uppercase tracking-tighter text-white">Execution OS</h3>
                    <p className="text-[8px] md:text-[10px] text-blue-400/80 uppercase font-black tracking-widest">Risk Management Protocol</p>
                  </div>
                </div>

                <div className="space-y-6 md:space-y-8 flex-1">
                  <div className="space-y-1 md:space-y-2">
                    <p className="text-[8px] md:text-[10px] text-white/40 uppercase font-black tracking-[0.2em]">Deployment Capital</p>
                    <p className="text-2xl md:text-3xl font-black text-white italic tracking-tighter">{plan.capital_plan.capital}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:gap-4">
                    <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-black/40 border border-white/5">
                      <p className="text-[8px] md:text-[9px] text-white/40 uppercase font-black mb-1">Index Allocation</p>
                      <p className="text-[10px] md:text-sm font-black text-blue-400 italic">{plan.capital_plan.allocation.index_trade}</p>
                    </div>
                    <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-black/40 border border-white/5">
                      <p className="text-[8px] md:text-[9px] text-white/40 uppercase font-black mb-1">Stock Allocation</p>
                      <p className="text-[10px] md:text-sm font-black text-blue-400 italic">{plan.capital_plan.allocation.stock_trade}</p>
                    </div>
                    <div className="p-3 md:p-4 rounded-xl md:rounded-2xl bg-white/20 border border-white/10">
                      <div className="flex items-center gap-2 mb-1">
                        <ShieldAlert className="w-3 h-3 text-white" />
                        <p className="text-[8px] md:text-[9px] text-white uppercase font-black">Strict Risk Per Trade</p>
                      </div>
                      <p className="text-[10px] md:text-sm font-black text-white italic">{plan.capital_plan.allocation.risk_per_trade}</p>
                    </div>
                  </div>

                  <div className="pt-4 md:pt-6 border-t border-white/10">
                     <p className="text-[8px] md:text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 md:mb-4">Core Discipline</p>
                     <div className="p-4 md:p-5 rounded-xl md:rounded-2xl bg-white/5 border border-white/5">
                       <p className="text-[10px] md:text-xs text-blue-100 font-medium leading-relaxed italic">
                         "{plan.capital_plan.strategy}"
                       </p>
                     </div>
                  </div>
                </div>
              </GlassCard>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
