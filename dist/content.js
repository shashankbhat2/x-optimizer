"use strict";
(() => {
  // src/lib/constants.ts
  var THRESHOLDS = {
    // Character counts
    MIN_OPTIMAL_LENGTH: 80,
    MAX_OPTIMAL_LENGTH: 280,
    HOOK_LENGTH: 50,
    // Video duration (ms) - minimum for VQV boost
    MIN_VIDEO_DURATION_MS: 5e3,
    // Scoring thresholds
    EXCELLENT_SCORE: 85,
    GOOD_SCORE: 70,
    FAIR_SCORE: 50,
    // Posting frequency (minutes between posts to avoid diversity penalty)
    MIN_POST_GAP_MINUTES: 30
  };
  var RISK_PATTERNS = {
    EXCESSIVE_CAPS: /[A-Z]{10,}/,
    EXCESSIVE_HASHTAGS: /#\w+/g,
    EXCESSIVE_MENTIONS: /@\w+/g,
    SPAM_PATTERNS: /\b(FREE|CLICK HERE|BUY NOW|LIMITED TIME|ACT NOW)\b/gi,
    CONTROVERSIAL_TERMS: /\b(hate|kill|die|attack|destroy)\b/gi
  };
  var HOOK_PATTERNS = {
    NUMBERS: /^\d+|^[A-Z][a-z]+\s+\d+/,
    QUESTIONS: /^(What|Why|How|When|Where|Who|Which|Can|Do|Did|Is|Are|Will|Would|Should|Have|Has)/i,
    BOLD_STATEMENTS: /^(The|This|I|Here's|Stop|Start|Never|Always|Every|Most|Few)/i,
    LISTS: /^(\d+\.|•|-|→|➡️|✅|❌)/,
    CONTROVERSY: /^(Unpopular opinion|Hot take|Controversial|Nobody talks about)/i
  };
  var CTA_PATTERNS = {
    QUESTIONS: /\?$/,
    EXPLICIT_CTA: /\b(reply|comment|share|retweet|RT|thoughts\??|agree\??|disagree\??|what do you think)\b/i,
    ENGAGEMENT_HOOKS: /\b(drop a|leave a|tell me|let me know|who else|anyone else)\b/i
  };
  var SHARE_PATTERNS = {
    INSIGHTS: /\b(learned|discovered|realized|found out|secret|trick|tip|hack)\b/i,
    VALUE: /\b(how to|guide|tutorial|steps|ways to|reasons why)\b/i,
    QUOTABLE: /\b(remember|never forget|truth is|reality is|fact:)\b/i,
    HUMOR: /\b(lol|lmao|funny|hilarious|joke)\b/i
  };

  // src/lib/patterns.ts
  function analyzeHook(text) {
    const firstLine = text.split("\n")[0].trim();
    const hookText = firstLine.substring(0, THRESHOLDS.HOOK_LENGTH);
    for (const [type, pattern] of Object.entries(HOOK_PATTERNS)) {
      if (pattern.test(hookText)) {
        return { hasHook: true, hookType: type };
      }
    }
    const strongOpenings = ["I", "This", "The", "You", "We", "My", "Your"];
    const firstWord = hookText.split(/\s+/)[0];
    if (strongOpenings.includes(firstWord)) {
      return { hasHook: true, hookType: "STRONG_OPENING" };
    }
    return { hasHook: false, hookType: null };
  }
  function hasQuestion(text) {
    return text.includes("?");
  }
  function analyzeCTA(text) {
    for (const [type, pattern] of Object.entries(CTA_PATTERNS)) {
      if (pattern.test(text)) {
        return { hasCTA: true, ctaType: type };
      }
    }
    return { hasCTA: false, ctaType: null };
  }
  function analyzeShareability(text) {
    for (const [type, pattern] of Object.entries(SHARE_PATTERNS)) {
      if (pattern.test(text)) {
        return { hasShareableContent: true, shareType: type };
      }
    }
    return { hasShareableContent: false, shareType: null };
  }
  function analyzeRisks(text) {
    const risks = [];
    if (RISK_PATTERNS.EXCESSIVE_CAPS.test(text)) {
      risks.push({
        type: "EXCESSIVE_CAPS",
        severity: "medium",
        message: "Excessive caps may appear spammy"
      });
    }
    const hashtags = text.match(RISK_PATTERNS.EXCESSIVE_HASHTAGS) || [];
    if (hashtags.length > 3) {
      risks.push({
        type: "EXCESSIVE_HASHTAGS",
        severity: hashtags.length > 5 ? "high" : "medium",
        message: `${hashtags.length} hashtags may reduce reach`
      });
    }
    const mentions = text.match(RISK_PATTERNS.EXCESSIVE_MENTIONS) || [];
    if (mentions.length > 3) {
      risks.push({
        type: "EXCESSIVE_MENTIONS",
        severity: "medium",
        message: `${mentions.length} mentions may appear spammy`
      });
    }
    if (RISK_PATTERNS.SPAM_PATTERNS.test(text)) {
      risks.push({
        type: "SPAM_PATTERNS",
        severity: "high",
        message: "Contains spam-like phrases"
      });
    }
    if (RISK_PATTERNS.CONTROVERSIAL_TERMS.test(text)) {
      risks.push({
        type: "CONTROVERSIAL",
        severity: "low",
        message: "Contains terms that may trigger reports"
      });
    }
    return risks;
  }
  function countElements(text) {
    const hashtags = text.match(/#\w+/g) || [];
    const mentions = text.match(/@\w+/g) || [];
    const links = text.match(/https?:\/\/\S+/g) || [];
    const emojis = text.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu) || [];
    const lines = text.split("\n").filter((line) => line.trim().length > 0);
    return {
      hashtagCount: hashtags.length,
      mentionCount: mentions.length,
      linkCount: links.length,
      emojiCount: emojis.length,
      lineCount: lines.length
    };
  }
  function analyzePatterns(text, mediaType = null) {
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
      ...counts
    };
  }

  // src/lib/scoring.ts
  function calculateScore(text, mediaType = null) {
    const analysis = analyzePatterns(text, mediaType);
    const breakdown = calculateBreakdown(text, analysis);
    const suggestions = generateSuggestions(text, analysis, breakdown);
    const overall = calculateOverallScore(breakdown);
    return {
      overall: Math.round(overall),
      breakdown,
      suggestions,
      analysis
    };
  }
  function calculateBreakdown(text, analysis) {
    let hookStrength = 0;
    if (analysis.hasHook) {
      hookStrength = 70;
      if (analysis.hookType === "QUESTIONS")
        hookStrength = 90;
      else if (analysis.hookType === "NUMBERS")
        hookStrength = 85;
      else if (analysis.hookType === "CONTROVERSY")
        hookStrength = 95;
      else if (analysis.hookType === "LISTS")
        hookStrength = 80;
    } else {
      const firstLine = text.split("\n")[0];
      if (firstLine.length > 20)
        hookStrength = 40;
    }
    let replyPotential = 30;
    if (analysis.hasQuestion)
      replyPotential += 35;
    if (analysis.hasCTA)
      replyPotential += 25;
    if (analysis.ctaType === "EXPLICIT_CTA")
      replyPotential += 10;
    let shareability = 25;
    if (analysis.hasShareableContent) {
      shareability += 40;
      if (analysis.shareType === "VALUE")
        shareability += 15;
      else if (analysis.shareType === "INSIGHTS")
        shareability += 20;
    }
    if (analysis.hasQuestion && analysis.hasShareableContent)
      shareability += 10;
    let mediaBoost = 0;
    if (analysis.mediaType === "video") {
      mediaBoost = 90;
    } else if (analysis.mediaType === "image") {
      mediaBoost = 70;
    } else if (analysis.mediaType === "gif") {
      mediaBoost = 60;
    } else if (analysis.mediaType === "poll") {
      mediaBoost = 80;
    }
    let readability = calculateReadability(text, analysis);
    const lengthScore = calculateLengthScore(text.length);
    const riskPenalty = calculateRiskPenalty(analysis.riskFactors);
    return {
      hookStrength: Math.min(100, hookStrength),
      replyPotential: Math.min(100, replyPotential),
      shareability: Math.min(100, shareability),
      mediaBoost,
      readability: Math.min(100, readability),
      lengthScore,
      riskPenalty
    };
  }
  function calculateReadability(text, analysis) {
    let score = 50;
    if (analysis.lineCount > 1 && analysis.lineCount <= 5) {
      score += 20;
    } else if (analysis.lineCount > 5) {
      score += 10;
    }
    if (analysis.emojiCount >= 1 && analysis.emojiCount <= 3) {
      score += 15;
    } else if (analysis.emojiCount > 5) {
      score -= 10;
    }
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const avgSentenceLength = text.length / Math.max(sentences.length, 1);
    if (avgSentenceLength < 100) {
      score += 15;
    }
    return score;
  }
  function calculateLengthScore(length) {
    if (length < 20)
      return 20;
    if (length < THRESHOLDS.MIN_OPTIMAL_LENGTH)
      return 50;
    if (length <= THRESHOLDS.MAX_OPTIMAL_LENGTH)
      return 100;
    if (length <= 400)
      return 80;
    return 60;
  }
  function calculateRiskPenalty(risks) {
    let penalty = 0;
    for (const risk of risks) {
      switch (risk.severity) {
        case "high":
          penalty += 30;
          break;
        case "medium":
          penalty += 15;
          break;
        case "low":
          penalty += 5;
          break;
      }
    }
    return Math.min(100, penalty);
  }
  function calculateOverallScore(breakdown) {
    const weights = {
      hookStrength: 0.2,
      replyPotential: 0.25,
      shareability: 0.2,
      mediaBoost: 0.15,
      readability: 0.1,
      lengthScore: 0.1
    };
    let score = 0;
    score += breakdown.hookStrength * weights.hookStrength;
    score += breakdown.replyPotential * weights.replyPotential;
    score += breakdown.shareability * weights.shareability;
    score += breakdown.mediaBoost * weights.mediaBoost;
    score += breakdown.readability * weights.readability;
    score += breakdown.lengthScore * weights.lengthScore;
    const riskMultiplier = 1 - breakdown.riskPenalty / 200;
    score *= riskMultiplier;
    return score;
  }
  function generateSuggestions(text, analysis, breakdown) {
    const suggestions = [];
    if (!analysis.hasHook) {
      suggestions.push({
        type: "improvement",
        icon: "\u{1F3AF}",
        message: "Add a strong hook in the first line (number, question, or bold statement)",
        impact: "high"
      });
    }
    if (!analysis.hasQuestion && !analysis.hasCTA) {
      suggestions.push({
        type: "improvement",
        icon: "\u{1F4AC}",
        message: "Add a question or call-to-action to encourage replies",
        impact: "high"
      });
    }
    if (!analysis.mediaType) {
      suggestions.push({
        type: "tip",
        icon: "\u{1F4F8}",
        message: "Posts with images get 20% more reach, videos get 30% more",
        impact: "high"
      });
    }
    if (text.length < THRESHOLDS.MIN_OPTIMAL_LENGTH) {
      suggestions.push({
        type: "improvement",
        icon: "\u{1F4DD}",
        message: `Add more content (${THRESHOLDS.MIN_OPTIMAL_LENGTH - text.length} more characters recommended)`,
        impact: "medium"
      });
    }
    if (analysis.lineCount === 1 && text.length > 100) {
      suggestions.push({
        type: "tip",
        icon: "\u21A9\uFE0F",
        message: "Break up text with line breaks to improve readability and dwell time",
        impact: "medium"
      });
    }
    for (const risk of analysis.riskFactors) {
      suggestions.push({
        type: "warning",
        icon: "\u26A0\uFE0F",
        message: risk.message,
        impact: risk.severity
      });
    }
    if (!analysis.hasShareableContent && breakdown.shareability < 50) {
      suggestions.push({
        type: "tip",
        icon: "\u{1F504}",
        message: "Add value (tip, insight, or how-to) to make it more shareable",
        impact: "medium"
      });
    }
    const impactOrder = { high: 0, medium: 1, low: 2 };
    suggestions.sort((a, b) => impactOrder[a.impact] - impactOrder[b.impact]);
    return suggestions.slice(0, 5);
  }
  function getScoreLabel(score) {
    if (score >= THRESHOLDS.EXCELLENT_SCORE) {
      return { label: "Excellent", color: "#22c55e" };
    }
    if (score >= THRESHOLDS.GOOD_SCORE) {
      return { label: "Good", color: "#84cc16" };
    }
    if (score >= THRESHOLDS.FAIR_SCORE) {
      return { label: "Fair", color: "#eab308" };
    }
    return { label: "Needs Work", color: "#ef4444" };
  }

  // src/lib/ui.ts
  var OVERLAY_ID = "x-post-optimizer-overlay";
  var isUserMoved = false;
  function createOverlay() {
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) {
      existing.remove();
    }
    const overlay2 = document.createElement("div");
    overlay2.id = OVERLAY_ID;
    overlay2.className = "xpo-overlay";
    overlay2.innerHTML = getInitialHTML();
    setupDraggable(overlay2);
    return overlay2;
  }
  function getInitialHTML() {
    return `
    <div class="xpo-header">
      <div class="xpo-logo">
        <span class="xpo-logo-icon">\u{1F4CA}</span>
        <span class="xpo-logo-text">Post Score</span>
        <span class="xpo-ai-badge" style="display: none;">\u2728 AI</span>
      </div>
      <button class="xpo-close" title="Close">\xD7</button>
    </div>
    <div class="xpo-content">
      <button class="xpo-analyze-ai-btn" title="Analyze with AI">
        \u2728 Analyze with AI
      </button>

      <div class="xpo-improved-tweet" style="display: none;">
        <div class="xpo-improved-header">
          <span class="xpo-improved-label">\u2728 AI Improved Version</span>
          <button class="xpo-copy-btn" title="Copy to clipboard">Copy</button>
        </div>
        <div class="xpo-improved-text"></div>
      </div>

      <div class="xpo-loading" style="display: none;">
        <div class="xpo-spinner"></div>
        <span>Analyzing with AI...</span>
      </div>
      <div class="xpo-score-section">
        <div class="xpo-score-header">
          <div class="xpo-score-circle">
            <span class="xpo-score-value">--</span>
          </div>
          <div class="xpo-score-info">
            <span class="xpo-score-label">Start typing...</span>
          </div>
        </div>
        <div class="xpo-score-reasoning" style="display: none;"></div>
      </div>
      <div class="xpo-breakdown">
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">\u{1F3AF} Hook</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="hook" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="hook"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">\u{1F4AC} Reply Potential</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="reply" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="reply"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">\u{1F504} Shareability</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="share" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="share"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">\u{1F4F8} Media Boost</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="media" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="media"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">\u{1F4D6} Readability</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="read" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="read"></span>
        </div>
      </div>
      <div class="xpo-suggestions">
        <div class="xpo-suggestions-header">Suggestions</div>
        <ul class="xpo-suggestions-list"></ul>
      </div>
    </div>
  `;
  }
  function updateOverlay(overlay2, score) {
    const scoreValue = overlay2.querySelector(".xpo-score-value");
    const scoreLabel = overlay2.querySelector(".xpo-score-label");
    const scoreCircle = overlay2.querySelector(".xpo-score-circle");
    const suggestionsList = overlay2.querySelector(".xpo-suggestions-list");
    const aiBadge = overlay2.querySelector(".xpo-ai-badge");
    const scoreReasoning = overlay2.querySelector(
      ".xpo-score-reasoning"
    );
    if (!scoreValue || !scoreLabel || !scoreCircle || !suggestionsList)
      return;
    if (aiBadge)
      aiBadge.style.display = "none";
    if (scoreReasoning)
      scoreReasoning.style.display = "none";
    const { label, color } = getScoreLabel(score.overall);
    scoreValue.textContent = score.overall.toString();
    scoreLabel.textContent = label;
    scoreCircle.style.borderColor = color;
    scoreValue.style.color = color;
    updateProgressBar(overlay2, "hook", score.breakdown.hookStrength);
    updateProgressBar(overlay2, "reply", score.breakdown.replyPotential);
    updateProgressBar(overlay2, "share", score.breakdown.shareability);
    updateProgressBar(overlay2, "media", score.breakdown.mediaBoost);
    updateProgressBar(overlay2, "read", score.breakdown.readability);
    suggestionsList.innerHTML = score.suggestions.map((s) => renderSuggestion(s)).join("");
  }
  function updateOverlayWithAI(overlay2, patternScore, aiAnalysis) {
    const scoreValue = overlay2.querySelector(".xpo-score-value");
    const scoreLabel = overlay2.querySelector(".xpo-score-label");
    const scoreCircle = overlay2.querySelector(".xpo-score-circle");
    const suggestionsList = overlay2.querySelector(".xpo-suggestions-list");
    const aiBadge = overlay2.querySelector(".xpo-ai-badge");
    const scoreReasoning = overlay2.querySelector(
      ".xpo-score-reasoning"
    );
    const improvedTweetSection = overlay2.querySelector(
      ".xpo-improved-tweet"
    );
    const improvedTweetText = overlay2.querySelector(
      ".xpo-improved-text"
    );
    const copyBtn = overlay2.querySelector(".xpo-copy-btn");
    if (!scoreValue || !scoreLabel || !scoreCircle || !suggestionsList)
      return;
    if (aiBadge)
      aiBadge.style.display = "inline-flex";
    const blendedScore = Math.round(
      aiAnalysis.overallScore * 0.7 + patternScore.overall * 0.3
    );
    const { label, color } = getScoreLabel(blendedScore);
    scoreValue.textContent = blendedScore.toString();
    scoreLabel.textContent = label;
    scoreCircle.style.borderColor = color;
    scoreValue.style.color = color;
    if (scoreReasoning && aiAnalysis.reasoning) {
      scoreReasoning.textContent = aiAnalysis.reasoning;
      scoreReasoning.style.display = "block";
    }
    const blendedHook = blendValue(
      patternScore.breakdown.hookStrength,
      aiAnalysis.hookStrength.score
    );
    const blendedReply = blendValue(
      patternScore.breakdown.replyPotential,
      aiAnalysis.replyPotential.score
    );
    const blendedShare = blendValue(
      patternScore.breakdown.shareability,
      aiAnalysis.shareability.score
    );
    updateProgressBar(
      overlay2,
      "hook",
      blendedHook,
      aiAnalysis.hookStrength.reasoning
    );
    updateProgressBar(
      overlay2,
      "reply",
      blendedReply,
      aiAnalysis.replyPotential.reasoning
    );
    updateProgressBar(
      overlay2,
      "share",
      blendedShare,
      aiAnalysis.shareability.reasoning
    );
    updateProgressBar(overlay2, "media", patternScore.breakdown.mediaBoost);
    updateProgressBar(overlay2, "read", patternScore.breakdown.readability);
    const allSuggestions = [];
    for (const suggestion of aiAnalysis.suggestions) {
      allSuggestions.push({
        type: "improvement",
        icon: "\u2728",
        message: suggestion,
        impact: "high"
      });
    }
    for (const risk of aiAnalysis.riskFactors) {
      allSuggestions.push({
        type: "warning",
        icon: "\u26A0\uFE0F",
        message: risk.message,
        impact: risk.severity
      });
    }
    const remainingSlots = 5 - allSuggestions.length;
    if (remainingSlots > 0) {
      allSuggestions.push(...patternScore.suggestions.slice(0, remainingSlots));
    }
    suggestionsList.innerHTML = allSuggestions.slice(0, 5).map((s) => renderSuggestion(s)).join("");
    if (improvedTweetSection && improvedTweetText && aiAnalysis.improvedVersion) {
      improvedTweetSection.style.display = "flex";
      improvedTweetText.textContent = aiAnalysis.improvedVersion;
      const newCopyBtn = copyBtn.cloneNode(true);
      copyBtn.parentNode?.replaceChild(newCopyBtn, copyBtn);
      newCopyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(aiAnalysis.improvedVersion).then(() => {
          const originalText = newCopyBtn.textContent;
          newCopyBtn.textContent = "Copied!";
          setTimeout(() => {
            newCopyBtn.textContent = originalText;
          }, 2e3);
        });
      });
    } else if (improvedTweetSection) {
      improvedTweetSection.style.display = "none";
    }
  }
  function blendValue(patternValue, aiValue) {
    return Math.round(aiValue * 0.7 + patternValue * 0.3);
  }
  function updateProgressBar(overlay2, metric, value, tooltip) {
    const bar = overlay2.querySelector(`[data-metric="${metric}"]`);
    if (bar) {
      bar.style.width = `${value}%`;
      bar.style.backgroundColor = getProgressColor(value);
    }
    if (tooltip) {
      const tooltipEl = overlay2.querySelector(
        `[data-tooltip="${metric}"]`
      );
      if (tooltipEl) {
        tooltipEl.title = tooltip;
        tooltipEl.textContent = "\u2139\uFE0F";
        tooltipEl.style.cursor = "help";
      }
    }
  }
  function getProgressColor(value) {
    if (value >= 80)
      return "#22c55e";
    if (value >= 60)
      return "#84cc16";
    if (value >= 40)
      return "#eab308";
    return "#ef4444";
  }
  function renderSuggestion(suggestion) {
    const typeClass = `xpo-suggestion-${suggestion.type}`;
    const impactClass = `xpo-impact-${suggestion.impact}`;
    return `
    <li class="xpo-suggestion ${typeClass} ${impactClass}">
      <span class="xpo-suggestion-icon">${suggestion.icon}</span>
      <span class="xpo-suggestion-text">${suggestion.message}</span>
    </li>
  `;
  }
  function resetOverlay(overlay2) {
    const scoreValue = overlay2.querySelector(".xpo-score-value");
    const scoreLabel = overlay2.querySelector(".xpo-score-label");
    const scoreCircle = overlay2.querySelector(".xpo-score-circle");
    const suggestionsList = overlay2.querySelector(".xpo-suggestions-list");
    const aiBadge = overlay2.querySelector(".xpo-ai-badge");
    const scoreReasoning = overlay2.querySelector(
      ".xpo-score-reasoning"
    );
    if (scoreValue)
      scoreValue.textContent = "--";
    if (scoreLabel)
      scoreLabel.textContent = "Start typing...";
    if (scoreCircle)
      scoreCircle.style.borderColor = "#666";
    if (suggestionsList)
      suggestionsList.innerHTML = "";
    if (aiBadge)
      aiBadge.style.display = "none";
    if (scoreReasoning)
      scoreReasoning.style.display = "none";
    const improvedTweetSection = overlay2.querySelector(
      ".xpo-improved-tweet"
    );
    if (improvedTweetSection)
      improvedTweetSection.style.display = "none";
    ["hook", "reply", "share", "media", "read"].forEach((metric) => {
      const bar = overlay2.querySelector(
        `[data-metric="${metric}"]`
      );
      if (bar) {
        bar.style.width = "0%";
      }
    });
  }
  function setLoadingState(overlay2, isLoading) {
    const loadingEl = overlay2.querySelector(".xpo-loading");
    const scoreSection = overlay2.querySelector(
      ".xpo-score-section"
    );
    const breakdown = overlay2.querySelector(".xpo-breakdown");
    if (loadingEl) {
      loadingEl.style.display = isLoading ? "flex" : "none";
    }
    if (scoreSection) {
      scoreSection.style.opacity = isLoading ? "0.5" : "1";
    }
    if (breakdown) {
      breakdown.style.opacity = isLoading ? "0.5" : "1";
    }
  }
  function setupCloseHandler(overlay2) {
    const closeBtn = overlay2.querySelector(".xpo-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        overlay2.style.display = "none";
      });
    }
  }
  function positionOverlay(overlay2, composeBox) {
    if (isUserMoved)
      return;
    const rect = composeBox.getBoundingClientRect();
    const overlayHeight = overlay2.offsetHeight || 400;
    const viewportHeight = window.innerHeight;
    const rightSpace = window.innerWidth - rect.right;
    let top = rect.top;
    if (top + overlayHeight > viewportHeight - 20) {
      top = Math.max(20, viewportHeight - overlayHeight - 20);
    }
    const availableHeight = viewportHeight - top - 20;
    overlay2.style.maxHeight = `${availableHeight}px`;
    if (rightSpace >= 300) {
      overlay2.style.position = "fixed";
      overlay2.style.top = `${top}px`;
      overlay2.style.left = `${rect.right + 16}px`;
      overlay2.style.right = "auto";
    } else {
      const topBelow = Math.min(rect.bottom + 16, viewportHeight - 300);
      overlay2.style.position = "fixed";
      overlay2.style.top = `${topBelow}px`;
      overlay2.style.left = `${rect.left}px`;
      overlay2.style.right = "auto";
      overlay2.style.maxHeight = `${viewportHeight - topBelow - 20}px`;
    }
  }
  function setupDraggable(overlay2) {
    const header = overlay2.querySelector(".xpo-header");
    if (!header)
      return;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;
    header.addEventListener("mousedown", (e) => {
      isDragging = true;
      overlay2.classList.add("xpo-dragging");
      const rect = overlay2.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      initialLeft = rect.left;
      initialTop = rect.top;
      e.preventDefault();
    });
    window.addEventListener("mousemove", (e) => {
      if (!isDragging)
        return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      overlay2.style.position = "fixed";
      overlay2.style.left = `${initialLeft + dx}px`;
      overlay2.style.top = `${initialTop + dy}px`;
      overlay2.style.right = "auto";
      overlay2.style.bottom = "auto";
      isUserMoved = true;
    });
    window.addEventListener("mouseup", () => {
      if (isDragging) {
        isDragging = false;
        overlay2.classList.remove("xpo-dragging");
      }
    });
  }

  // src/content/index.ts
  var COMPOSE_SELECTORS = {
    // Main compose area
    composeBox: '[data-testid="tweetTextarea_0"]',
    // Modal compose area
    modalComposeBox: '[data-testid="tweetTextarea_0RichTextInputContainer"]',
    // Alternative selectors
    draftEditor: ".DraftEditor-root",
    // The actual editable div
    editableDiv: '[contenteditable="true"][data-testid="tweetTextarea_0"]',
    // Compose dialog
    composeDialog: '[aria-labelledby="modal-header"]',
    // Tweet button area (to detect when compose is open)
    tweetButton: '[data-testid="tweetButtonInline"]',
    // Media attachments
    mediaAttachment: '[data-testid="attachments"]',
    imageAttachment: '[data-testid="tweetPhoto"]',
    videoAttachment: '[data-testid="videoPlayer"]',
    gifAttachment: '[data-testid="gifPlayer"]',
    pollAttachment: '[data-testid="pollOptionInput"]'
  };
  var overlay = null;
  var currentComposeBox = null;
  var debounceTimer = null;
  var currentSettings = {
    enableOverlay: true,
    autoExpand: true,
    showSuggestions: true,
    enableAI: false,
    analyzeImages: false
  };
  var lastAnalyzedText = "";
  var isAIAnalyzing = false;
  function init() {
    console.log("[X Post Optimizer] Initializing...");
    loadSettings();
    observeComposeBox();
    observeNavigation();
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "SETTINGS_CHANGED") {
        Object.assign(currentSettings, message.settings);
        console.log("[X Post Optimizer] Settings updated:", currentSettings);
      }
    });
  }
  async function loadSettings() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
      if (response.success) {
        currentSettings = { ...currentSettings, ...response.settings };
      }
    } catch (error) {
      console.error("[X Post Optimizer] Error loading settings:", error);
    }
  }
  function observeComposeBox() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          checkForComposeBox();
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    checkForComposeBox();
  }
  function checkForComposeBox() {
    if (!currentSettings.enableOverlay)
      return;
    const composeBox = document.querySelector(COMPOSE_SELECTORS.composeBox) || document.querySelector(COMPOSE_SELECTORS.editableDiv) || document.querySelector(COMPOSE_SELECTORS.draftEditor);
    if (composeBox && composeBox !== currentComposeBox) {
      attachToComposeBox(composeBox);
    } else if (!composeBox && currentComposeBox) {
      detachFromComposeBox();
    }
  }
  function attachToComposeBox(composeBox) {
    console.log("[X Post Optimizer] Attaching to compose box");
    currentComposeBox = composeBox;
    if (!overlay) {
      overlay = createOverlay();
      document.body.appendChild(overlay);
      setupCloseHandler(overlay);
      const aiBtn = overlay.querySelector(
        ".xpo-analyze-ai-btn"
      );
      if (aiBtn) {
        aiBtn.addEventListener("click", () => {
          triggerAIAnalysis();
        });
      }
    }
    positionOverlay(overlay, composeBox);
    resetOverlay(overlay);
    lastAnalyzedText = "";
    composeBox.addEventListener("input", handleInput);
    composeBox.addEventListener("keyup", handleInput);
    observeTextChanges(composeBox);
    overlay.style.display = "block";
    const text = getComposeText(composeBox);
    if (text) {
      analyzeAndUpdate(text);
    }
  }
  function detachFromComposeBox() {
    if (currentComposeBox) {
      currentComposeBox.removeEventListener("input", handleInput);
      currentComposeBox.removeEventListener("keyup", handleInput);
    }
    currentComposeBox = null;
    lastAnalyzedText = "";
    if (overlay) {
      overlay.style.display = "none";
    }
  }
  function observeTextChanges(composeBox) {
    const observer = new MutationObserver(() => {
      const text = getComposeText(composeBox);
      analyzeAndUpdate(text);
    });
    observer.observe(composeBox, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
  function handleInput() {
    if (!currentComposeBox)
      return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      const text = getComposeText(currentComposeBox);
      analyzeAndUpdate(text);
    }, 150);
  }
  function getComposeText(composeBox) {
    const textContent = composeBox.textContent || "";
    const innerText = composeBox.innerText || "";
    return innerText.length >= textContent.length ? innerText : textContent;
  }
  function detectMediaType() {
    if (document.querySelector(COMPOSE_SELECTORS.videoAttachment)) {
      return "video";
    }
    if (document.querySelector(COMPOSE_SELECTORS.gifAttachment)) {
      return "gif";
    }
    if (document.querySelector(COMPOSE_SELECTORS.imageAttachment)) {
      return "image";
    }
    if (document.querySelector(COMPOSE_SELECTORS.pollAttachment)) {
      return "poll";
    }
    if (document.querySelector(COMPOSE_SELECTORS.mediaAttachment)) {
      return "image";
    }
    return null;
  }
  async function captureAttachedImage() {
    const imageElement = document.querySelector(
      COMPOSE_SELECTORS.imageAttachment + " img"
    );
    if (!imageElement)
      return null;
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx)
        return null;
      if (!imageElement.complete) {
        await new Promise((resolve) => {
          imageElement.onload = resolve;
        });
      }
      canvas.width = imageElement.naturalWidth;
      canvas.height = imageElement.naturalHeight;
      ctx.drawImage(imageElement, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.8);
    } catch (error) {
      console.error("[X Post Optimizer] Error capturing image:", error);
      return null;
    }
  }
  async function analyzeAndUpdate(text) {
    if (!overlay)
      return;
    if (!text || text.trim().length === 0) {
      resetOverlay(overlay);
      lastAnalyzedText = "";
      return;
    }
    const mediaType = detectMediaType();
    const score = calculateScore(text, mediaType);
    updateOverlay(overlay, score);
    if (currentComposeBox) {
      positionOverlay(overlay, currentComposeBox);
    }
  }
  async function triggerAIAnalysis() {
    if (!overlay || !currentComposeBox)
      return;
    const text = getComposeText(currentComposeBox);
    if (!text || text.length < 10) {
      console.log("[X Post Optimizer] Not enough text to analyze");
      return;
    }
    if (isAIAnalyzing)
      return;
    isAIAnalyzing = true;
    setLoadingState(overlay, true);
    const mediaType = detectMediaType();
    try {
      const response = await chrome.runtime.sendMessage({
        type: "ANALYZE_POST",
        text
      });
      if (response.success && response.analysis && overlay) {
        const patternScore = calculateScore(text, mediaType);
        updateOverlayWithAI(overlay, patternScore, response.analysis);
        if (currentComposeBox) {
          positionOverlay(overlay, currentComposeBox);
        }
      }
      if (currentSettings.analyzeImages && mediaType === "image") {
        const imageDataUrl = await captureAttachedImage();
        if (imageDataUrl) {
          const imageResponse = await chrome.runtime.sendMessage({
            type: "ANALYZE_IMAGE",
            imageDataUrl
          });
          if (imageResponse.success && imageResponse.analysis && overlay) {
            console.log(
              "[X Post Optimizer] Image analysis:",
              imageResponse.analysis
            );
          }
        }
      }
    } catch (error) {
      console.error("[X Post Optimizer] AI analysis error:", error);
    } finally {
      isAIAnalyzing = false;
      if (overlay)
        setLoadingState(overlay, false);
    }
  }
  function observeNavigation() {
    const originalPushState = history.pushState;
    history.pushState = function(...args) {
      originalPushState.apply(this, args);
      setTimeout(checkForComposeBox, 100);
    };
    const originalReplaceState = history.replaceState;
    history.replaceState = function(...args) {
      originalReplaceState.apply(this, args);
      setTimeout(checkForComposeBox, 100);
    };
    window.addEventListener("popstate", () => {
      setTimeout(checkForComposeBox, 100);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
