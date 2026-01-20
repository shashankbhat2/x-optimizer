/**
 * Pattern detection utilities for analyzing post content
 */

import {
  HOOK_PATTERNS,
  CTA_PATTERNS,
  SHARE_PATTERNS,
  RISK_PATTERNS,
  THRESHOLDS,
} from './constants';

export interface PatternAnalysis {
  hasHook: boolean;
  hookType: string | null;
  hasQuestion: boolean;
  hasCTA: boolean;
  ctaType: string | null;
  hasShareableContent: boolean;
  shareType: string | null;
  riskFactors: RiskFactor[];
  mediaType: MediaType | null;
  hashtagCount: number;
  mentionCount: number;
  linkCount: number;
  emojiCount: number;
  lineCount: number;
}

export interface RiskFactor {
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
}

export type MediaType = 'image' | 'video' | 'gif' | 'poll';

/**
 * Analyze the first line for hook strength
 */
export function analyzeHook(text: string): { hasHook: boolean; hookType: string | null } {
  const firstLine = text.split('\n')[0].trim();
  const hookText = firstLine.substring(0, THRESHOLDS.HOOK_LENGTH);

  for (const [type, pattern] of Object.entries(HOOK_PATTERNS)) {
    if (pattern.test(hookText)) {
      return { hasHook: true, hookType: type };
    }
  }

  // Check for strong opening words even without specific patterns
  const strongOpenings = ['I', 'This', 'The', 'You', 'We', 'My', 'Your'];
  const firstWord = hookText.split(/\s+/)[0];
  if (strongOpenings.includes(firstWord)) {
    return { hasHook: true, hookType: 'STRONG_OPENING' };
  }

  return { hasHook: false, hookType: null };
}

/**
 * Check if the post contains a question
 */
export function hasQuestion(text: string): boolean {
  return text.includes('?');
}

/**
 * Analyze for call-to-action patterns
 */
export function analyzeCTA(text: string): { hasCTA: boolean; ctaType: string | null } {
  for (const [type, pattern] of Object.entries(CTA_PATTERNS)) {
    if (pattern.test(text)) {
      return { hasCTA: true, ctaType: type };
    }
  }
  return { hasCTA: false, ctaType: null };
}

/**
 * Analyze for shareable content patterns
 */
export function analyzeShareability(text: string): { hasShareableContent: boolean; shareType: string | null } {
  for (const [type, pattern] of Object.entries(SHARE_PATTERNS)) {
    if (pattern.test(text)) {
      return { hasShareableContent: true, shareType: type };
    }
  }
  return { hasShareableContent: false, shareType: null };
}

/**
 * Detect risk factors that might trigger negative engagement
 */
export function analyzeRisks(text: string): RiskFactor[] {
  const risks: RiskFactor[] = [];

  // Check for excessive caps
  if (RISK_PATTERNS.EXCESSIVE_CAPS.test(text)) {
    risks.push({
      type: 'EXCESSIVE_CAPS',
      severity: 'medium',
      message: 'Excessive caps may appear spammy',
    });
  }

  // Check hashtag count
  const hashtags = text.match(RISK_PATTERNS.EXCESSIVE_HASHTAGS) || [];
  if (hashtags.length > 3) {
    risks.push({
      type: 'EXCESSIVE_HASHTAGS',
      severity: hashtags.length > 5 ? 'high' : 'medium',
      message: `${hashtags.length} hashtags may reduce reach`,
    });
  }

  // Check mention count
  const mentions = text.match(RISK_PATTERNS.EXCESSIVE_MENTIONS) || [];
  if (mentions.length > 3) {
    risks.push({
      type: 'EXCESSIVE_MENTIONS',
      severity: 'medium',
      message: `${mentions.length} mentions may appear spammy`,
    });
  }

  // Check for spam patterns
  if (RISK_PATTERNS.SPAM_PATTERNS.test(text)) {
    risks.push({
      type: 'SPAM_PATTERNS',
      severity: 'high',
      message: 'Contains spam-like phrases',
    });
  }

  // Check for potentially controversial terms
  if (RISK_PATTERNS.CONTROVERSIAL_TERMS.test(text)) {
    risks.push({
      type: 'CONTROVERSIAL',
      severity: 'low',
      message: 'Contains terms that may trigger reports',
    });
  }

  return risks;
}

/**
 * Count various elements in the text
 */
export function countElements(text: string): {
  hashtagCount: number;
  mentionCount: number;
  linkCount: number;
  emojiCount: number;
  lineCount: number;
} {
  const hashtags = text.match(/#\w+/g) || [];
  const mentions = text.match(/@\w+/g) || [];
  const links = text.match(/https?:\/\/\S+/g) || [];
  // Basic emoji detection
  const emojis = text.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu) || [];
  const lines = text.split('\n').filter(line => line.trim().length > 0);

  return {
    hashtagCount: hashtags.length,
    mentionCount: mentions.length,
    linkCount: links.length,
    emojiCount: emojis.length,
    lineCount: lines.length,
  };
}

/**
 * Full pattern analysis of post content
 */
export function analyzePatterns(text: string, mediaType: MediaType | null = null): PatternAnalysis {
  const hookAnalysis = analyzeHook(text);
  const ctaAnalysis = analyzeCTA(text);
  const shareAnalysis = analyzeShareability(text);
  const riskFactors = analyzeRisks(text);
  const counts = countElements(text);

  return {
    ...hookAnalysis,
    hasQuestion: hasQuestion(text),
    ...ctaAnalysis,
    ...shareAnalysis,
    riskFactors,
    mediaType,
    ...counts,
  };
}
