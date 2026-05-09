import { io, Socket } from 'socket.io-client';
import axios from 'axios';

export interface MarketData {
  symbol: string;
  name?: string;
  price: number;
  change: number;
}

export interface MarketUpdate {
  crypto: MarketData[];
  markets: MarketData[];
  timestamp: string;
}

type MarketCallback = (data: MarketUpdate) => void;

class MarketService {
  private socket: Socket | null = null;
  private listeners: Set<MarketCallback> = new Set();
  private lastUpdate: MarketUpdate | null = null;
  private isConnecting = false;

  constructor() {
    this.connect();
  }

  private connect() {
    if (this.socket || this.isConnecting) return;
    this.isConnecting = true;

    this.socket = io();

    this.socket.on('connect', () => {
      console.log('MarketService connected');
      this.isConnecting = false;
    });

    this.socket.on('marketUpdate', (data: MarketUpdate) => {
      this.lastUpdate = data;
      this.notify(data);
    });

    this.socket.on('disconnect', () => {
      console.log('MarketService disconnected');
      this.isConnecting = false;
    });
  }

  public subscribe(callback: MarketCallback) {
    this.listeners.add(callback);
    if (this.lastUpdate) {
      callback(this.lastUpdate);
    }
    return () => this.unsubscribe(callback);
  }

  public unsubscribe(callback: MarketCallback) {
    this.listeners.delete(callback);
  }

  private notify(data: MarketUpdate) {
    this.listeners.forEach(cb => cb(data));
  }

  public async fetchInitialData() {
    try {
      const [cryptoRes, indianRes, forexRes] = await Promise.all([
        axios.get('/api/market/crypto'),
        axios.get('/api/market/indian'),
        axios.get('/api/market/forex')
      ]);

      const crypto = Array.isArray(cryptoRes.data) ? cryptoRes.data : [];
      const markets = [
        ...(Array.isArray(indianRes.data) ? indianRes.data : []),
        ...(Array.isArray(forexRes.data) ? forexRes.data : [])
      ];

      const update: MarketUpdate = {
        crypto,
        markets,
        timestamp: new Date().toISOString()
      };

      this.lastUpdate = update;
      this.notify(update);
      return update;
    } catch (e) {
      console.error('Failed to fetch initial market data:', e);
      throw e;
    }
  }

  public getLastUpdate() {
    return this.lastUpdate;
  }
}

export const marketService = new MarketService();
