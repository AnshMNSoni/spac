import { redditAdapter } from '../adapters/reddit';
import type { CheckResponse, RuntimeMessage } from '../shared/types';
import {
  isRuleCheckMounted,
  mountRuleCheckUi,
  removeRuleCheckUi,
  syncRuleCheckTheme,
} from './ui';

function sendRuntimeMessage<T>(message: RuntimeMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: { ok: boolean; data?: T; error?: string }) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!response?.ok) {
        reject(new Error(response?.error || 'Request failed.'));
        return;
      }
      resolve(response.data as T);
    });
  });
}

function tryMount(): void {
  const url = new URL(window.location.href);
  if (!redditAdapter.isPostComposerPage(url)) {
    removeRuleCheckUi();
    return;
  }

  if (isRuleCheckMounted()) {
    return;
  }

  const anchor = redditAdapter.findActionAnchor();
  if (!anchor) return;

  mountRuleCheckUi(anchor, {
    onCheck: async () => {
      const community = redditAdapter.getCommunityName();
      if (!community) {
        throw new Error('Select a subreddit first so we can fetch its rules.');
      }
      const draft = redditAdapter.extractDraft();
      if (!draft.title && !draft.body && !draft.url) {
        throw new Error('Write a title or post body before checking.');
      }

      const prefetchedRules = await redditAdapter.prefetchRules?.(community);

      return sendRuntimeMessage<CheckResponse>({
        type: 'CHECK_POST',
        payload: {
          platform: redditAdapter.platform,
          community,
          draft,
          prefetchedRules,
        },
      });
    },
    onApplySuggestion: (fields) => {
      return redditAdapter.applySuggestion?.(fields) ?? false;
    },
    onFeedback: (payload) => {
      sendRuntimeMessage<{ ok: boolean }>({
        type: 'SEND_FEEDBACK',
        payload,
      }).catch(() => {
        // Non-critical analytics call; ignore network errors silently.
      });
    },
  });
}

let lastUrl = window.location.href;
let mountTimer: number | null = null;

function scheduleMount(): void {
  if (mountTimer !== null) {
    window.clearTimeout(mountTimer);
  }
  mountTimer = window.setTimeout(() => {
    mountTimer = null;
    tryMount();
  }, 250);
}

// Initial mount
scheduleMount();

// Watch Reddit SPA DOM updates and URL changes (no attributes here to avoid self-triggering loops)
const domObserver = new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    removeRuleCheckUi();
    scheduleMount();
    return;
  }

  if (!isRuleCheckMounted()) {
    scheduleMount();
  }
});

domObserver.observe(document.documentElement, {
  childList: true,
  subtree: true,
});

// Watch only <html> class/data-theme attributes (subtree: false) for theme switches
const themeObserver = new MutationObserver(() => {
  syncRuleCheckTheme();
});

themeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['class', 'data-theme'],
  subtree: false,
});
