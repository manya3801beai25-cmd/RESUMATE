import { GoogleGenAI } from '@google/genai';

export function parseRequestBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  if (typeof req.body === 'object') {
    return req.body;
  }
  return null;
}

export function extractErrorInfo(error) {
  const rawMessage = typeof error?.message === 'string' ? error.message : 'Unknown Gemini API error';
  let status = error?.status || error?.statusCode;
  let message = rawMessage;
  let apiStatus = '';

  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const errObj = parsed?.error || parsed;
      if (typeof errObj?.code === 'number') status = status || errObj.code;
      if (typeof errObj?.message === 'string' && errObj.message.trim()) {
        message = errObj.message.trim();
      }
      if (typeof errObj?.status === 'string') apiStatus = errObj.status;
    } catch {}
  }

  return { status, apiStatus, message, rawMessage };
}

export function isRetryableModelError(error) {
  const { status, apiStatus, message } = extractErrorInfo(error);
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') return true;
  if ([404, 408, 429, 500, 502, 503, 504].includes(status)) return true;
  if (['UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'INTERNAL', 'NOT_FOUND', 'DEADLINE_EXCEEDED'].includes(apiStatus)) {
    return true;
  }
  return /high demand|unavailable|overloaded|try again later|rate limit|quota|not found|timeout|timed out|abort|deadline|fetch failed|econnreset/i.test(
    message
  );
}

export function mapGeminiError(error, actionLabel = 'complete Gemini request') {
  const { status, apiStatus, message } = extractErrorInfo(error);

  if (
    status === 401 ||
    status === 403 ||
    /api key|api_key|unauthorized|permission denied/i.test(message)
  ) {
    return {
      statusCode: 401,
      message: 'Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in your environment.',
    };
  }

  if (
    status === 503 ||
    apiStatus === 'UNAVAILABLE' ||
    /high demand|unavailable|overloaded/i.test(message)
  ) {
    return {
      statusCode: 503,
      message: 'Gemini is temporarily experiencing high demand. Please click Retry in a few seconds.',
    };
  }

  if (status === 429 || /quota|rate limit|resource_exhausted/i.test(message)) {
    return {
      statusCode: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
    };
  }

  if (status >= 400 && status < 500) {
    return {
      statusCode: status,
      message,
    };
  }

  return {
    statusCode: 502,
    message: `Failed to ${actionLabel}: ${message}`,
  };
}

/**
 * Validates HTTP method (POST/OPTIONS), API key, and JSON body.
 * Returns { body, apiKey, modelsToTry } or null if a response was already sent.
 */
export function prepareGeminiPostRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).end();
    return null;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return null;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    res.status(500).json({
      error:
        'GEMINI_API_KEY is not configured. Add a valid key to .env (locally) or Vercel Environment Variables.',
    });
    return null;
  }

  const body = parseRequestBody(req);
  if (body === null) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return null;
  }

  const modelsToTry = Array.from(
    new Set(
      [
        (process.env.GEMINI_MODEL || '').trim(),
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-3.8-flash',
      ].filter(Boolean)
    )
  );

  return { body, apiKey, modelsToTry };
}

/**
 * Calls Gemini with structured JSON schema output and model fallback on transient errors.
 */
export async function generateStructuredJson({
  apiKey,
  modelsToTry,
  prompt,
  responseSchema,
  temperature = 0.8,
  timeout = 15000,
}) {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout } });
  let lastError = null;

  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error('Gemini returned invalid JSON output.');
      }

      return { data: parsed, model };
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini models failed to respond.');
}
