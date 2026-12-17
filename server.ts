import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApps, initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_TRIP_CATEGORIES = new Set([
  'nature',
  'fort-heritage',
  'wildlife',
  'coastal',
  'mountain',
  'spiritual',
]);

const ALLOWED_STOP_CATEGORIES = new Set([
  'nature-waterfall',
  'scenic-overlook',
  'fort-heritage',
  'wildlife-safari',
  'trailhead',
  'temple-spiritual',
  'coastal-beach',
  'food-coffee',
  'overnight',
]);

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

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeTripCategoryServer(raw: unknown): string {
  if (typeof raw === 'string' && ALLOWED_TRIP_CATEGORIES.has(raw)) {
    return raw;
  }
  return 'nature';
}

function normalizeStopCategoryServer(raw: unknown): string {
  if (typeof raw === 'string' && ALLOWED_STOP_CATEGORIES.has(raw)) {
    return raw;
  }
  return 'scenic-overlook';
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;
const insightsServerCache = new Map<string, { expiresAt: number; payload: unknown }>();
const predictServerCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getCachedEntry(
  cache: Map<string, { expiresAt: number; payload: unknown }>,
  key: string
): unknown | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.payload;
}

function setCachedEntry(
  cache: Map<string, { expiresAt: number; payload: unknown }>,
  key: string,
  payload: unknown
) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

function isQuotaExhaustedError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(message);
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  params: {
    primaryModel: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
    fallbackModel?: 'gemini-3.5-flash-lite';
    contents: string;
    responseSchema: Record<string, unknown>;
  }
) {
  const buildConfig = (model: string) => ({
    ...(model === 'gemini-4-hydrogen'
      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : {}),
    responseMimeType: 'application/json',
    responseSchema: params.responseSchema,
  });

  try {
    return await ai.models.generateContent({
      model: params.primaryModel,
      contents: params.contents,
      config: buildConfig(params.primaryModel),
    });
  } catch (err) {
    if (
      params.fallbackModel &&
      params.fallbackModel !== params.primaryModel &&
      isQuotaExhaustedError(err)
    ) {
      return await ai.models.generateContent({
        model: params.fallbackModel,
        contents: params.contents,
        config: buildConfig(params.fallbackModel),
      });
    }
    throw err;
  }
}

function sendGeminiError(res: Response, err: unknown, fallbackMessage: string) {
  const message =
    err instanceof Error ? err.message : fallbackMessage;
  const statusMatch = message.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 502;
  if (statusCode !== 429) {
    console.error('Gemini API error:', err);
  }
  const friendlyMessage =
    statusCode === 429
      ? 'Daily free-tier AI quota is temporarily reached. Wait a moment or use a billing-enabled API key in Settings > Secrets.'
      : message || fallbackMessage;
  res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 502).json({
    error: friendlyMessage,
  });
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 45;
const aiRateLimitMap = new Map<string, number[]>();
const aiConcurrencyMap = new Map<string, number>();

