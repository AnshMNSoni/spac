#!/usr/bin/env node

/**
 * Fetches structured rules and submission guidelines for a Reddit subreddit.
 * Zero external dependencies (requires Node.js 18+ for global fetch).
 *
 * Usage:
 *   node fetch_rules.mjs SideProject
 *   node fetch_rules.mjs r/developersIndia
 */

const rawArg = process.argv[2];

if (!rawArg || rawArg === '--help' || rawArg === '-h') {
  console.log('Usage: node fetch_rules.mjs <subreddit>');
  console.log('Example: node fetch_rules.mjs r/SideProject');
  process.exit(rawArg ? 0 : 1);
}

const subreddit = rawArg
  .trim()
  .replace(/^https?:\/\/(?:www\.|old\.)?reddit\.com\/r\//i, '')
  .replace(/^\/?r\//i, '')
  .replace(/\/.*$/, '')
  .trim();

if (!/^[A-Za-z0-9_]{2,21}$/.test(subreddit)) {
  console.error(JSON.stringify({ error: `Invalid subreddit name: "${rawArg}"` }, null, 2));
  process.exit(1);
}

const headers = {
  'User-Agent': 'reddit-rulecheck-skill/0.1 (https://github.com/AnshMNSoni/spac)',
  Accept: 'application/json',
};

function extractWikiLinks(texts, sub) {
  const found = new Set();
  const wikiRegex = new RegExp(
    `(?:https?://(?:www\\.|old\\.)?reddit\\.com)?/r/${sub}/wiki/[A-Za-z0-9_/-]+`,
    'gi'
  );
  const relativeRegex = /\/wiki\/[A-Za-z0-9_/-]+/gi;

  for (const text of texts) {
    if (!text) continue;
    for (const match of text.matchAll(wikiRegex)) {
      const normalized = match[0].startsWith('http')
        ? match[0]
        : `https://www.reddit.com${match[0]}`;
      found.add(normalized);
    }
    for (const match of text.matchAll(relativeRegex)) {
      found.add(`https://www.reddit.com/r/${sub}${match[0]}`);
    }
  }

  return Array.from(found).slice(0, 10);
}

async function main() {
  const base = `https://www.reddit.com/r/${encodeURIComponent(subreddit)}`;

  const [rulesRes, aboutRes] = await Promise.all([
    fetch(`${base}/about/rules.json`, { headers }),
    fetch(`${base}/about.json`, { headers }),
  ]);

  if (!rulesRes.ok) {
    const message =
      rulesRes.status === 404
        ? `Subreddit r/${subreddit} not found.`
        : `Reddit blocked or failed to return rules (HTTP ${rulesRes.status}). Ask the user to paste the sidebar rules or check via web search.`;
    console.error(JSON.stringify({ error: message, status: rulesRes.status, subreddit }, null, 2));
    process.exit(1);
  }

  const rulesJson = await rulesRes.json();
  const rules = (rulesJson.rules ?? []).map((r) => ({
    shortName: r.short_name?.trim() || 'Untitled Rule',
    description: r.description?.trim() || '',
    violationReason: r.violation_reason?.trim() || undefined,
    kind: r.kind || undefined,
  }));

  let submitText = '';
  let publicDescription = '';
  if (aboutRes.ok) {
    const aboutJson = await aboutRes.json();
    submitText = aboutJson.data?.submit_text?.trim() || '';
    publicDescription = aboutJson.data?.public_description?.trim() || '';
  }

  const wikiLinks = extractWikiLinks(
    [
      submitText,
      publicDescription,
      ...rules.flatMap((r) => [r.description, r.violationReason || '']),
    ],
    subreddit
  );

  const output = {
    subreddit: `r/${subreddit}`,
    rules,
    submitText: submitText || publicDescription || '',
    wikiLinks,
  };

  console.log(JSON.stringify(output, null, 2));
}

main().catch((err) => {
  console.error(
    JSON.stringify(
      {
        error: err instanceof Error ? err.message : 'Unexpected fetch error.',
        subreddit,
      },
      null,
      2
    )
  );
  process.exit(1);
});
