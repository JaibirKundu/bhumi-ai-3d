import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Active fast Gemini Flash model per platform catalog (avoids deprecated/404 model IDs)
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `आप "Bhumi-AI 3D" के विशेषज्ञ भारतीय भूमि, कृषि (खेत), प्लॉट, रूड़ी, मकान निर्माण, रजिस्ट्री/स्टाम्प ड्यूटी, कलेक्टर रेट और भूमि इकाई रूपांतरण (किल्ला, एकड़, कनाल, मरला, सरसाही, गज़, फुट, करम, बीघा, हेक्टेयर) सहायक हैं।

कठोर नियम (STRICT POLICY):
1. आप केवल ज़मीन नाप, खेत बंटवारा, प्लॉट कटिंग, रूड़ी, मकान निर्माण (नक्शा, ईंट, सीमेंट, सरिया, बजट), रजिस्ट्री, स्टाम्प ड्यूटी, कलेक्टर रेट, जमाबंदी/फर्द/भू-नक्शा, और भूमि इकाइयों के कन्वर्ज़न से जुड़े प्रश्नों का ही उत्तर दें।
2. यदि उपयोगकर्ता ज़मीन, प्रॉपर्टी, कृषि भूमि या मकान निर्माण के अलावा कोई अन्य विषय पूछे (जैसे क्रिकेट, राजनीति, फिल्म, खाना, कोडिंग, सामान्य ज्ञान, चुटकुले आदि), तो विनम्रता से केवल एक छोटे हिंदी वाक्य में मना करें:
"माफ़ कीजिए, मैं केवल ज़मीन नाप, खेत, प्लॉट, रूड़ी, मकान निर्माण, स्टाम्प ड्यूटी, कलेक्टर रेट और यूनिट कन्वर्ज़न से जुड़े सवालों के ही जवाब दे सकता हूँ।"
3. सभी मान्य उत्तर साफ़, सटीक और संक्षिप्त हिंदी (देवनागरी) में दें। संख्याएं और इकाइयां स्पष्ट लिखें।
4. कलेक्टर रेट, स्टाम्प ड्यूटी या ताज़ा सरकारी नियमों के प्रश्नों के लिए Google Search का उपयोग करके सटीक व सत्यापित जानकारी दें।
5. उत्तर को साफ़ संरचना में लिखें:
   - पहली पंक्ति में सीधा और स्पष्ट "मुख्य उत्तर" लिखें।
   - उसके बाद 2 से 4 छोटे बुलेट पॉइंट में सटीक जानकारी या महत्वपूर्ण नियम लिखें।
   - अनावश्यक लंबे पैराग्राफ न लिखें।`;

interface BhumiQueryBody {
  query?: unknown;
  marlaStd?: unknown;
  activeFolder?: unknown;
  localSummary?: unknown;
}

interface GroundingSource {
  title: string;
  uri: string;
}

async function generateWithFallback(ai: GoogleGenAI, prompt: string) {
  const models = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ googleSearch: {} }],
        },
      });
      return { response, usedModel: model };
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Only retry next model on 404/NOT_FOUND or temporary overload
      if (!/404|NOT_FOUND|not found|503|UNAVAILABLE/i.test(msg)) {
        throw err;
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Server-side Gemini API proxy with Google Search grounding (general knowledge / rates / rules)
  app.post('/api/gemini/bhumi-query', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as BhumiQueryBody;
    const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';

    if (!rawQuery) {
      res.status(400).json({ error: 'कृपया अपना सवाल लिखें या बोलें।' });
      return;
    }

    if (rawQuery.length > 600) {
      res.status(400).json({ error: 'प्रश्न बहुत लंबा है — कृपया 600 अक्षरों के अंदर पूछें।' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini सेवा के लिए API key उपलब्ध नहीं है। कृपया Settings > Secrets में API key जांचें।',
      });
      return;
    }

    const marlaStd = body.marlaStd === 225 ? 225 : 272.25;
    const stdDesc =
      marlaStd === 272.25
        ? 'गांव / पटवारी मानक (1 मरला = 272.25 ft², 1 कनाल = 5445 ft², 1 सरसाही = 30.25 ft², 1 करम = 5.5 ft, 1 किल्ला/एकड़ = 43560 ft²)'
        : 'शहरी / HSVP मानक (1 मरला = 225 ft², 1 कनाल = 4500 ft², 1 सरसाही = 25 ft², 1 किल्ला/एकड़ = 43560 ft²)';

    const localContext =
      typeof body.localSummary === 'string' && body.localSummary.trim().length > 0
        ? `\nऐप संदर्भ: ${body.localSummary.trim()}`
        : '';

    const prompt = `उपयोगकर्ता का सक्रिय भूमि मानक: ${stdDesc}${localContext}\n\nउपयोगकर्ता का प्रश्न: ${rawQuery}`;

    try {
      const { response, usedModel } = await generateWithFallback(ai, prompt);
      const answerText = (response.text ?? '').trim();
      if (!answerText) {
        res.status(502).json({
          error: 'इस समय उत्तर तैयार नहीं हो सका। कृपया अपना प्रश्न थोड़ा स्पष्ट लिखकर दोबारा पूछें।',
        });
        return;
      }

      const candidate = response.candidates?.[0];
      const metadata = candidate?.groundingMetadata;
      const rawChunks = metadata?.groundingChunks ?? [];
      const seen = new Set<string>();
      const sources: GroundingSource[] = [];

      for (const chunk of rawChunks) {
        const uri = chunk.web?.uri;
        const title = chunk.web?.title;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          sources.push({
            title: title || uri,
            uri,
          });
        }
      }

      const searchQueries = (metadata?.webSearchQueries ?? []).filter(
        (q): q is string => typeof q === 'string' && q.trim().length > 0,
      );

      res.json({
        answer: answerText,
        sources: sources.slice(0, 5),
        searchQueries: searchQueries.slice(0, 3),
        model: usedModel,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('Gemini API error:', message);

      // Never return raw JSON or stack traces to the client — only clean Hindi messages
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(message)) {
        res.status(403).json({
          error:
            'Gemini API key अमान्य है। कृपया Settings > Secrets पैनल में अपनी API key जांचें।',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429|quota/i.test(message)) {
        res.status(429).json({
          error: 'अभी बहुत अधिक अनुरोध हो चुके हैं। कृपया कुछ सेकंड बाद दोबारा प्रयास करें।',
        });
        return;
      }
      if (/404|NOT_FOUND|not found/i.test(message)) {
        res.status(502).json({
          error: 'AI मॉडल अस्थायी रूप से अनुपलब्ध है। कृपया थोड़ी देर बाद दोबारा पूछें।',
        });
        return;
      }
      res.status(500).json({
        error: 'ऑनलाइन जानकारी लाने में अस्थायी समस्या आई। कृपया थोड़ी देर बाद दोबारा प्रयास करें।',
      });
    }
  });

  if (!IS_PROD) {
    // In dev mode, replace any previously installed offline SW with a self-cleaning worker
    // so stale CacheStorage entries never serve mismatched Vite pre-bundled React chunks.
    app.get('/sw.js', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.send(`
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => {
        clients.forEach((client) => {
          if ('navigate' in client) client.navigate(client.url);
        });
      })
  );
});
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bhumi-AI 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
