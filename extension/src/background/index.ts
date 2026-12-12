import {
  getBackendUrl,
  getLastRemainingToday,
  getOrCreateInstallId,
  setBackendUrl,
  setLastRemainingToday,
} from '../shared/storage';
import type { CheckResponse, PostDraft, RuleItem, RuntimeMessage } from '../shared/types';
import { fetchSubredditRules } from './redditApi';

async function handleCheckPost(payload: {
  platform: string;
  community: string;
  draft: PostDraft;
  prefetchedRules?: {
    rules: RuleItem[];
    submitText: string;
  };
}): Promise<CheckResponse> {
  const [installId, backendUrl, rulesData] = await Promise.all([
    getOrCreateInstallId(),
    getBackendUrl(),
    fetchSubredditRules(payload.community, payload.prefetchedRules),
  ]);

  const response = await fetch(`${backendUrl}/api/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      installId,
      platform: payload.platform,
      community: `r/${rulesData.subreddit}`,
      rules: rulesData.rules,
      submitText: rulesData.submitText,
      draft: payload.draft,
    }),
  });

  const data = (await response.json()) as CheckResponse & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Backend error (${response.status})`);
  }

  if (typeof data.remainingToday === 'number') {
    await setLastRemainingToday(data.remainingToday);
  }

  return data;
}

async function handleSendFeedback(payload: {
  checkId: string;
  helpful?: boolean;
  action?: 'copied' | 'applied';
}): Promise<{ ok: boolean }> {
  const [installId, backendUrl] = await Promise.all([
    getOrCreateInstallId(),
    getBackendUrl(),
  ]);

  const response = await fetch(`${backendUrl}/api/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      installId,
      ...payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`Feedback failed (${response.status})`);
  }

  return { ok: true };
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  (async () => {
    switch (message.type) {
      case 'FETCH_RULES': {
        const data = await fetchSubredditRules(message.subreddit);
        return { ok: true, data };
      }
      case 'CHECK_POST': {
        const data = await handleCheckPost(message.payload);
        return { ok: true, data };
      }
      case 'SEND_FEEDBACK': {
        const data = await handleSendFeedback(message.payload);
        return { ok: true, data };
      }
      case 'GET_STATUS': {
        const [installId, backendUrl, remainingToday] = await Promise.all([
          getOrCreateInstallId(),
          getBackendUrl(),
          getLastRemainingToday(),
        ]);
        return {
          ok: true,
          data: { installId, backendUrl, remainingToday },
        };
      }
      case 'SET_BACKEND_URL': {
        const saved = await setBackendUrl(message.backendUrl);
        return { ok: true, data: { backendUrl: saved } };
      }
      default:
        return { ok: false, error: 'Unknown message type.' };
    }
  })()
    .then(sendResponse)
    .catch((err) => {
      const error = err instanceof Error ? err.message : 'Unexpected error.';
      sendResponse({ ok: false, error });
    });

  return true;
});
