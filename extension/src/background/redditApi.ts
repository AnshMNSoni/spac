import { getCachedRules, setCachedRules } from '../shared/storage';
import type { RuleItem, SubredditRulesPayload } from '../shared/types';

interface RedditRulesApiResponse {
  rules?: Array<{
    short_name?: string;
    description?: string;
    violation_reason?: string;
    kind?: string;
  }>;
}

interface RedditAboutApiResponse {
  data?: {
    submit_text?: string;
    public_description?: string;
  };
}

export async function fetchSubredditRules(
  subreddit: string,
  prefetched?: { rules: RuleItem[]; submitText: string }
): Promise<SubredditRulesPayload> {
  const cleanSub = subreddit.replace(/^r\//i, '').trim();
  if (!cleanSub) {
    throw new Error('No subreddit selected.');
  }

  const cached = await getCachedRules(cleanSub);
  if (cached) {
    return cached;
  }

  if (prefetched && (prefetched.rules.length > 0 || prefetched.submitText.trim().length > 0)) {
    const payload: SubredditRulesPayload = {
      subreddit: cleanSub,
      rules: prefetched.rules,
      submitText: prefetched.submitText,
      fetchedAt: Date.now(),
    };
    await setCachedRules(payload);
    return payload;
  }

  const [rulesRes, aboutRes] = await Promise.all([
    fetch(`https://www.reddit.com/r/${encodeURIComponent(cleanSub)}/about/rules.json`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }),
    fetch(`https://www.reddit.com/r/${encodeURIComponent(cleanSub)}/about.json`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }),
  ]);

  if (!rulesRes.ok) {
    if (rulesRes.status === 404) {
      throw new Error(`Subreddit r/${cleanSub} was not found.`);
    }
    throw new Error(`Failed to fetch rules for r/${cleanSub} (${rulesRes.status}).`);
  }

  const rulesJson = (await rulesRes.json()) as RedditRulesApiResponse;
  const rules: RuleItem[] = (rulesJson.rules ?? []).map((r) => ({
    shortName: r.short_name?.trim() || 'Untitled Rule',
    description: r.description?.trim() || '',
    violationReason: r.violation_reason?.trim() || undefined,
    kind: r.kind || undefined,
  }));

  let submitText = '';
  if (aboutRes.ok) {
    const aboutJson = (await aboutRes.json()) as RedditAboutApiResponse;
    submitText =
      aboutJson.data?.submit_text?.trim() ||
      aboutJson.data?.public_description?.trim() ||
      '';
  }

  const payload: SubredditRulesPayload = {
    subreddit: cleanSub,
    rules,
    submitText,
    fetchedAt: Date.now(),
  };

  await setCachedRules(payload);
  return payload;
}
