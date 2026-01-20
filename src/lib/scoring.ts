/**
 * Scoring engine based on X's recommendation algorithm
 * Predicts engagement potential based on the 19 engagement signals
 */

import { analyzePatterns, PatternAnalysis, MediaType, RiskFactor } from './patterns';
import { THRESHOLDS, CONTENT_BOOSTS, ENGAGEMENT_WEIGHTS } from './constants';

export interface PostScore {
  overall: number;
  breakdown: ScoreBreakdown;
  suggestions: Suggestion[];
  analysis: PatternAnalysis;
}

export interface ScoreBreakdown {
  hookStrength: number;
  replyPotential: number;
  shareability: number;
  mediaBoost: number;
  readability: number;
  lengthScore: number;
  riskPenalty: number;
}

export interface Suggestion {
  type: 'improvement' | 'warning' | 'tip';
  icon: string;
  message: string;
  impact: 'high' | 'medium' | 'low';
}

/**
 * Calculate the overall score for a post
 */
export function calculateScore(text: string, mediaType: MediaType | null = null): PostScore {
  const analysis = analyzePatterns(text, mediaType);
  const breakdown = calculateBreakdown(text, analysis);
  const suggestions = generateSuggestions(text, analysis, breakdown);

  // Calculate weighted overall score
  const overall = calculateOverallScore(breakdown);

  return {
    overall: Math.round(overall),
    breakdown,
    suggestions,
    analysis,
  };
}

/**
 * Calculate individual score components
 */
function calculateBreakdown(text: string, analysis: PatternAnalysis): ScoreBreakdown {
  // Hook strength (0-100)
  let hookStrength = 0;
  if (analysis.hasHook) {
    hookStrength = 70;
    if (analysis.hookType === 'QUESTIONS') hookStrength = 90;
    else if (analysis.hookType === 'NUMBERS') hookStrength = 85;
    else if (analysis.hookType === 'CONTROVERSY') hookStrength = 95;
    else if (analysis.hookType === 'LISTS') hookStrength = 80;
  } else {
    // Check first line engagement potential
    const firstLine = text.split('\n')[0];
    if (firstLine.length > 20) hookStrength = 40;
  }

  // Reply potential (0-100)
  let replyPotential = 30; // Base
  if (analysis.hasQuestion) replyPotential += 35;
  if (analysis.hasCTA) replyPotential += 25;
  if (analysis.ctaType === 'EXPLICIT_CTA') replyPotential += 10;

  // Shareability (0-100)
  let shareability = 25; // Base
  if (analysis.hasShareableContent) {
    shareability += 40;
    if (analysis.shareType === 'VALUE') shareability += 15;
    else if (analysis.shareType === 'INSIGHTS') shareability += 20;
  }
  if (analysis.hasQuestion && analysis.hasShareableContent) shareability += 10;

  // Media boost (0-100)
  let mediaBoost = 0;
  if (analysis.mediaType === 'video') {
    mediaBoost = 90;
  } else if (analysis.mediaType === 'image') {
    mediaBoost = 70;
  } else if (analysis.mediaType === 'gif') {
    mediaBoost = 60;
  } else if (analysis.mediaType === 'poll') {
    mediaBoost = 80;
  }

  // Readability / dwell time potential (0-100)
  let readability = calculateReadability(text, analysis);

  // Length score (0-100)
  const lengthScore = calculateLengthScore(text.length);

  // Risk penalty (0-100, higher = worse)
  const riskPenalty = calculateRiskPenalty(analysis.riskFactors);

  return {
    hookStrength: Math.min(100, hookStrength),
    replyPotential: Math.min(100, replyPotential),
    shareability: Math.min(100, shareability),
    mediaBoost,
    readability: Math.min(100, readability),
    lengthScore,
    riskPenalty,
  };
}

/**
 * Calculate readability score based on text structure
 */
function calculateReadability(text: string, analysis: PatternAnalysis): number {
  let score = 50; // Base

  // Line breaks improve readability
  if (analysis.lineCount > 1 && analysis.lineCount <= 5) {
    score += 20;
  } else if (analysis.lineCount > 5) {
    score += 10; // Too many lines can be overwhelming
  }

  // Emojis can improve visual appeal (but not too many)
  if (analysis.emojiCount >= 1 && analysis.emojiCount <= 3) {
    score += 15;
  } else if (analysis.emojiCount > 5) {
    score -= 10;
  }

  // Short sentences are easier to read
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgSentenceLength = text.length / Math.max(sentences.length, 1);
  if (avgSentenceLength < 100) {
    score += 15;
  }

  return score;
}

/**
 * Calculate score based on post length
 */
