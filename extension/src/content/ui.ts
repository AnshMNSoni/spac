import type { ActionAnchor } from '../adapters/types';
import type { CheckResponse } from '../shared/types';

export interface RuleCheckUiHandlers {
  onCheck: () => Promise<CheckResponse>;
  onApplySuggestion: (fields: { title?: string | null; body?: string | null }) => boolean;
  onFeedback: (payload: {
    checkId: string;
    helpful?: boolean;
    action?: 'copied' | 'applied';
  }) => void;
}

const HOST_ID = 'spac-rulecheck-host';
const PANEL_HOST_ID = 'spac-rulecheck-panel-host';

const STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    display: inline-flex;
    align-items: center;

    --rc-btn-bg: #f2f4f5;
    --rc-btn-bg-hover: #e2e7e9;
    --rc-btn-text: #0f1a1c;
    --rc-btn-border: #d7dadc;

    --rc-panel-bg: #ffffff;
    --rc-panel-text: #1a1a1b;
    --rc-panel-muted: #576f76;
    --rc-panel-border: #d7dadc;
    --rc-card-bg: #f8f9fa;
    --rc-card-border: #e5e7eb;
    --rc-tip-bg: #ffffff;
    --rc-sugg-bg: #f4f6f8;
    --rc-sugg-border: #cbd5e1;
    --rc-hover-bg: #f3f4f6;
  }

  :host([data-theme="dark"]) {
    --rc-btn-bg: #2a3236;
    --rc-btn-bg-hover: #333d42;
    --rc-btn-text: #f2f4f5;
    --rc-btn-border: #3e494f;

    --rc-panel-bg: #181c1f;
    --rc-panel-text: #eef1f3;
    --rc-panel-muted: #8ba2ad;
    --rc-panel-border: #2c353a;
    --rc-card-bg: #22282c;
    --rc-card-border: #323c42;
    --rc-tip-bg: #181c1f;
    --rc-sugg-bg: #1f2529;
    --rc-sugg-border: #354047;
    --rc-hover-bg: #2a3236;
  }

  * {
    box-sizing: border-box;
  }

  .rc-wrap {
    display: inline-flex;
    align-items: center;
    position: relative;
  }

  .rc-btn {
    appearance: none;
    border: 1px solid var(--rc-btn-border);
    background: var(--rc-btn-bg);
    color: var(--rc-btn-text);
    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    height: 40px;
    padding: 0 16px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    transition: background 0.15s ease, border-color 0.15s ease;
    line-height: 1;
    white-space: nowrap;
  }

  .rc-btn:hover:not(:disabled) {
    background: var(--rc-btn-bg-hover);
    border-color: #ff4500;
  }

  .rc-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .rc-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #ff4500;
    flex-shrink: 0;
  }

  .rc-panel {
    position: fixed;
    right: 24px;
    bottom: 24px;
    width: 390px;
    max-width: calc(100vw - 32px);
    max-height: 75vh;
    overflow-y: auto;
    background: var(--rc-panel-bg);
    color: var(--rc-panel-text);
    border: 1px solid var(--rc-panel-border);
    border-radius: 12px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
    padding: 16px;
    z-index: 2147483647;
    font-size: 13px;
    line-height: 1.45;
  }

  .rc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }

  .rc-badge {
    display: inline-flex;
    align-items: center;
    font-weight: 700;
    font-size: 12px;
    padding: 3px 10px;
    border-radius: 999px;
  }

  .rc-badge.pass {
    background: #e6f4ea;
    color: #137333;
  }

  .rc-badge.warning {
    background: #fef7e0;
    color: #b06000;
  }

  .rc-badge.high_risk {
    background: #fce8e6;
    color: #c5221f;
  }

  :host([data-theme="dark"]) .rc-badge.pass {
    background: rgba(34, 197, 94, 0.16);
    color: #6ee7b7;
  }

  :host([data-theme="dark"]) .rc-badge.warning {
    background: rgba(245, 158, 11, 0.16);
    color: #fcd34d;
  }

  :host([data-theme="dark"]) .rc-badge.high_risk {
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
  }

  .rc-close {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--rc-panel-muted);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 6px;
  }

  .rc-close:hover {
    background: var(--rc-hover-bg);
    color: var(--rc-panel-text);
  }

  .rc-summary {
    margin: 0 0 12px;
    color: var(--rc-panel-text);
    font-weight: 500;
  }

  .rc-section-title {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--rc-panel-muted);
    margin: 12px 0 6px;
  }

  .rc-rule {
    border: 1px solid var(--rc-card-border);
    border-left: 3px solid #f59e0b;
    border-radius: 8px;
    padding: 8px 10px;
    margin-bottom: 8px;
    background: var(--rc-card-bg);
  }

  .rc-rule.violation {
    border-left-color: #ef4444;
  }

  .rc-rule-title {
    font-weight: 700;
    color: var(--rc-panel-text);
    margin-bottom: 2px;
  }

  .rc-rule-reason {
    color: var(--rc-panel-text);
    opacity: 0.9;
    margin: 0;
  }

  .rc-rule-tip {
    color: var(--rc-panel-text);
    margin: 6px 0 0;
    font-size: 12px;
    background: var(--rc-tip-bg);
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid var(--rc-card-border);
  }

  .rc-notes {
    margin: 0;
    padding-left: 18px;
    color: var(--rc-panel-muted);
  }

  .rc-suggestion-box {
    background: var(--rc-sugg-bg);
    border: 1px solid var(--rc-sugg-border);
    border-radius: 8px;
    padding: 10px;
    margin-top: 8px;
  }

  .rc-suggestion-text {
    margin: 4px 0 8px;
    white-space: pre-wrap;
    color: var(--rc-panel-text);
    font-size: 12px;
  }

  .rc-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .rc-small-btn {
    appearance: none;
    border: 1px solid var(--rc-btn-border);
    background: var(--rc-btn-bg);
    color: var(--rc-btn-text);
    font-size: 12px;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 6px;
    cursor: pointer;
  }

  .rc-small-btn.primary {
    border-color: #ff4500;
    background: #ff4500;
    color: #ffffff;
  }

  .rc-small-btn:hover {
    opacity: 0.9;
  }

  .rc-footer {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--rc-card-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    color: var(--rc-panel-muted);
  }

  .rc-fb-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .rc-fb-btn {
    appearance: none;
    border: 1px solid var(--rc-btn-border);
    background: var(--rc-btn-bg);
    color: var(--rc-btn-text);
    border-radius: 6px;
    padding: 2px 8px;
    cursor: pointer;
    font-size: 12px;
  }

  .rc-fb-btn.active {
    border-color: #3b82f6;
    background: rgba(59, 130, 246, 0.16);
  }

  .rc-error {
    color: #ef4444;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.35);
    border-radius: 8px;
    padding: 10px;
  }
