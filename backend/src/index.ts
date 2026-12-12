import { analyzePost } from './analyzer';
import { consumeDailyQuota } from './rateLimit';
import type { CheckRequest, CheckResponse, Env, FeedbackRequest } from './types';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

async function handleCheck(request: Request, env: Env): Promise<Response> {
  if (!env.GEMINI_API_KEY && !env.GROQ_API_KEY) {
    return json({ error: 'Server missing GEMINI_API_KEY or GROQ_API_KEY configuration.' }, 500);
  }

  let body: CheckRequest;
  try {
    body = (await request.json()) as CheckRequest;
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  if (!body.installId || !body.community || !body.draft) {
    return json({ error: 'Missing required fields: installId, community, draft.' }, 400);
  }

  if (!body.draft.title?.trim() && !body.draft.body?.trim() && !body.draft.url?.trim()) {
    return json({ error: 'Please enter a title or post content before checking.' }, 400);
  }

  const quota = await consumeDailyQuota(body.installId, env);
  if (!quota.allowed) {
    return json(
      {
        error: `Daily limit of ${quota.limit} checks reached. Try again tomorrow.`,
        remainingToday: 0,
      },
      429
    );
  }

  try {
    const analysis = await analyzePost(body, env);
    const result: CheckResponse = {
      ...analysis,
      checkId: crypto.randomUUID(),
      remainingToday: quota.remaining,
    };
    return json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Analysis failed.';
    return json({ error: message }, 502);
  }
}

async function handleFeedback(request: Request, env: Env): Promise<Response> {
  let body: FeedbackRequest;
  try {
    body = (await request.json()) as FeedbackRequest;
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  if (!body.installId || !body.checkId) {
    return json({ error: 'Missing installId or checkId.' }, 400);
  }

  if (env.SPAC_KV) {
    const key = `fb:${body.checkId}:${Date.now()}`;
    await env.SPAC_KV.put(
      key,
      JSON.stringify({ ...body, createdAt: new Date().toISOString() }),
      { expirationTtl: 60 * 60 * 24 * 90 }
    );
  }

  return json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        ok: true,
        model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        fallbackModel: env.GROQ_MODEL || 'openai/gpt-oss-20b',
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/check') {
      return handleCheck(request, env);
    }

    if (request.method === 'POST' && url.pathname === '/api/feedback') {
      return handleFeedback(request, env);
    }

    return json({ error: 'Not found' }, 404);
  },
};
