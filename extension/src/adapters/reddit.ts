import type { PostDraft, RuleItem } from '../shared/types';
import type { ActionAnchor, PlatformAdapter } from './types';

/**
 * Recursively searches both light DOM and open Shadow DOM trees.
 * Modern Reddit (shreddit) wraps many form controls in Web Components.
 */
function querySelectorAllDeep(
  root: Document | ShadowRoot | Element,
  selector: string,
  results: Element[] = []
): Element[] {
  const direct = root.querySelectorAll(selector);
  for (const el of direct) {
    results.push(el);
  }

  const allNodes = root.querySelectorAll('*');
  for (const node of allNodes) {
    if (node.shadowRoot) {
      querySelectorAllDeep(node.shadowRoot, selector, results);
    }
  }

  return results;
}

function querySelectorDeep(
  root: Document | ShadowRoot | Element,
  selector: string
): HTMLElement | null {
  const matches = querySelectorAllDeep(root, selector);
  return (matches[0] as HTMLElement | undefined) ?? null;
}

function findTitleElement(): HTMLInputElement | HTMLTextAreaElement | null {
  const selectors = [
    'textarea[name="title"]',
    'input[name="title"]',
    'faceplate-textarea-input[name="title"] textarea',
    'textarea[placeholder*="Title" i]',
    'input[placeholder*="Title" i]',
  ];
  for (const sel of selectors) {
    const el = querySelectorDeep(document, sel);
    if (el && (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) {
      return el;
    }
  }
  return null;
}

function findBodyElement(): HTMLElement | null {
  const selectors = [
    'shreddit-composer div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea[name="body"]',
    'textarea[placeholder*="Body" i]',
  ];
  for (const sel of selectors) {
    const el = querySelectorDeep(document, sel);
    if (el) return el;
  }
  return null;
}

function findUrlElement(): HTMLInputElement | HTMLTextAreaElement | null {
  const selectors = [
    'input[name="url"]',
    'textarea[name="url"]',
    'input[placeholder*="URL" i]',
    'textarea[placeholder*="Link URL" i]',
  ];
  for (const sel of selectors) {
    const el = querySelectorDeep(document, sel);
    if (el && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
      return el;
    }
  }
  return null;
}

function detectPostType(urlEl: HTMLElement | null): PostDraft['postType'] {
  if (urlEl && urlEl.offsetParent !== null) {
    return 'link';
  }
  const activeTab = querySelectorDeep(
    document,
    'button[role="tab"][aria-selected="true"], [aria-selected="true"][data-post-type]'
  );
  const label = activeTab?.textContent?.toLowerCase() || '';
  if (label.includes('link')) return 'link';
  if (label.includes('image') || label.includes('video')) return 'image';
  if (label.includes('poll')) return 'poll';
  if (label.includes('text')) return 'text';
  return 'text';
}

function detectFlair(): string | undefined {
  const flairSelectors = [
    'button[aria-label*="flair" i]',
    '[data-testid="flair-picker"]',
    'r-post-flairs-modal-trigger button',
  ];
  for (const sel of flairSelectors) {
    const el = querySelectorDeep(document, sel);
    const text = el?.textContent?.trim();
    if (
      text &&
      !/add flair/i.test(text) &&
      !/select flair/i.test(text) &&
      text.length < 80
    ) {
      return text;
    }
  }
  return undefined;
}

function dispatchInputEvents(el: HTMLElement): void {
  el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
}

export const redditAdapter: PlatformAdapter = {
  platform: 'reddit',

  isPostComposerPage(url: URL): boolean {
    return /^\/(?:r\/[^/]+\/)?submit\/?$/i.test(url.pathname);
  },

  getCommunityName(): string | null {
    const urlMatch = window.location.pathname.match(/^\/r\/([^/]+)\/submit/i);
    if (urlMatch?.[1]) {
      return urlMatch[1];
    }

    // Fallback when on /submit and user picks a community from the dropdown.
    const pickerSelectors = [
      'community-picker-composer button',
      'button[aria-label*="Choose a community" i]',
      '[data-testid="community-picker"]',
    ];
    for (const sel of pickerSelectors) {
      const el = querySelectorDeep(document, sel);
      const match = el?.textContent?.match(/r\/([A-Za-z0-9_]+)/);
      if (match?.[1]) return match[1];
    }

    return null;
  },

  extractDraft(): PostDraft {
    const titleEl = findTitleElement();
    const bodyEl = findBodyElement();
    const urlEl = findUrlElement();

    const title = titleEl?.value?.trim() || '';
    let body = '';
    if (bodyEl) {
      body =
        bodyEl instanceof HTMLTextAreaElement || bodyEl instanceof HTMLInputElement
          ? bodyEl.value.trim()
          : (bodyEl.innerText || bodyEl.textContent || '').trim();
    }

    return {
      postType: detectPostType(urlEl),
      title,
      body,
      url: urlEl?.value?.trim() || undefined,
      selectedFlair: detectFlair(),
    };
  },

  findActionAnchor(): ActionAnchor | null {
    const buttons = querySelectorAllDeep(document, 'button');
    let postBtn: HTMLElement | null = null;

    for (const node of buttons) {
      if (!(node instanceof HTMLElement)) continue;
      const text = node.textContent?.trim();
      const type = node.getAttribute('type');
      const id = node.id || '';
      if (
        text === 'Post' &&
        (type === 'submit' || id.includes('submit') || node.closest('form'))
      ) {
        postBtn = node;
        break;
      }
    }

    if (!postBtn) {
      for (const node of buttons) {
        if (node instanceof HTMLElement && node.textContent?.trim() === 'Post') {
          postBtn = node;
          break;
        }
      }
    }

    if (!postBtn) return null;

    // If the Post button lives inside a Web Component's ShadowRoot (e.g.
    // r-post-form-submit-button / faceplate-tracker), walk out to the host
    // element so we insert next to the Post button rather than inside its pill.
    let target: HTMLElement = postBtn;
    while (target.getRootNode() instanceof ShadowRoot) {
      const host = (target.getRootNode() as ShadowRoot).host;
      if (host instanceof HTMLElement) {
        target = host;
      } else {
        break;
      }
    }

    // Walk up if target is still wrapped in a single-child inline wrapper (e.g. faceplate-tracker)
    // until we reach the flex/action bar container that holds sibling buttons (like "Save Draft").
    while (
      target.parentElement &&
      target.parentElement.children.length === 1 &&
      target.parentElement.tagName.toLowerCase() !== 'form'
    ) {
      target = target.parentElement;
    }

    if (!target.parentElement) return null;

    return {
      parent: target.parentElement,
      before: target,
    };
  },

  applySuggestion(fields: { title?: string | null; body?: string | null }): boolean {
    let updated = false;

    if (fields.title) {
      const titleEl = findTitleElement();
      if (titleEl) {
        titleEl.focus();
        titleEl.value = fields.title;
        dispatchInputEvents(titleEl);
        updated = true;
      }
    }

    if (fields.body) {
      const bodyEl = findBodyElement();
      if (bodyEl) {
        bodyEl.focus();
        if (bodyEl instanceof HTMLTextAreaElement || bodyEl instanceof HTMLInputElement) {
          bodyEl.value = fields.body;
        } else {
          bodyEl.innerText = fields.body;
        }
        dispatchInputEvents(bodyEl);
        updated = true;
      }
    }

    return updated;
  },

  async prefetchRules(
    community: string
  ): Promise<{ rules: RuleItem[]; submitText: string } | undefined> {
    const cleanSub = community.replace(/^r\//i, '').trim();
    if (!cleanSub) return undefined;

    // 1. Try same-origin fetch from www.reddit.com (includes user's session & avoids SW 403s)
    try {
      const [rulesRes, aboutRes] = await Promise.all([
        fetch(`/r/${encodeURIComponent(cleanSub)}/about/rules.json`, {
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        }),
        fetch(`/r/${encodeURIComponent(cleanSub)}/about.json`, {
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        }),
      ]);

      if (rulesRes.ok) {
        const rulesJson = (await rulesRes.json()) as {
          rules?: Array<{
            short_name?: string;
            description?: string;
            violation_reason?: string;
            kind?: string;
          }>;
        };
        const rules: RuleItem[] = (rulesJson.rules ?? []).map((r) => ({
          shortName: r.short_name?.trim() || 'Untitled Rule',
          description: r.description?.trim() || '',
          violationReason: r.violation_reason?.trim() || undefined,
          kind: r.kind || undefined,
        }));

        let submitText = '';
        if (aboutRes.ok) {
          const aboutJson = (await aboutRes.json()) as {
            data?: { submit_text?: string; public_description?: string };
          };
          submitText =
            aboutJson.data?.submit_text?.trim() ||
            aboutJson.data?.public_description?.trim() ||
            '';
        }

        if (rules.length > 0 || submitText) {
          return { rules, submitText };
        }
      }
    } catch {
      // Fall through to sidebar DOM extraction
    }

    // 2. Fallback: extract rules & mod note already rendered in the Reddit sidebar
    const sidebarRules: RuleItem[] = [];
    const ruleElements = querySelectorAllDeep(
      document,
      'shreddit-subreddit-rule, [data-testid="subreddit-rule"], faceplate-expandable-section-helper'
    );

    for (const el of ruleElements) {
      const text = (el.textContent || '').trim();
      if (!text || text.length < 3) continue;
      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) continue;

      const shortName = lines[0].replace(/^\d+\s*/, '').slice(0, 150);
      const description = lines.slice(1).join(' ').slice(0, 1000);
      if (shortName && !sidebarRules.some((r) => r.shortName === shortName)) {
        sidebarRules.push({ shortName, description });
      }
    }

    const sidebarAside = querySelectorDeep(
      document,
      'aside, shreddit-subreddit-header, [aria-label*="Community" i]'
    );
    const submitText = sidebarAside?.textContent?.trim().slice(0, 2500) || '';

    if (sidebarRules.length > 0 || submitText) {
      return { rules: sidebarRules, submitText };
    }

    return undefined;
  },
};
