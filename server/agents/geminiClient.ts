import { GenerateContentResponse, GoogleGenAI, ThinkingLevel } from '@google/genai';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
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

export function parseJsonSafely(rawText: string | undefined, agentLabel: string): unknown {
  const cleaned = (rawText || '').trim();
  if (!cleaned) {
    throw new Error(`${agentLabel} returned an empty response.`);
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error(`${agentLabel} returned malformed JSON.`);
  }
}

function isTransientUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('timed out') ||
    msg.includes('TimeoutError') ||
    msg.includes('aborted')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateStructuredJson(params: {
  contents: unknown;
  responseSchema: Record<string, unknown>;
  agentLabel: string;
}): Promise<unknown> {
  const ai = getGeminiClient();

  const attempts: Array<{ model: string; useLowThinking: boolean; timeoutMs: number; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useLowThinking: true, timeoutMs: 22000, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useLowThinking: true, timeoutMs: 25000, delayMs: 700 },
    { model: 'gemini-3.1-flash-lite', useLowThinking: false, timeoutMs: 25000, delayMs: 1200 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      const response: GenerateContentResponse = await withTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: params.contents as never,
          config: {
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema as never,
            ...(attempt.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        }),
        attempt.timeoutMs,
        `${params.agentLabel} (${attempt.model})`
      );
      return parseJsonSafely(response.text, params.agentLabel);
    } catch (err) {
      lastError = err;
      if (!isTransientUnavailableError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini API request failed.');
}