`;

let activeHost: HTMLElement | null = null;
let activePanelHost: HTMLElement | null = null;

function detectTheme(): 'dark' | 'light' {
  const html = document.documentElement;
  if (
    html.classList.contains('theme-dark') ||
    html.getAttribute('data-theme') === 'dark'
  ) {
    return 'dark';
  }
  if (
    html.classList.contains('theme-light') ||
    html.getAttribute('data-theme') === 'light'
  ) {
    return 'light';
  }

  const bg = getComputedStyle(document.body || html).backgroundColor;
  const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    const avg = (Number(match[1]) + Number(match[2]) + Number(match[3])) / 3;
    if (avg < 128) return 'dark';
    if (avg > 128) return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function isRuleCheckMounted(): boolean {
  return Boolean(activeHost && activeHost.isConnected);
}

export function syncRuleCheckTheme(): void {
  const nextTheme = detectTheme();
  if (activeHost && activeHost.getAttribute('data-theme') !== nextTheme) {
    activeHost.setAttribute('data-theme', nextTheme);
  }
  if (activePanelHost && activePanelHost.getAttribute('data-theme') !== nextTheme) {
    activePanelHost.setAttribute('data-theme', nextTheme);
  }
}

export function removeRuleCheckUi(): void {
  activeHost?.remove();
  activeHost = null;
  activePanelHost?.remove();
  activePanelHost = null;
  document.getElementById(HOST_ID)?.remove();
  document.getElementById(PANEL_HOST_ID)?.remove();
}

export function mountRuleCheckUi(
  anchor: ActionAnchor,
  handlers: RuleCheckUiHandlers
): void {
  // If already mounted and still connected to the DOM, just sync theme and return.
  if (activeHost && activeHost.isConnected) {
    syncRuleCheckTheme();
    return;
  }

  // Clean up any stale instance before mounting.
  removeRuleCheckUi();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.setAttribute('data-theme', detectTheme());
  activeHost = host;

  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = STYLES;
  shadow.appendChild(styleEl);

  const wrap = document.createElement('div');
  wrap.className = 'rc-wrap';

  const checkBtn = document.createElement('button');
  checkBtn.type = 'button';
  checkBtn.className = 'rc-btn';

  const dot = document.createElement('span');
  dot.className = 'rc-dot';
  const label = document.createElement('span');
  label.textContent = 'Check Rules';
  checkBtn.append(dot, label);

  wrap.appendChild(checkBtn);
  shadow.appendChild(wrap);

  let panel: HTMLDivElement | null = null;

  const closePanel = () => {
    activePanelHost?.remove();
    activePanelHost = null;
    panel = null;
  };

  const ensurePanel = (): HTMLDivElement => {
    if (!panel || !activePanelHost?.isConnected) {
      activePanelHost?.remove();
      document.getElementById(PANEL_HOST_ID)?.remove();

      const panelHost = document.createElement('div');
      panelHost.id = PANEL_HOST_ID;
      panelHost.setAttribute('data-theme', detectTheme());
      panelHost.style.position = 'fixed';
      panelHost.style.zIndex = '2147483647';
      panelHost.style.right = '24px';
      panelHost.style.bottom = '24px';

      const panelShadow = panelHost.attachShadow({ mode: 'open' });
      const panelStyle = document.createElement('style');
      panelStyle.textContent = STYLES;
      panelShadow.appendChild(panelStyle);

      panel = document.createElement('div');
      panel.className = 'rc-panel';
      panelShadow.appendChild(panel);

      (document.body || document.documentElement).appendChild(panelHost);
      activePanelHost = panelHost;
    }
    return panel;
  };

  const renderError = (message: string) => {
    const p = ensurePanel();
    p.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'rc-header';
    const title = document.createElement('strong');
    title.textContent = 'RuleCheck';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rc-close';
    closeBtn.textContent = '×';
    closeBtn.onclick = closePanel;
    header.append(title, closeBtn);

    const errBox = document.createElement('div');
    errBox.className = 'rc-error';
    errBox.textContent = message;

    p.append(header, errBox);
  };

  const renderResult = (res: CheckResponse) => {
    const p = ensurePanel();
    p.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'rc-header';

    const badge = document.createElement('span');
    badge.className = `rc-badge ${res.verdict}`;
    badge.textContent =
      res.verdict === 'pass'
        ? 'Looks Good'
        : res.verdict === 'warning'
        ? 'Needs Tweaks'
        : 'High Risk of Removal';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rc-close';
    closeBtn.textContent = '×';
    closeBtn.onclick = closePanel;

    header.append(badge, closeBtn);
    p.appendChild(header);

    const summary = document.createElement('p');
    summary.className = 'rc-summary';
    summary.textContent = res.summary;
    p.appendChild(summary);

    if (res.flaggedRules.length > 0) {
      for (const rule of res.flaggedRules) {
        const item = document.createElement('div');
        item.className = `rc-rule ${rule.severity}`;

        const rTitle = document.createElement('div');
        rTitle.className = 'rc-rule-title';
        rTitle.textContent = rule.ruleTitle;

        const rReason = document.createElement('p');
        rReason.className = 'rc-rule-reason';
        rReason.textContent = rule.reason;

        item.append(rTitle, rReason);

        if (rule.suggestion) {
          const tip = document.createElement('p');
          tip.className = 'rc-rule-tip';
          tip.textContent = rule.suggestion;
          item.appendChild(tip);
        }

        p.appendChild(item);
      }
    }

    if (res.suggestedTitle || res.suggestedBody) {
      const box = document.createElement('div');
      box.className = 'rc-suggestion-box';

      if (res.suggestedTitle) {
        const lbl = document.createElement('strong');
        lbl.textContent = 'Title';
        const txt = document.createElement('div');
        txt.className = 'rc-suggestion-text';
        txt.textContent = res.suggestedTitle;
        box.append(lbl, txt);
      }

      if (res.suggestedBody) {
        const lbl = document.createElement('strong');
        lbl.textContent = 'Body';
        const txt = document.createElement('div');
        txt.className = 'rc-suggestion-text';
        txt.textContent = res.suggestedBody;
        box.append(lbl, txt);
      }

      const actions = document.createElement('div');
      actions.className = 'rc-actions';

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'rc-small-btn primary';
      applyBtn.textContent = 'Apply';
      applyBtn.onclick = () => {
        const ok = handlers.onApplySuggestion({
          title: res.suggestedTitle,
          body: res.suggestedBody,
        });
        applyBtn.textContent = ok ? 'Applied' : 'Failed';
        handlers.onFeedback({ checkId: res.checkId, action: 'applied' });
      };

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'rc-small-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.onclick = async () => {
        const text = [res.suggestedTitle, res.suggestedBody].filter(Boolean).join('\n\n');
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = 'Copied';
        handlers.onFeedback({ checkId: res.checkId, action: 'copied' });
      };

      actions.append(applyBtn, copyBtn);
      box.appendChild(actions);
      p.appendChild(box);
    }

    if (res.unverifiableNotes.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'rc-notes';
      for (const note of res.unverifiableNotes) {
        const li = document.createElement('li');
        li.textContent = note;
        ul.appendChild(li);
      }
      p.appendChild(ul);
    }

    const footer = document.createElement('div');
    footer.className = 'rc-footer';

    const quotaSpan = document.createElement('span');
    quotaSpan.textContent = `${res.remainingToday} left today`;

    const fbGroup = document.createElement('div');
    fbGroup.className = 'rc-fb-group';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'rc-fb-btn';
    upBtn.textContent = '👍';

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'rc-fb-btn';
    downBtn.textContent = '👎';

    upBtn.onclick = () => {
      upBtn.classList.add('active');
      downBtn.classList.remove('active');
      handlers.onFeedback({ checkId: res.checkId, helpful: true });
    };

    downBtn.onclick = () => {
      downBtn.classList.add('active');
      upBtn.classList.remove('active');
      handlers.onFeedback({ checkId: res.checkId, helpful: false });
    };

    fbGroup.append(upBtn, downBtn);
    footer.append(quotaSpan, fbGroup);
    p.appendChild(footer);
  };

  checkBtn.addEventListener('click', async () => {
    checkBtn.disabled = true;
    label.textContent = 'Checking...';
    try {
      const result = await handlers.onCheck();
      renderResult(result);
    } catch (err) {
      renderError(err instanceof Error ? err.message : 'Failed to check rules.');
    } finally {
      checkBtn.disabled = false;
      label.textContent = 'Check Rules';
    }
  });

  if (anchor.before && anchor.before.parentElement === anchor.parent) {
    anchor.parent.insertBefore(host, anchor.before);
  } else {
    anchor.parent.prepend(host);
  }
}