async function optionalFirebaseUser(req: Request): Promise<{ uid: string } | null> {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return null;
  try {
    if (getApps().length === 0) {
      initializeApp({ credential: applicationDefault() });
    }
    const decoded = await getAuth().verifyIdToken(authorization.slice(7));
    if (!decoded.email_verified && decoded.firebase?.sign_in_provider !== 'anonymous') {
      return null;
    }
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

function isAiRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (aiRateLimitMap.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    aiRateLimitMap.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  aiRateLimitMap.set(ip, timestamps);
  if (aiRateLimitMap.size > 500) {
    for (const [key, list] of aiRateLimitMap.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        aiRateLimitMap.delete(key);
      }
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  app.use(express.json({ limit: '256kb' }));
  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      next: (err?: unknown) => void
    ) => {
      if (err instanceof SyntaxError) {
        res.status(400).json({ error: 'Invalid JSON payload.' });
        return;
      }
      next(err);
    }
  );

  app.get('/api/maps/status', (_req: Request, res: Response) => {
    const keyConfigured = Boolean(process.env.GEOAPIFY_API_KEY?.trim());
    res.json({ provider: 'geoapify', configured: keyConfigured });
  });

  async function proxyGeoapify(
    req: Request,
    res: Response,
    endpoint: 'autocomplete' | 'search' | 'reverse' | 'places' | 'routing',
    params: URLSearchParams
  ) {
    const key = process.env.GEOAPIFY_API_KEY?.trim();
    if (!key) {
      res.status(503).json({ error: 'Geoapify is not configured on the server.' });
      return;
    }
    params.set('apiKey', key);
    const paths = {
      autocomplete: 'v1/geocode/autocomplete',
      search: 'v1/geocode/search',
      reverse: 'v1/geocode/reverse',
      places: 'v2/places',
      routing: 'v1/routing',
    };
    try {
      const upstream = await fetch(
        `https://api.geoapify.com/${paths[endpoint]}?${params.toString()}`,
        { signal: AbortSignal.timeout(20_000) }
      );
      const payload = await upstream.json().catch(() => ({ error: 'Invalid provider response.' }));
      if (!upstream.ok) {
        res.status(upstream.status === 429 ? 429 : 502).json({
          error: upstream.status === 429
            ? 'Geoapify quota limit reached. Please wait before retrying.'
            : 'Geoapify request failed.',
        });
        return;
      }
      res.json(payload);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error && err.name === 'TimeoutError'
          ? 'Geoapify request timed out.'
          : 'Unable to reach Geoapify.',
      });
    }
  }

  app.get('/api/maps/autocomplete', (req, res) => {
    const text = clampString(req.query.text, 200);
    if (text.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters.' });
      return;
    }
    void proxyGeoapify(req, res, 'autocomplete', new URLSearchParams({
      text,
      limit: '8',
      lang: 'en',
      filter: 'countrycode:in',
    }));
  });

  app.get('/api/maps/geocode', (req, res) => {
    const text = clampString(req.query.text, 200);
    if (text.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters.' });
      return;
    }
    void proxyGeoapify(req, res, 'search', new URLSearchParams({
      text,
      limit: clampString(req.query.limit, 2) || '5',
      lang: 'en',
      filter: 'countrycode:in',
    }));
  });

  app.get('/api/maps/reverse', (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Valid latitude and longitude are required.' });
      return;
    }
    void proxyGeoapify(req, res, 'reverse', new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      lang: 'en',
    }));
  });

  app.get('/api/maps/places', (req, res) => {
    const categories = clampString(req.query.categories, 200);
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const radius = Math.max(100, Math.min(50_000, Number(req.query.radius) || 25_000));
    if (!categories || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Categories and valid coordinates are required.' });
      return;
    }
    void proxyGeoapify(req, res, 'places', new URLSearchParams({
      categories,
      filter: `circle:${lon},${lat},${radius}`,
      bias: `proximity:${lon},${lat}`,
      limit: '20',
      lang: 'en',
    }));
  });

  app.get('/api/maps/routing', (req, res) => {
    let waypoints: unknown;
    try {
      waypoints = JSON.parse(clampString(req.query.waypoints, 12_000));
    } catch {
      res.status(400).json({ error: 'Waypoints must be valid JSON coordinates.' });
      return;
    }
    if (!Array.isArray(waypoints) || waypoints.length < 2 || waypoints.length > 26) {
      res.status(400).json({ error: 'Routing requires 2 to 26 validated waypoints.' });
      return;
    }
    const valid = waypoints.every((point) =>
      Array.isArray(point)
      && point.length === 2
      && Number.isFinite(point[0])
      && Number.isFinite(point[1])
      && point[0] >= -180 && point[0] <= 180
      && point[1] >= -90 && point[1] <= 90
    );
    if (!valid) {
      res.status(400).json({ error: 'Invalid route coordinates.' });
      return;
    }
    const mode = clampString(req.query.mode, 20);
    const allowedModes = new Set(['drive', 'motorcycle', 'scooter', 'bicycle', 'walk']);
    if (!allowedModes.has(mode)) {
      res.status(400).json({ error: 'Unsupported routing mode.' });
      return;
    }
    void proxyGeoapify(req, res, 'routing', new URLSearchParams({
      waypoints: waypoints.map((point) => `${point[0]},${point[1]}`).join('|'),
      mode,
      details: 'instruction',
    }));
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'vatsaru',
      aiConfigured: Boolean(getGeminiClient()),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api/ai', async (req: Request, res: Response, next) => {
    req.setTimeout(30_000);
    res.setTimeout(30_000);
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const bearer = req.headers.authorization;
    let userKey = `guest:${clientIp}`;
    if (bearer) {
      if (!bearer.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Invalid authorization header.' });
        return;
      }
      const user = await optionalFirebaseUser(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required or token unverifiable.' });
        return;
      }
      userKey = `user:${user.uid}`;
    }
    const active = aiConcurrencyMap.get(userKey) ?? 0;
    if (active >= 3) {
      res.status(429).json({ error: 'Too many concurrent AI requests. Try again shortly.' });
      return;
    }
    aiConcurrencyMap.set(userKey, active + 1);
    res.on('finish', () => aiConcurrencyMap.set(
      userKey,
      Math.max(0, (aiConcurrencyMap.get(userKey) ?? 1) - 1)
    ));
    if (isAiRateLimited(clientIp)) {
      res.status(429).json({
        error:
          'Too many AI requests in a short window. Wait a few seconds and retry.',
      });
      return;
    }
    if (
      req.method === 'POST' &&
      (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
    ) {
      res.status(400).json({ error: 'Expected a JSON object request body.' });
      return;
    }
    next();
  });

  // 1. Analyze traveler intent ("guess what traveler is doing") + suggest contextual points
  app.post('/api/ai/trip-insights', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const tripName = clampString(req.body?.tripName, 120) || 'India Road Trip';
    const tripCategory = normalizeTripCategoryServer(req.body?.tripCategory);
    const selectedStop = req.body?.selectedStop
      ? {
          name: clampString(req.body.selectedStop.name, 120),
          category: clampString(req.body.selectedStop.category, 40),
          address: clampString(req.body.selectedStop.address, 200),
          scenicNotes: clampString(req.body.selectedStop.scenicNotes, 300),
        }
      : null;

    const rawStops = Array.isArray(req.body?.stops) ? req.body.stops.slice(0, 20) : [];
    const stopsSummary = rawStops.map((s: Record<string, unknown>, idx: number) => ({
      order: idx + 1,
      name: clampString(s?.name, 100),
      category: clampString(s?.category, 40),
      address: clampString(s?.address, 140),
      bestTime: clampString(s?.bestTime, 80),
      scenicNotes: clampString(s?.scenicNotes, 180),
    }));

    const forceRefresh = Boolean(req.body?.forceRefresh);
    const cacheKey = JSON.stringify({
      tripName,
      tripCategory,
      selectedStopName: selectedStop?.name || '',
      stopNames: stopsSummary.map((s: { name: string }) => s.name),
    });

    if (!forceRefresh) {
      const cachedPayload = getCachedEntry(insightsServerCache, cacheKey);
      if (cachedPayload) {
        res.json(cachedPayload);
        return;
      }
    }

    try {
      const prompt = [
        `You are Vatsaru, an expert Indian road-trip copilot.`,
        `Analyze this traveler's active route and selection in India:`,
        `Trip Name: ${tripName}`,
        `Trip Category: ${tripCategory}`,
        `Current Stops: ${JSON.stringify(stopsSummary)}`,
        selectedStop && selectedStop.name
          ? `Currently Focused Stop: ${JSON.stringify(selectedStop)}`
          : `Currently Focused Stop: None (general trip overview)`,
        `Task 1: Guess what the traveler is actually doing or seeking on this journey (travel style, mood, hidden pattern—e.g. "Monsoon Ghat Chase", "Rajput Hill-Fort Photography Circuit", "Slow Tiger Buffer-Zone Hopping", "Chai & Coastal Backwater Trail"). Keep persona short (3-6 words), reasoning crisp (1-2 sentences referencing their actual stops), 3 concise activity tags, and 2 practical India road-trip tips (permits, timing, highway food, ghats).`,
        `Task 2: Suggest 3 concrete, real places in India along or near this route (especially near the focused stop if one is selected) that fit what they are doing and avoid duplicating existing stops. Provide exact Google Places searchQuery strings ending with state and "India".`,
      ].join('\n');

      const response = await generateStructuredJson(ai, {
        primaryModel: 'gemini-3.5-flash-lite',
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            travelerGuess: {
              type: Type.OBJECT,
              properties: {
                intentTitle: { type: Type.STRING },
                persona: { type: Type.STRING },
                reasoning: { type: Type.STRING },
                vibeTags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                tips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['intentTitle', 'persona', 'reasoning', 'vibeTags', 'tips'],
            },
            suggestedStops: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  searchQuery: { type: Type.STRING },
                  category: { type: Type.STRING },
                  bestTime: { type: Type.STRING },
                  scenicNotes: { type: Type.STRING },
                  whyItFits: { type: Type.STRING },
                },
                required: [
                  'name',
                  'searchQuery',
                  'category',
                  'bestTime',
                  'scenicNotes',
                  'whyItFits',
                ],
              },
            },
          },
          required: ['travelerGuess', 'suggestedStops'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const safeSuggestions = Array.isArray(parsed.suggestedStops)
        ? parsed.suggestedStops.slice(0, 4).map((s: Record<string, unknown>) => ({
            name: clampString(s?.name, 100),
            searchQuery: clampString(s?.searchQuery, 160),
            category: normalizeStopCategoryServer(s?.category),
            bestTime: clampString(s?.bestTime, 80),
            scenicNotes: clampString(s?.scenicNotes, 340),
            whyItFits: clampString(s?.whyItFits, 240),
          }))
        : [];

      const payload = {
        travelerGuess: {
          intentTitle: clampString(parsed.travelerGuess?.intentTitle, 100) || 'Scenic India Explorer',
          persona: clampString(parsed.travelerGuess?.persona, 80) || 'Road-Trip Explorer',
          reasoning: clampString(parsed.travelerGuess?.reasoning, 500),
          vibeTags: Array.isArray(parsed.travelerGuess?.vibeTags)
            ? parsed.travelerGuess.vibeTags.slice(0, 4).map((t: unknown) => clampString(t, 44))
            : [],
          tips: Array.isArray(parsed.travelerGuess?.tips)
            ? parsed.travelerGuess.tips.slice(0, 3).map((t: unknown) => clampString(t, 240))
            : [],
        },
        suggestedStops: safeSuggestions,
      };

      setCachedEntry(insightsServerCache, cacheKey, payload);
      res.json(payload);
    } catch (err) {
      sendGeminiError(res, err, 'Unable to analyze trip insights right now.');
    }
  });

  // 2. Predict the next stop from partial letters typed by the traveler
  app.post('/api/ai/predict-stop', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const prefix = clampString(req.body?.prefix, 80);
    if (prefix.length < 2) {
      res.status(400).json({ error: 'Type at least 2 letters to predict next stop.' });
      return;
    }

    const tripName = clampString(req.body?.tripName, 120) || 'India Road Trip';
    const tripCategory = normalizeTripCategoryServer(req.body?.tripCategory);
    const targetDayTitle = clampString(req.body?.targetDayTitle, 100);
    const existingStopNames = Array.isArray(req.body?.existingStopNames)
      ? req.body.existingStopNames.slice(0, 20).map((n: unknown) => clampString(n, 100))
      : [];
    const lastStopContext = clampString(req.body?.lastStopContext, 160);

    const predictCacheKey = JSON.stringify({
      prefix: prefix.toLowerCase(),
      tripCategory,
      lastStopContext,
    });
    const cachedPredictions = getCachedEntry(predictServerCache, predictCacheKey);
    if (cachedPredictions) {
      res.json(cachedPredictions);
      return;
    }

    try {
      const prompt = [
        `You are Vatsaru's predictive next-stop engine for Indian road trips.`,
        `The user typed partial letters: "${prefix}"`,
        `Current Trip: "${tripName}" (Category: ${tripCategory})`,
        targetDayTitle ? `Target Day: "${targetDayTitle}"` : '',
        lastStopContext ? `Previous/Nearby Route Anchor: ${lastStopContext}` : '',
        existingStopNames.length > 0
          ? `Already in itinerary (avoid exact repeats): ${existingStopNames.join(', ')}`
          : '',
        `Predict 3 real Indian destinations (hill stations, forts, wildlife gates, waterfalls, temples, beaches, towns, or famous highway dhabas) whose name or popular phonetic spelling starts with or matches the letters "${prefix}", prioritized by geographic/thematic fit with this road trip.`,
        `Use valid stop categories from: nature-waterfall, scenic-overlook, fort-heritage, wildlife-safari, trailhead, temple-spiritual, coastal-beach, food-coffee, overnight.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateStructuredJson(ai, {
        primaryModel: 'gemini-3.5-flash-lite',
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  displayName: { type: Type.STRING },
                  searchQuery: { type: Type.STRING },
                  category: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  bestTime: { type: Type.STRING },
                },
                required: [
                  'displayName',
                  'searchQuery',
                  'category',
                  'reason',
                  'bestTime',
                ],
              },
            },
          },
          required: ['predictions'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const predictions = Array.isArray(parsed.predictions)
        ? parsed.predictions.slice(0, 4).map((p: Record<string, unknown>) => ({
            displayName: clampString(p?.displayName, 100),
            searchQuery: clampString(p?.searchQuery, 140),
            category: normalizeStopCategoryServer(p?.category),
            reason: clampString(p?.reason, 120),
            bestTime: clampString(p?.bestTime, 60),
          }))
        : [];

      const payload = { predictions };
      setCachedEntry(predictServerCache, predictCacheKey, payload);
      res.json(payload);
    } catch (err) {
      sendGeminiError(res, err, 'Unable to predict next stops.');
    }
  });

  // 3. ChatGPT-style Entire Trip Generator from prompt + structured inputs
  app.post('/api/ai/generate-trip', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const promptInput = clampString(req.body?.prompt, 600);
    const startCity = clampString(req.body?.startCity, 80);
    const daysCountRaw = Number(req.body?.daysCount);
    const daysCount = Number.isFinite(daysCountRaw)
      ? Math.max(1, Math.min(6, Math.round(daysCountRaw)))
      : 2;
    const categoryInput = clampString(req.body?.category, 40);
    const pace = clampString(req.body?.pace, 30) || 'balanced';
    const travelers = clampString(req.body?.travelers, 40) || 'friends';

    if (!promptInput && !startCity) {
      res.status(400).json({
        error: 'Describe your trip idea or enter a starting city in India.',
      });
      return;
    }

    try {
      const prompt = [
        `You are Vatsaru, an AI road-trip architect for India (like ChatGPT for Indian road trips).`,
        `Design a complete, realistic, drivable multi-day India road trip based on these inputs:`,
        promptInput ? `Traveler Prompt: "${promptInput}"` : '',
        startCity ? `Starting Hub / City: ${startCity}, India` : '',
        `Trip Length: ${daysCount} days`,
        categoryInput && categoryInput !== 'auto'
          ? `Requested Category: ${categoryInput}`
          : `Requested Category: infer best match from [nature, fort-heritage, wildlife, coastal, mountain, spiritual]`,
        `Driving Pace: ${pace} (relaxed = 2 stops/day, balanced = 2-3 stops/day, packed = 3-4 stops/day)`,
        `Traveler Group: ${travelers}`,
        `Rules:`,
        `- Order stops geographically in a real drivable corridor in India so consecutive driving legs make sense.`,
        `- Every stop MUST have a specific real Indian place searchQuery ending with state and "India" so Geoapify geocoding finds it reliably (e.g., "Raigad Fort Mahad Maharashtra India", "Pench National Park Turia Gate Madhya Pradesh India").`,
        `- Keep total stops <= ${Math.min(12, daysCount * 3)} and >= ${Math.max(2, daysCount)}.`,
        `- Valid trip categories: nature, fort-heritage, wildlife, coastal, mountain, spiritual.`,
        `- Valid stop categories: nature-waterfall, scenic-overlook, fort-heritage, wildlife-safari, trailhead, temple-spiritual, coastal-beach, food-coffee, overnight.`,
        `- Also include travelerGuess summarizing what this traveler is going for.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateStructuredJson(ai, {
        primaryModel: 'gemini-4-hydrogen',
        fallbackModel: 'gemini-3.5-flash-lite',
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tripName: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            category: { type: Type.STRING },
            travelerGuess: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                },
                required: ['title', 'subtitle'],
              },
            },
            stops: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayIndex: { type: Type.INTEGER },
                  searchQuery: { type: Type.STRING },
                  category: { type: Type.STRING },
                  bestTime: { type: Type.STRING },
                  scenicNotes: { type: Type.STRING },
                },
                required: [
                  'dayIndex',
                  'searchQuery',
                  'category',
                  'bestTime',
                  'scenicNotes',
                ],
              },
            },
          },
          required: [
            'tripName',
            'subtitle',
            'category',
            'travelerGuess',
            'days',
            'stops',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const safeDays =
        Array.isArray(parsed.days) && parsed.days.length > 0
          ? parsed.days.slice(0, 6).map((d: Record<string, unknown>, idx: number) => ({
              title: clampString(d?.title, 90) || `Day ${idx + 1} Drive`,
              subtitle: clampString(d?.subtitle, 140),
            }))
          : [{ title: 'Day 1 Scenic Drive', subtitle: '' }];

      const safeStops = Array.isArray(parsed.stops)
        ? parsed.stops.slice(0, 12).map((s: Record<string, unknown>) => {
            const rawIdx = Number(s?.dayIndex);
            const boundedDayIdx = Number.isFinite(rawIdx)
              ? Math.max(0, Math.min(safeDays.length - 1, Math.round(rawIdx)))
              : 0;
            return {
              dayIndex: boundedDayIdx,
              searchQuery: clampString(s?.searchQuery, 140),
              category: normalizeStopCategoryServer(s?.category),
              bestTime: clampString(s?.bestTime, 80),
              scenicNotes: clampString(s?.scenicNotes, 260),
            };
          })
        : [];

      res.json({
        template: {
          id: `ai_${Date.now()}`,
          name: clampString(parsed.tripName, 100) || 'Vatsaru AI India Route',
          subtitle: clampString(parsed.subtitle, 160),
          category: normalizeTripCategoryServer(parsed.category),
          days: safeDays,
          stops: safeStops.filter((s: { searchQuery: string }) => Boolean(s.searchQuery)),
        },
        travelerGuess: clampString(parsed.travelerGuess, 220),
      });
    } catch (err) {
      sendGeminiError(res, err, 'Unable to generate your trip right now.');
    }
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr:
          process.env.DISABLE_HMR === 'true'
            ? false
            : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.STATIC_DIR
      ? path.resolve(process.env.STATIC_DIR)
      : path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vatsaru server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Vatsaru server:', err);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    process.exit(0);
  });
}
