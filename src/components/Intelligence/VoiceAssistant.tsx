import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Volume2, VolumeX, Sparkles, X, Terminal, Square } from 'lucide-react';
import { processVoiceInput, IntelligenceData } from '../../services/intelligenceService';
import { marketService } from '../../services/marketService';

type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking';

interface Props {
  context?: IntelligenceData;
}

export const VoiceAssistant: React.FC<Props> = ({ context }) => {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<typeof window.speechSynthesis>(window.speechSynthesis);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        // Reset silence timer on any result
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          currentTranscript += event.results[i][0].transcript;
        }
        
        setTranscript(currentTranscript);
        
        // Start 2.5s silence timer for auto-submit
        silenceTimerRef.current = setTimeout(() => {
          if (currentTranscript.trim()) {
            stopListeningAndProcess(currentTranscript);
          }
        }, 2500);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech Recognition Error:', event.error);
        if (event.error !== 'aborted') {
          setVoiceState('idle');
          if (event.error === 'not-allowed') {
            setResponse("Microphone access denied.");
          }
        }
      };

      recognitionRef.current.onend = () => {
        if (voiceState === 'listening') {
          setVoiceState('idle');
        }
      };
    }

    return () => {
      if (recognitionRef.current) recognitionRef.current.abort();
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      synthRef.current.cancel();
    };
  }, [voiceState]);

  const stopListeningAndProcess = useCallback(async (text: string) => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    
    setVoiceState('processing');
    try {
      const marketData = marketService.getLastUpdate();
      const aiResponse = await processVoiceInput(text, context, marketData);
      setResponse(aiResponse);
      speak(aiResponse);
    } catch (err) {
      setVoiceState('idle');
      setResponse("Intelligence sync failed. Please retry.");
    }
  }, [context]);

  const toggleListening = () => {
    if (voiceState === 'speaking' || voiceState === 'processing') {
      stopAll();
      return;
    }

    if (voiceState === 'listening') {
      if (transcript.trim()) {
        stopListeningAndProcess(transcript);
      } else {
        stopAll();
      }
    } else {
      setTranscript('');
      setResponse('');
      setVoiceState('listening');
      try {
        recognitionRef.current?.start();
      } catch (e) {
        setVoiceState('idle');
      }
    }
  };

  const stopAll = () => {
    if (recognitionRef.current) recognitionRef.current.abort();
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    synthRef.current.cancel();
    setVoiceState('idle');
  };

  const speak = (text: string) => {
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    
    utterance.onstart = () => setVoiceState('speaking');
    utterance.onend = () => setVoiceState('idle');
    utterance.onerror = () => setVoiceState('idle');
    
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    
    const voices = synthRef.current.getVoices();
    const preferedVoice = voices.find(v => v.name.includes('Google UK English Male') || v.name.includes('Male')) || voices[0];
    if (preferedVoice) utterance.voice = preferedVoice;

    synthRef.current.speak(utterance);
  };

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-24 right-6 lg:bottom-10 lg:right-10 w-16 h-16 rounded-full bg-blue-600 shadow-2xl shadow-blue-600/40 flex items-center justify-center z-[100] border border-blue-400/50 group"
      >
        <div className={`absolute inset-0 rounded-full bg-blue-500 opacity-20 ${isOpen ? '' : 'animate-ping'}`} />
        {isOpen ? <X className="text-white w-6 h-6" /> : <Sparkles className="text-white w-6 h-6" />}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-44 right-6 lg:bottom-32 lg:right-10 w-80 md:w-96 bg-[#0a0a0f]/98 backdrop-blur-3xl border border-white/10 rounded-[40px] shadow-2xl z-[90] overflow-hidden p-8"
          >
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600/20 flex items-center justify-center border border-blue-500/20">
                  <Terminal className="w-5 h-5 text-blue-400" />
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-sm font-black text-white italic tracking-widest uppercase">Deep Insights AI</h4>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${voiceState !== 'idle' ? 'bg-blue-500 animate-pulse' : 'bg-slate-600'}`} />
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{voiceState.toUpperCase()}</span>
                  </div>
                </div>
              </div>
              {voiceState !== 'idle' && (
                <button onClick={stopAll} className="p-2 hover:bg-white/5 rounded-full text-red-500 transition-colors">
                  <Square className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>

            <div className="flex flex-col items-center justify-center gap-8 py-4">
              <div className="relative w-32 h-32 flex items-center justify-center">
                 <motion.div 
                    animate={voiceState === 'listening' ? { scale: [1, 1.4, 1], opacity: [0.2, 0.4, 0.2] } : 
                             voiceState === 'speaking' ? { scale: [1, 1.2, 1], opacity: [0.1, 0.3, 0.1] } : { scale: 1, opacity: 0 }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="absolute inset-0 bg-blue-600 blur-3xl rounded-full"
                 />
                 
                 <motion.div 
                    animate={voiceState === 'listening' ? { scale: [1, 1.1, 1], borderWidth: [2, 6, 2] } : 
                             voiceState === 'processing' ? { rotate: 360 } : {}}
                    transition={voiceState === 'processing' ? { duration: 2, repeat: Infinity, ease: 'linear' } : { duration: 0.5, repeat: Infinity }}
                    className={`w-24 h-24 rounded-full bg-[#050508] border-blue-500 relative z-10 flex items-center justify-center overflow-hidden border-2 transition-colors ${voiceState === 'idle' ? 'border-slate-800' : 'border-blue-500'}`}
                 >
                   {voiceState === 'listening' ? (
                     <div className="flex gap-1.5 items-end h-8">
                       {[0, 1, 2, 3].map(i => (
                         <motion.div key={i} animate={{ height: [10, 24, 10] }} transition={{ duration: 0.4, repeat: Infinity, delay: i * 0.1 }} className="w-1.5 bg-blue-500 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.5)]" />
                       ))}
                     </div>
                   ) : voiceState === 'speaking' ? (
                     <Volume2 className="w-10 h-10 text-blue-500 animate-pulse" />
                   ) : voiceState === 'processing' ? (
                     <Sparkles className="w-10 h-10 text-blue-400 animate-pulse" />
                   ) : (
                     <Mic className="w-10 h-10 text-slate-700" />
                   )}
                 </motion.div>
              </div>

              <div className="w-full space-y-6 text-center min-h-[100px] flex flex-col justify-center">
                 {voiceState === 'listening' && (
                   <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                     <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Listening...</p>
                     <p className="text-sm font-medium text-white/80 italic line-clamp-2">"{transcript || '...'}"</p>
                   </motion.div>
                 )}

                 {(voiceState === 'processing' || response) && voiceState !== 'listening' && (
                   <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white/[0.03] border border-white/5 rounded-3xl p-5 text-left">
                     <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                       <Sparkles className="w-3 h-3" />
                       Intelligence Output
                     </p>
                     {voiceState === 'processing' ? (
                       <div className="space-y-2">
                         <div className="h-4 bg-white/5 rounded w-full animate-pulse" />
                         <div className="h-4 bg-white/5 rounded w-2/3 animate-pulse" />
                       </div>
                     ) : (
                       <p className="text-[13px] text-slate-300 leading-relaxed italic line-clamp-5">
                         {response}
                       </p>
                     )}
                   </motion.div>
                 )}

                 {voiceState === 'idle' && !response && (
                   <p className="text-[11px] font-bold text-slate-500 uppercase tracking-[0.2em] max-w-[200px] mx-auto leading-relaxed">
                     Tap below & speak <br/> "Market analysis for Gold"
                   </p>
                 )}
              </div>

              <button 
                onClick={toggleListening}
                className={`
                  w-full py-5 rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] italic transition-all duration-300
                  ${voiceState === 'listening' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 
                    voiceState === 'speaking' || voiceState === 'processing' ? 'bg-slate-800 text-slate-400 border border-slate-700' :
                    'bg-blue-600 text-white shadow-2xl shadow-blue-600/40 hover:bg-blue-500'}
                `}
              >
                {voiceState === 'listening' ? 'Finish & Analyze' : 
                 voiceState === 'speaking' || voiceState === 'processing' ? 'Stop Assistant' : 
                 'Initiate Voice Command'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