function calculateLengthScore(length: number): number {
  if (length < 20) return 20; // Too short
  if (length < THRESHOLDS.MIN_OPTIMAL_LENGTH) return 50;
  if (length <= THRESHOLDS.MAX_OPTIMAL_LENGTH) return 100;
  if (length <= 400) return 80;
  return 60; // Very long posts
}

/**
 * Calculate penalty from risk factors
 */
function calculateRiskPenalty(risks: RiskFactor[]): number {
  let penalty = 0;
  for (const risk of risks) {
    switch (risk.severity) {
      case 'high':
        penalty += 30;
        break;
      case 'medium':
        penalty += 15;
        break;
      case 'low':
        penalty += 5;
        break;
    }
  }
  return Math.min(100, penalty);
}

/**
 * Calculate weighted overall score
 */
function calculateOverallScore(breakdown: ScoreBreakdown): number {
  const weights = {
    hookStrength: 0.20,
    replyPotential: 0.25,
    shareability: 0.20,
    mediaBoost: 0.15,
    readability: 0.10,
    lengthScore: 0.10,
  };

  let score = 0;
  score += breakdown.hookStrength * weights.hookStrength;
  score += breakdown.replyPotential * weights.replyPotential;
  score += breakdown.shareability * weights.shareability;
  score += breakdown.mediaBoost * weights.mediaBoost;
  score += breakdown.readability * weights.readability;
  score += breakdown.lengthScore * weights.lengthScore;

  // Apply risk penalty
  const riskMultiplier = 1 - (breakdown.riskPenalty / 200);
  score *= riskMultiplier;

  return score;
}

/**
 * Generate actionable suggestions
 */
function generateSuggestions(
  text: string,
  analysis: PatternAnalysis,
  breakdown: ScoreBreakdown
): Suggestion[] {
  const suggestions: Suggestion[] = [];

  // Hook suggestions
  if (!analysis.hasHook) {
    suggestions.push({
      type: 'improvement',
      icon: '🎯',
      message: 'Add a strong hook in the first line (number, question, or bold statement)',
      impact: 'high',
    });
  }

  // Reply potential suggestions
  if (!analysis.hasQuestion && !analysis.hasCTA) {
    suggestions.push({
      type: 'improvement',
      icon: '💬',
      message: 'Add a question or call-to-action to encourage replies',
      impact: 'high',
    });
  }

  // Media suggestions
  if (!analysis.mediaType) {
    suggestions.push({
      type: 'tip',
      icon: '📸',
      message: 'Posts with images get 20% more reach, videos get 30% more',
      impact: 'high',
    });
  }

  // Length suggestions
  if (text.length < THRESHOLDS.MIN_OPTIMAL_LENGTH) {
    suggestions.push({
      type: 'improvement',
      icon: '📝',
      message: `Add more content (${THRESHOLDS.MIN_OPTIMAL_LENGTH - text.length} more characters recommended)`,
      impact: 'medium',
    });
  }

  // Readability suggestions
  if (analysis.lineCount === 1 && text.length > 100) {
    suggestions.push({
      type: 'tip',
      icon: '↩️',
      message: 'Break up text with line breaks to improve readability and dwell time',
      impact: 'medium',
    });
  }

  // Risk warnings
  for (const risk of analysis.riskFactors) {
    suggestions.push({
      type: 'warning',
      icon: '⚠️',
      message: risk.message,
      impact: risk.severity,
    });
  }

  // Hashtag suggestions
  if (analysis.hashtagCount === 0) {
    suggestions.push({
      type: 'tip',
      icon: '#️⃣',
      message: '1-2 relevant hashtags can help discoverability',
      impact: 'low',
    });
  }

  // Shareability suggestions
  if (!analysis.hasShareableContent && breakdown.shareability < 50) {
    suggestions.push({
      type: 'tip',
      icon: '🔄',
      message: 'Add value (tip, insight, or how-to) to make it more shareable',
      impact: 'medium',
    });
  }

  // Sort by impact
  const impactOrder = { high: 0, medium: 1, low: 2 };
  suggestions.sort((a, b) => impactOrder[a.impact] - impactOrder[b.impact]);

  return suggestions.slice(0, 5); // Limit to 5 suggestions
}

/**
 * Get score label and color
 */
export function getScoreLabel(score: number): { label: string; color: string } {
  if (score >= THRESHOLDS.EXCELLENT_SCORE) {
    return { label: 'Excellent', color: '#22c55e' };
  }
  if (score >= THRESHOLDS.GOOD_SCORE) {
    return { label: 'Good', color: '#84cc16' };
  }
  if (score >= THRESHOLDS.FAIR_SCORE) {
    return { label: 'Fair', color: '#eab308' };
  }
  return { label: 'Needs Work', color: '#ef4444' };
}
