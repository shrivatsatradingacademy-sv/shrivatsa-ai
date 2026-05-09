import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import YahooFinance from 'yahoo-finance2';
import axios from 'axios';
import http from 'http';
import { Server } from 'socket.io';
import WebSocket from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Yahoo Finance
const yahooFinance = new (YahooFinance as any)();

// Global state for market data to reduce API calls
let marketDataState = {
  crypto: [] as any[],
  markets: [] as any[],
  timestamp: new Date().toISOString()
};

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // 1. Binance WebSocket for Crypto (Real-time efficiency)
  const cryptoSymbols = ['btcusdt', 'ethusdt', 'solusdt', 'bnbusdt', 'adausdt'];
  const connectBinanceWS = () => {
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${cryptoSymbols.join('@ticker/')}`);
    
    ws.on('message', (data: any) => {
      try {
        const msg = JSON.parse(data.toString());
        const symbol = msg.s.replace('USDT', '');
        const price = parseFloat(msg.c);
        const change = parseFloat(msg.P);

        const existingIdx = marketDataState.crypto.findIndex(c => c.symbol === symbol);
        if (existingIdx >= 0) {
          marketDataState.crypto[existingIdx] = { symbol, price, change };
        } else {
          marketDataState.crypto.push({ symbol, price, change });
        }
      } catch (e) {
        console.error("Binance WS Message Error:", e);
      }
    });

    ws.on('error', (err) => {
      console.error("Binance WS Error:", err);
    });

    ws.on('close', () => {
      console.log("Binance WS Closed, reconnecting...");
      setTimeout(connectBinanceWS, 5000);
    });
  };

  connectBinanceWS();

  // 2. Indian & Forex Updates (Polling every 10s is sufficient and safer for Yahoo)
  const updateTraditionalMarkets = async () => {
    try {
      const marketSymbols = [
        '^NSEI', '^NSEBANK', '^BSESN', 'RELIANCE.NS', 'HDFCBANK.NS', 'TCS.NS', 'INFY.NS', 'SBIN.NS', 'ICICIBANK.NS',
        'EURUSD=X', 'GBPUSD=X', 'JPY=X', 'GC=F', 'SI=F', 'CL=F', 'XAUUSD=X', 'XAGUSD=X'
      ];
      
      const marketResults = await Promise.all(
        marketSymbols.map(async (symbol) => {
          try {
            const quote = await yahooFinance.quote(symbol);
            if (!quote) return null;
            return {
              symbol: quote.symbol,
              name: quote.shortName || quote.longName || symbol,
              price: quote.regularMarketPrice,
              change: quote.regularMarketChangePercent,
            };
          } catch (e) {
            return null;
          }
        })
      );

      marketDataState.markets = marketResults.filter(Boolean);
      marketDataState.timestamp = new Date().toISOString();
    } catch (error) {
      console.error("Yahoo Finance Polling Error:", error);
    }
  };

  // Initial fetch and then every 10 seconds
  updateTraditionalMarkets();
  setInterval(updateTraditionalMarkets, 10000);

  // 3. Unified Broadcast (Socket.io)
  // We broadcast the unified state to all clients every 5 seconds
  // This satisfies "5-10 second refresh intervals"
  setInterval(() => {
    if (marketDataState.crypto.length > 0 || marketDataState.markets.length > 0) {
      io.emit('marketUpdate', marketDataState);
    }
  }, 5000);

  io.on('connection', (socket) => {
    console.log('Client connected for market updates');
    socket.emit('marketUpdate', marketDataState); // Immediate state on join
    
    socket.on('disconnect', () => {
      console.log('Client disconnected');
    });
  });

  // API Routes (Cached data)
  app.get('/api/market/crypto', (req, res) => res.json(marketDataState.crypto));
  app.get('/api/market/indian', (req, res) => {
    const ind = marketDataState.markets.filter(m => m.symbol.endsWith('.NS') || m.symbol.startsWith('^'));
    res.json(ind);
  });
  app.get('/api/market/forex', (req, res) => {
    const fx = marketDataState.markets.filter(m => !m.symbol.endsWith('.NS') && !m.symbol.startsWith('^'));
    res.json(fx);
  });

  app.get('/api/news', async (req, res) => {
    try {
      const searchSymbols = ['NSEI', 'BSESN', 'BTC-USD', 'GC=F', 'SPY'];
      const newsPromises = searchSymbols.map(async (symbol) => {
        try {
          const result = await yahooFinance.search(symbol, { newsCount: 5 });
          return result.news || [];
        } catch (e) {
          return [];
        }
      });
      
      const newsResults = await Promise.all(newsPromises);
      const flattenedNews = newsResults.flat();
      
      const uniqueNews = Array.from(new Map(flattenedNews.map(item => [item.uuid, item])).values())
        .sort((a, b) => new Date(b.providerPublishTime).getTime() - new Date(a.providerPublishTime).getTime())
        .slice(0, 15);

      res.json(uniqueNews);
    } catch (error) {
      console.error("News Fetch Error:", error);
      res.status(500).json({ error: 'Failed to fetch news data' });
    }
  });

  // 4. Historical Data for Pulse Charts
  app.get('/api/chart/:symbol', async (req, res) => {
    try {
      const { symbol } = req.params;
      const { period = '1d', interval = '15m' } = req.query;
      
      const queryOptions = {
        period1: period === '1d' ? Math.floor(Date.now() / 1000) - 86400 : Math.floor(Date.now() / 1000) - 604800,
        interval: interval as any
      };

      const result = await yahooFinance.chart(symbol, queryOptions);
      const formatted = result.quotes.map((q: any) => ({
        time: new Date(q.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        value: q.close
      })).filter((q: any) => q.value != null);

      res.json(formatted);
    } catch (error) {
      console.error("Chart Data Error:", error);
      res.status(500).json({ error: 'Failed to fetch chart data' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Critical server startup error:", err);
});
