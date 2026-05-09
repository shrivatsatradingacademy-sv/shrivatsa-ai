import React from 'react';
import { motion } from 'motion/react';
import { signInWithGoogle } from '../lib/firebase';
import { TrendingUp, ShieldCheck, Zap, Globe } from 'lucide-react';

import { Logo } from '../components/ui/Logo';

export default function Login() {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center relative overflow-hidden px-4">
      {/* Background Blobs */}
      <div className="absolute inset-0 -z-10 bg-[#030712]">
        <div className="absolute w-[800px] h-[800px] bg-blue-600/10 blur-[120px] -left-1/4 -top-1/4" />
        <div className="absolute w-[800px] h-[800px] bg-purple-600/10 blur-[120px] -right-1/4 -bottom-1/4" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center space-y-4 md:space-y-8"
      >
        <div className="flex flex-col items-center space-y-2 md:space-y-4">
          <Logo size="lg" className="md:size-xl rotate-3 transform hover:rotate-0 transition-transform mb-1 md:mb-2" />
          <h1 className="text-2xl md:text-4xl font-black tracking-tighter bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent italic uppercase leading-none">
            ShriVatsa Insights
          </h1>
          <p className="text-white/40 text-sm md:text-lg italic font-medium px-4">
            Ultra-Premium AI Institutional Terminal
          </p>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[32px] p-6 md:p-8 shadow-2xl space-y-6">
          <button 
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-3 bg-white text-black py-4 rounded-2xl font-black uppercase text-xs md:text-sm tracking-widest hover:bg-slate-200 active:scale-[0.98] transition-all shadow-xl shadow-white/5"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/layout/google.svg" className="w-5 h-5 md:w-6 md:h-6" alt="Google" />
            Connect Google Account
          </button>

          <div className="grid grid-cols-3 gap-4 h-px bg-white/10 relative">
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#030712] px-4 text-white/30 text-xs font-medium uppercase tracking-widest whitespace-nowrap">
              Feature Preview
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 text-left">
            <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
              <Zap className="w-5 h-5 text-blue-400 mt-1" />
              <div>
                <p className="font-semibold text-sm">Real-time Signals</p>
                <p className="text-xs text-white/40">Powered by advanced analysis tools.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
              <Globe className="w-5 h-5 text-purple-400 mt-1" />
              <div>
                <p className="font-semibold text-sm">Multi-Market Support</p>
                <p className="text-xs text-white/40">Crypto, Indian Stocks, Forex & More.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-white/20 px-8">
          By continuing, you agree to our Terms of Service and Privacy Policy. ShriVatsa Insights is an educational tool. Not financial advice.
        </p>
      </motion.div>
    </div>
  );
}
