/**
 * Constants derived from X's recommendation algorithm
 * Based on the 19 engagement signals and their weights
 */

// Engagement signal weights (normalized estimates based on algorithm analysis)
export const ENGAGEMENT_WEIGHTS = {
  // Positive signals
  FAVORITE: 0.15,
  REPLY: 0.18,
  RETWEET: 0.14,
  QUOTE: 0.12,
  SHARE: 0.08,
  SHARE_DM: 0.06,
  SHARE_COPY_LINK: 0.05,
  PROFILE_CLICK: 0.06,
  DWELL_TIME: 0.08,
  PHOTO_EXPAND: 0.04,
  VIDEO_QUALITY_VIEW: 0.12,
  FOLLOW_AUTHOR: 0.10,

  // Negative signals (these reduce score)
  NOT_INTERESTED: -0.15,
  BLOCK_AUTHOR: -0.25,
  MUTE_AUTHOR: -0.20,
  REPORT: -0.30,
} as const;

// Content analysis thresholds
export const THRESHOLDS = {
  // Character counts
  MIN_OPTIMAL_LENGTH: 80,
  MAX_OPTIMAL_LENGTH: 280,
  HOOK_LENGTH: 50,

  // Video duration (ms) - minimum for VQV boost
  MIN_VIDEO_DURATION_MS: 5000,

  // Scoring thresholds
  EXCELLENT_SCORE: 85,
  GOOD_SCORE: 70,
  FAIR_SCORE: 50,

  // Posting frequency (minutes between posts to avoid diversity penalty)
  MIN_POST_GAP_MINUTES: 30,
} as const;

// Boost multipliers for different content types
export const CONTENT_BOOSTS = {
  HAS_IMAGE: 1.2,
  HAS_VIDEO: 1.3,
  HAS_POLL: 1.15,
  HAS_LINK: 0.95, // Links slightly reduce engagement
  HAS_QUESTION: 1.25,
  HAS_CTA: 1.2,
  HAS_HOOK: 1.3,
  HAS_THREAD: 1.1,
} as const;

// Risk patterns that may trigger negative signals
export const RISK_PATTERNS = {
  EXCESSIVE_CAPS: /[A-Z]{10,}/,
  EXCESSIVE_HASHTAGS: /#\w+/g,
  EXCESSIVE_MENTIONS: /@\w+/g,
  SPAM_PATTERNS: /\b(FREE|CLICK HERE|BUY NOW|LIMITED TIME|ACT NOW)\b/gi,
  CONTROVERSIAL_TERMS: /\b(hate|kill|die|attack|destroy)\b/gi,
} as const;

// Hook patterns that grab attention
export const HOOK_PATTERNS = {
  NUMBERS: /^\d+|^[A-Z][a-z]+\s+\d+/,
  QUESTIONS: /^(What|Why|How|When|Where|Who|Which|Can|Do|Did|Is|Are|Will|Would|Should|Have|Has)/i,
  BOLD_STATEMENTS: /^(The|This|I|Here's|Stop|Start|Never|Always|Every|Most|Few)/i,
  LISTS: /^(\d+\.|•|-|→|➡️|✅|❌)/,
  CONTROVERSY: /^(Unpopular opinion|Hot take|Controversial|Nobody talks about)/i,
} as const;

// CTA patterns that encourage replies
export const CTA_PATTERNS = {
  QUESTIONS: /\?$/,
  EXPLICIT_CTA: /\b(reply|comment|share|retweet|RT|thoughts\??|agree\??|disagree\??|what do you think)\b/i,
  ENGAGEMENT_HOOKS: /\b(drop a|leave a|tell me|let me know|who else|anyone else)\b/i,
} as const;

// Shareability patterns
export const SHARE_PATTERNS = {
  INSIGHTS: /\b(learned|discovered|realized|found out|secret|trick|tip|hack)\b/i,
  VALUE: /\b(how to|guide|tutorial|steps|ways to|reasons why)\b/i,
  QUOTABLE: /\b(remember|never forget|truth is|reality is|fact:)\b/i,
  HUMOR: /\b(lol|lmao|funny|hilarious|joke)\b/i,
} as const;
