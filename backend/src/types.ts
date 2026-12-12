export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  DAILY_LIMIT?: string;
  SPAC_KV?: KVNamespace;
}

export interface RuleItem {
  shortName: string;
  description: string;
  violationReason?: string;
  kind?: string;
}

export interface PostDraft {
  postType: 'text' | 'link' | 'image' | 'video' | 'poll' | 'unknown';
  title: string;
  body: string;
  url?: string;
  selectedFlair?: string;
}

export interface CheckRequest {
  installId: string;
  platform: string;
  community: string;
  rules: RuleItem[];
  submitText?: string;
  draft: PostDraft;
}

export interface FlaggedRule {
  ruleTitle: string;
  severity: 'warning' | 'violation';
  reason: string;
  suggestion?: string;
}

export interface AnalysisResult {
  verdict: 'pass' | 'warning' | 'high_risk';
  summary: string;
  flaggedRules: FlaggedRule[];
  unverifiableNotes: string[];
  suggestedTitle: string | null;
  suggestedBody: string | null;
}

export interface CheckResponse extends AnalysisResult {
  checkId: string;
  remainingToday: number;
}

export interface FeedbackRequest {
  installId: string;
  checkId: string;
  helpful?: boolean;
  action?: 'copied' | 'applied';
}
