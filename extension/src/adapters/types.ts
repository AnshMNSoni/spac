import type { PostDraft, RuleItem } from '../shared/types';

export interface ActionAnchor {
  parent: HTMLElement;
  before?: HTMLElement | null;
}

export interface PlatformAdapter {
  platform: string;
  isPostComposerPage(url: URL): boolean;
  getCommunityName(): string | null;
  extractDraft(): PostDraft;
  findActionAnchor(): ActionAnchor | null;
  applySuggestion?(fields: { title?: string | null; body?: string | null }): boolean;
  prefetchRules?(community: string): Promise<{ rules: RuleItem[]; submitText: string } | undefined>;
}
