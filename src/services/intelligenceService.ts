import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAI() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not found");
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

export interface MarketSentiment {
  bullishPercent: number;
  bearishPercent: number;
  fearGreedIndex: number;
  fearGreedLabel: "Extreme Fear" | "Fear" | "Neutral" | "Greed" | "Extreme Greed";
  explanation: string;
}

export interface SectorData {
  name: string;
  strength: number; // -100 to 100
  status: "Bullish" | "Bearish" | "Neutral";
}

export interface IntelligenceData {
  sentiment: MarketSentiment;
  sectors: SectorData[];
  indicators: {
    label: string;
    value: string;
    trend: string;
  }[];
}

export async function getMarketIntelligence(marketContext?: any): Promise<IntelligenceData> {
  const ai = getAI();
  
  const marketSummary = marketContext ? 
    `LIVE DATA FEED SNAPSHOT (${marketContext.timestamp}):
     - EQUITIES: ${marketContext.markets.map((m: any) => `${m.symbol}: ${m.price} (${m.change != null ? m.change.toFixed(2) : '0.00'}%)`).join(', ')}
     - CRYPTO: ${marketContext.crypto.map((c: any) => `${c.symbol}: ${c.price} (${c.change != null ? c.change.toFixed(2) : '0.00'}%)`).join(', ')}` 
    : 'No real-time data available.';

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `You are a Tier-1 Institutional Quant Analyst. Your task is to analyze the provided real-time data and determine the EXACT strength of various sectors.

    REAL-TIME DATA FEED:
    ${marketSummary}

    STRICT ANALYSIS RULES:
    1. DIRECTIONAL ACCURACY: If the corresponding index/tickers are DOWN (negative percentage), the sector strength MUST be negative. If UP, strength MUST be positive.
    2. SECTOR MAPPING:
       - BANKING: Look at ^NSEBANK, HDFCBANK.NS, ICICIBANK.NS, SBIN.NS.
       - TECH/IT: Look at TCS.NS, INFY.NS.
       - ENERGY/RELIANCE: Look at RELIANCE.NS.
       - CRYPTO: Look at BTC and ETH performance.
    3. STRENGTH SCORE (-100 to 100):
       - If a sector is down by >1%, strength should be between -60 and -100.
       - If down by <1%, strength should be between -10 and -50.
       - Use 0 for perfectly flat sectors.
    4. NO HALLUCINATIONS: Do not claim a sector is up if its primary tickers are negative. This is critical for institutional integrity.
    5. SMC CONTEXT: Briefly explain the institutional liquidity flow in the explanation.`,
    config: {
      systemInstruction: "You are a Senior Institutional Quantitative Analyst. Format response as JSON. The 'strength' field in 'sectors' represents a directional momentum score from -100 to 100, not a price percentage. It MUST strictly follow the direction of the provided prices.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sentiment: {
            type: Type.OBJECT,
            properties: {
              bullishPercent: { type: Type.NUMBER },
              bearishPercent: { type: Type.NUMBER },
              fearGreedIndex: { type: Type.NUMBER },
              fearGreedLabel: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ["bullishPercent", "bearishPercent", "fearGreedIndex", "fearGreedLabel", "explanation"]
          },
          sectors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                strength: { type: Type.NUMBER },
                status: { type: Type.STRING }
              },
              required: ["name", "strength", "status"]
            }
          },
          indicators: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.STRING },
                trend: { type: Type.STRING }
              },
              required: ["label", "value", "trend"]
            }
          }
        },
        required: ["sentiment", "sectors", "indicators"]
      }
    }
  });

  return JSON.parse(result.text);
}

export async function processVoiceInput(input: string, context?: IntelligenceData, marketData?: any): Promise<string> {
  const ai = getAI();
  
  const marketText = marketData 
    ? `Live Market Snapshot: ${marketData.markets.slice(0, 5).map((m: any) => `${m.symbol}: ${m.price}`).join(', ')}.`
    : '';

  const contextText = context 
    ? `Current Market Context: Bullish ${context.sentiment.bullishPercent}%, Bearish ${context.sentiment.bearishPercent}%. 
       Fear/Greed: ${context.sentiment.fearGreedLabel} (${context.sentiment.fearGreedIndex}). 
       Top Sectors: ${context.sectors.slice(0, 3).map(s => `${s.name} (${s.status})`).join(', ')}.`
    : '';

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `${marketText}\n${contextText}\n\nUser Query: "${input}"`,
    config: {
      systemInstruction: "You are the ShriVatsa Insights AI assistant. Use a professional, calm, and technical tone. Focus on SMC (Smart Money Concepts), liquidity, and institutional flow. Incorporate the provided Market Context and Live Snapshot if available to be as accurate as possible. Keep replies concise and actionable."
    }
  });
  return response.text;
}
