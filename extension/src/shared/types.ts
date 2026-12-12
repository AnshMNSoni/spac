export interface RuleItem {
  shortName: string;
  description: string;
  violationReason?: string;
  kind?: string;
}

export interface SubredditRulesPayload {
  subreddit: string;
  rules: RuleItem[];
  submitText: string;
  fetchedAt: number;
}

export interface PostDraft {
  postType: 'text' | 'link' | 'image' | 'video' | 'poll' | 'unknown';
  title: string;
  body: string;
  url?: string;
  selectedFlair?: string;
}

export interface FlaggedRule {
  ruleTitle: string;
  severity: 'warning' | 'violation';
  reason: string;
  suggestion?: string;
}

export interface CheckResponse {
  checkId: string;
  verdict: 'pass' | 'warning' | 'high_risk';
  summary: string;
  flaggedRules: FlaggedRule[];
  unverifiableNotes: string[];
  suggestedTitle: string | null;
  suggestedBody: string | null;
  remainingToday: number;
}

export type RuntimeMessage =
  | { type: 'FETCH_RULES'; subreddit: string }
  | {
      type: 'CHECK_POST';
      payload: {
        platform: string;
        community: string;
        draft: PostDraft;
        prefetchedRules?: {
          rules: RuleItem[];
          submitText: string;
        };
      };
    }
  | {
      type: 'SEND_FEEDBACK';
      payload: {
        checkId: string;
        helpful?: boolean;
        action?: 'copied' | 'applied';
      };
    }
  | { type: 'GET_STATUS' }
  | { type: 'SET_BACKEND_URL'; backendUrl: string };
