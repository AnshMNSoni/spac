import type { SubredditRulesPayload } from './types';

const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8787';
const RULES_TTL_MS = 24 * 60 * 60 * 1000;

export async function getOrCreateInstallId(): Promise<string> {
  const result = await chrome.storage.local.get(['installId']);
  if (typeof result.installId === 'string' && result.installId.length > 0) {
    return result.installId;
  }
  const installId = crypto.randomUUID();
  await chrome.storage.local.set({ installId });
  return installId;
}

export async function getBackendUrl(): Promise<string> {
  const result = await chrome.storage.local.get(['backendUrl']);
  if (typeof result.backendUrl === 'string' && result.backendUrl.trim()) {
    return result.backendUrl.trim().replace(/\/+$/, '');
  }
  return DEFAULT_BACKEND_URL;
}

export async function setBackendUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '') || DEFAULT_BACKEND_URL;
  await chrome.storage.local.set({ backendUrl: cleaned });
  return cleaned;
}

export async function getCachedRules(
  subreddit: string
): Promise<SubredditRulesPayload | null> {
  const key = `rules:${subreddit.toLowerCase()}`;
  const result = await chrome.storage.local.get([key]);
  const cached = result[key] as SubredditRulesPayload | undefined;
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > RULES_TTL_MS) {
    return null;
  }
  return cached;
}

export async function setCachedRules(payload: SubredditRulesPayload): Promise<void> {
  const key = `rules:${payload.subreddit.toLowerCase()}`;
  await chrome.storage.local.set({ [key]: payload });
}

export async function getLastRemainingToday(): Promise<number | null> {
  const result = await chrome.storage.local.get(['remainingToday', 'remainingDate']);
  const today = new Date().toISOString().slice(0, 10);
  if (result.remainingDate !== today) return null;
  return typeof result.remainingToday === 'number' ? result.remainingToday : null;
}

export async function setLastRemainingToday(remaining: number): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  await chrome.storage.local.set({
    remainingToday: remaining,
    remainingDate: today,
  });
}
