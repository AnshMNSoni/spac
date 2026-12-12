import type { AnalysisResult, CheckRequest, Env } from './types';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: {
      type: 'STRING',
      enum: ['pass', 'warning', 'high_risk'],
    },
    summary: { type: 'STRING' },
    flaggedRules: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          ruleTitle: { type: 'STRING' },
          severity: {
            type: 'STRING',
            enum: ['warning', 'violation'],
          },
          reason: { type: 'STRING' },
          suggestion: { type: 'STRING' },
        },
        required: ['ruleTitle', 'severity', 'reason'],
      },
    },
    unverifiableNotes: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    suggestedTitle: {
      type: 'STRING',
      nullable: true,
    },
    suggestedBody: {
      type: 'STRING',
      nullable: true,
    },
  },
  required: [
    'verdict',
    'summary',
    'flaggedRules',
    'unverifiableNotes',
    'suggestedTitle',
    'suggestedBody',
  ],
};

function buildPrompt(input: CheckRequest): string {
  const rulesText =
    input.rules.length > 0
      ? input.rules
          .map((r, i) => {
            const parts = [`${i + 1}. ${r.shortName}`];
            if (r.description) parts.push(`Description: ${r.description}`);
            if (r.violationReason) parts.push(`Removal reason: ${r.violationReason}`);
            return parts.join('\n   ');
          })
          .join('\n\n')
      : 'No structured rules provided.';

  const submitGuidelines = input.submitText?.trim()
    ? input.submitText.trim().slice(0, 3000)
    : 'None provided.';

  return `You are a concise community-posting compliance checker for ${input.platform}.
Analyze the user's draft for "${input.community}" against the community rules.

COMMUNITY RULES:
${rulesText}

SUBMISSION GUIDELINES:
${submitGuidelines}

USER'S DRAFT:
- Post type: ${input.draft.postType}
- Selected flair: ${input.draft.selectedFlair || 'None selected'}
- Title: ${input.draft.title || '(empty)'}
- Link URL: ${input.draft.url || '(none)'}
- Body:
${input.draft.body || '(empty)'}

INSTRUCTIONS:
1. Only flag rules genuinely at risk. Do NOT invent rules.
2. Keep every field short, direct, and free of filler text:
   - "summary": 1 short sentence.
   - "reason": 1 short sentence explaining why.
   - "suggestion": 1 short actionable fix (optional).
3. Set verdict: "high_risk" if any violation, "warning" if borderline/missing flair/tag, "pass" if compliant.
4. Put uncheckable requirements (e.g. karma, account age) as brief items in "unverifiableNotes".
5. Only set "suggestedTitle" or "suggestedBody" if a rewrite directly fixes a flagged issue; otherwise null.
6. Return valid JSON with keys: verdict, summary, flaggedRules, unverifiableNotes, suggestedTitle, suggestedBody.`;
}

function normalizeResult(rawText: string): AnalysisResult {
  const parsed = JSON.parse(rawText) as Partial<AnalysisResult>;
  return {
    verdict:
      parsed.verdict === 'pass' ||
      parsed.verdict === 'warning' ||
      parsed.verdict === 'high_risk'
        ? parsed.verdict
        : 'warning',
    summary: parsed.summary || 'Analysis complete.',
    flaggedRules: Array.isArray(parsed.flaggedRules) ? parsed.flaggedRules : [],
    unverifiableNotes: Array.isArray(parsed.unverifiableNotes)
      ? parsed.unverifiableNotes
      : [],
    suggestedTitle: parsed.suggestedTitle ?? null,
    suggestedBody: parsed.suggestedBody ?? null,
  };
}

async function analyzeWithGemini(
  prompt: string,
  apiKey: string,
  model: string
): Promise<AnalysisResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  return normalizeResult(rawText);
}

async function pickAvailableGroqModel(apiKey: string): Promise<string | null> {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as { data?: Array<{ id?: string }> };
  const ids = (data.data ?? [])
    .map((m) => m.id)
    .filter((id): id is string => Boolean(id))
    .filter(
      (id) =>
        !/whisper|tts|guard|safeguard|orpheus/i.test(id)
    );

  const preferred = [
    'openai/gpt-oss-20b',
    'llama-3.1-8b-instant',
    'openai/gpt-oss-120b',
    'llama-3.3-70b-versatile',
  ];
  for (const p of preferred) {
    if (ids.includes(p)) return p;
  }
  return ids[0] ?? null;
}

async function callGroqChat(
  prompt: string,
  apiKey: string,
  model: string
): Promise<Response> {
  return fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'You output strictly valid JSON matching the requested schema.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });
}

async function analyzeWithGroq(
  prompt: string,
  apiKey: string,
  model: string
): Promise<AnalysisResult> {
  let response = await callGroqChat(prompt, apiKey, model);

  if (response.status === 404) {
    const discovered = await pickAvailableGroqModel(apiKey);
    if (discovered && discovered !== model) {
      response = await callGroqChat(prompt, apiKey, discovered);
    }
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error('Groq returned an empty response.');
  }

  return normalizeResult(rawText);
}

export async function analyzePost(
  input: CheckRequest,
  env: Env
): Promise<AnalysisResult> {
  const prompt = buildPrompt(input);
  const geminiModel = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const groqModel = env.GROQ_MODEL || 'openai/gpt-oss-20b';

  if (env.GEMINI_API_KEY) {
    try {
      return await analyzeWithGemini(prompt, env.GEMINI_API_KEY, geminiModel);
    } catch (geminiErr) {
      if (env.GROQ_API_KEY) {
        return await analyzeWithGroq(prompt, env.GROQ_API_KEY, groqModel);
      }
      throw geminiErr;
    }
  }

  if (env.GROQ_API_KEY) {
    return await analyzeWithGroq(prompt, env.GROQ_API_KEY, groqModel);
  }

  throw new Error('Server missing GEMINI_API_KEY and GROQ_API_KEY configuration.');
}
