import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import axios from 'axios';
import { Newspaper, Clock } from 'lucide-react';

interface NewsItem {
  uuid: string;
  title: string;
  publisher: string;
  link: string;
  providerPublishTime: string;
}

export function NewsTicker() {
  const [news, setNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    const fetchNews = async () => {
      try {
        const res = await axios.get('/api/news');
        setNews(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        console.error('Failed to fetch news for ticker:', e);
      }
    };

    fetchNews();
    const interval = setInterval(fetchNews, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  if (news.length === 0) return null;

  // Duplicate items for seamless loop
  const displayNews = [...news, ...news];

  return (
    <div className="relative w-full overflow-hidden bg-black/40 border-y border-white/5 backdrop-blur-md z-30">
      <div className="flex items-center">
        {/* Fixed Title Label */}
        <div className="flex-shrink-0 bg-blue-600 px-4 py-2 flex items-center gap-2 z-40 shadow-[10px_0_15px_rgba(0,0,0,0.5)]">
           <Newspaper className="w-3.5 h-3.5 text-white" />
           <span className="text-[10px] font-black text-white uppercase tracking-[0.2em] italic">Breaking</span>
        </div>

        {/* Scrolling Container */}
        <div className="flex-1 overflow-hidden relative">
          <motion.div 
            className="flex items-center whitespace-nowrap"
            animate={{ x: [0, -2000] }}
            transition={{ 
              duration: 60, 
              repeat: Infinity, 
              ease: "linear" 
            }}
          >
            {displayNews.map((item, idx) => (
              <a 
                key={`${item.uuid}-${idx}`}
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-8 hover:text-blue-400 transition-colors group"
              >
                <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest bg-blue-500/10 px-1.5 py-0.5 rounded">
                  {item.publisher}
                </span>
                <span className="text-xs font-bold text-slate-300 italic group-hover:underline">
                  {item.title}
                </span>
                <div className="flex items-center gap-1.5 text-slate-600 text-[10px] font-black uppercase">
                  <Clock className="w-3 h-3" />
                  {new Date(item.providerPublishTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
                <span className="text-slate-800 font-black px-4">•</span>
              </a>
            ))}
          </motion.div>
          
          {/* Gradient Fades for depth */}
          <div className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-black/80 to-transparent pointer-events-none z-10" />
          <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-black/80 to-transparent pointer-events-none z-10" />
        </div>
      </div>
    </div>
  );
}
