/**
 * UI component for the score overlay
 * Supports both pattern-based and AI-enhanced displays
 */

import { PostScore, getScoreLabel, Suggestion } from "./scoring";
import { AIAnalysisResult } from "./openai";

const OVERLAY_ID = "x-post-optimizer-overlay";
let isUserMoved = false; // Track if user has manually moved the overlay
let dragOffset = { x: 0, y: 0 };

/**
 * Create the overlay container
 */
export function createOverlay(): HTMLElement {
  // Remove existing overlay if present
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    existing.remove();
  }

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.className = "xpo-overlay";
  overlay.innerHTML = getInitialHTML();

  // Make it draggable
  setupDraggable(overlay);

  return overlay;
}

/**
 * Get initial HTML for the overlay
 */
function getInitialHTML(): string {
  return `
    <div class="xpo-header">
      <div class="xpo-logo">
        <span class="xpo-logo-icon">📊</span>
        <span class="xpo-logo-text">Post Score</span>
        <span class="xpo-ai-badge" style="display: none;">✨ AI</span>
      </div>
      <button class="xpo-close" title="Close">×</button>
    </div>
    <div class="xpo-content">
      <button class="xpo-analyze-ai-btn" title="Analyze with AI">
        ✨ Analyze with AI
      </button>

      <div class="xpo-improved-tweet" style="display: none;">
        <div class="xpo-improved-header">
          <span class="xpo-improved-label">✨ AI Improved Version</span>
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
          <span class="xpo-breakdown-label">🎯 Hook</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="hook" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="hook"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">💬 Reply Potential</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="reply" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="reply"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">🔄 Shareability</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="share" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="share"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">📸 Media Boost</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="media" style="width: 0%"></div>
          </div>
          <span class="xpo-breakdown-tooltip" data-tooltip="media"></span>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">📖 Readability</span>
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

/**
 * Update the overlay with new score (pattern-based only)
 */
export function updateOverlay(overlay: HTMLElement, score: PostScore): void {
  const scoreValue = overlay.querySelector(".xpo-score-value");
  const scoreLabel = overlay.querySelector(".xpo-score-label");
  const scoreCircle = overlay.querySelector(".xpo-score-circle");
  const suggestionsList = overlay.querySelector(".xpo-suggestions-list");
  const aiBadge = overlay.querySelector(".xpo-ai-badge") as HTMLElement;
  const scoreReasoning = overlay.querySelector(
    ".xpo-score-reasoning",
  ) as HTMLElement;

  if (!scoreValue || !scoreLabel || !scoreCircle || !suggestionsList) return;

  // Hide AI badge for pattern-based analysis
  if (aiBadge) aiBadge.style.display = "none";
  if (scoreReasoning) scoreReasoning.style.display = "none";

  // Update score
  const { label, color } = getScoreLabel(score.overall);
  scoreValue.textContent = score.overall.toString();
  scoreLabel.textContent = label;
  (scoreCircle as HTMLElement).style.borderColor = color;
  (scoreValue as HTMLElement).style.color = color;

  // Update progress bars
  updateProgressBar(overlay, "hook", score.breakdown.hookStrength);
  updateProgressBar(overlay, "reply", score.breakdown.replyPotential);
  updateProgressBar(overlay, "share", score.breakdown.shareability);
  updateProgressBar(overlay, "media", score.breakdown.mediaBoost);
  updateProgressBar(overlay, "read", score.breakdown.readability);

  // Update suggestions
  suggestionsList.innerHTML = score.suggestions
    .map((s) => renderSuggestion(s))
    .join("");
}

/**
 * Update overlay with AI analysis blended with pattern-based score
 */
export function updateOverlayWithAI(
  overlay: HTMLElement,
  patternScore: PostScore,
  aiAnalysis: AIAnalysisResult,
): void {
  const scoreValue = overlay.querySelector(".xpo-score-value");
  const scoreLabel = overlay.querySelector(".xpo-score-label");
  const scoreCircle = overlay.querySelector(".xpo-score-circle");
  const suggestionsList = overlay.querySelector(".xpo-suggestions-list");
  const aiBadge = overlay.querySelector(".xpo-ai-badge") as HTMLElement;
  const scoreReasoning = overlay.querySelector(
    ".xpo-score-reasoning",
  ) as HTMLElement;
  const improvedTweetSection = overlay.querySelector(
    ".xpo-improved-tweet",
  ) as HTMLElement;
  const improvedTweetText = overlay.querySelector(
    ".xpo-improved-text",
  ) as HTMLElement;
  const copyBtn = overlay.querySelector(".xpo-copy-btn") as HTMLButtonElement;

  if (!scoreValue || !scoreLabel || !scoreCircle || !suggestionsList) return;

  // Show AI badge
  if (aiBadge) aiBadge.style.display = "inline-flex";

  // Blend scores (70% AI, 30% pattern-based)
  const blendedScore = Math.round(
    aiAnalysis.overallScore * 0.7 + patternScore.overall * 0.3,
  );

  // Update score
  const { label, color } = getScoreLabel(blendedScore);
  scoreValue.textContent = blendedScore.toString();
  scoreLabel.textContent = label;
  (scoreCircle as HTMLElement).style.borderColor = color;
  (scoreValue as HTMLElement).style.color = color;

  // Show AI reasoning
  if (scoreReasoning && aiAnalysis.reasoning) {
    scoreReasoning.textContent = aiAnalysis.reasoning;
    scoreReasoning.style.display = "block";
  }

  // Update progress bars with blended values
  const blendedHook = blendValue(
    patternScore.breakdown.hookStrength,
    aiAnalysis.hookStrength.score,
  );
  const blendedReply = blendValue(
    patternScore.breakdown.replyPotential,
    aiAnalysis.replyPotential.score,
  );
  const blendedShare = blendValue(
    patternScore.breakdown.shareability,
    aiAnalysis.shareability.score,
  );

  updateProgressBar(
    overlay,
    "hook",
    blendedHook,
    aiAnalysis.hookStrength.reasoning,
  );
  updateProgressBar(
    overlay,
    "reply",
    blendedReply,
    aiAnalysis.replyPotential.reasoning,
  );
  updateProgressBar(
    overlay,
    "share",
    blendedShare,
    aiAnalysis.shareability.reasoning,
  );
  updateProgressBar(overlay, "media", patternScore.breakdown.mediaBoost);
  updateProgressBar(overlay, "read", patternScore.breakdown.readability);

  // Combine suggestions
  const allSuggestions: Suggestion[] = [];

  // Add AI suggestions first
  for (const suggestion of aiAnalysis.suggestions) {
    allSuggestions.push({
      type: "improvement",
      icon: "✨",
      message: suggestion,
      impact: "high",
    });
  }

  // Add AI risk factors
  for (const risk of aiAnalysis.riskFactors) {
    allSuggestions.push({
      type: "warning",
      icon: "⚠️",
      message: risk.message,
      impact: risk.severity as "high" | "medium" | "low",
    });
  }

  // Add some pattern-based suggestions if room
  const remainingSlots = 5 - allSuggestions.length;
  if (remainingSlots > 0) {
    allSuggestions.push(...patternScore.suggestions.slice(0, remainingSlots));
  }

  // Render suggestions
  // Render suggestions
  suggestionsList.innerHTML = allSuggestions
    .slice(0, 5)
    .map((s) => renderSuggestion(s))
    .join("");

  // Update improved tweet
  if (improvedTweetSection && improvedTweetText && aiAnalysis.improvedVersion) {
    improvedTweetSection.style.display = "flex";
    improvedTweetText.textContent = aiAnalysis.improvedVersion;

    // Remove old listeners to prevent duplicates
    const newCopyBtn = copyBtn.cloneNode(true) as HTMLButtonElement;
    copyBtn.parentNode?.replaceChild(newCopyBtn, copyBtn);

    newCopyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(aiAnalysis.improvedVersion).then(() => {
        const originalText = newCopyBtn.textContent;
        newCopyBtn.textContent = "Copied!";
        setTimeout(() => {
          newCopyBtn.textContent = originalText;
        }, 2000);
      });
    });
  } else if (improvedTweetSection) {
    improvedTweetSection.style.display = "none";
  }
}

/**
 * Blend two values (70% first, 30% second)
 */
function blendValue(patternValue: number, aiValue: number): number {
  return Math.round(aiValue * 0.7 + patternValue * 0.3);
}

/**
 * Update a single progress bar
 */
function updateProgressBar(
  overlay: HTMLElement,
  metric: string,
  value: number,
  tooltip?: string,
): void {
  const bar = overlay.querySelector(`[data-metric="${metric}"]`) as HTMLElement;
  if (bar) {
    bar.style.width = `${value}%`;
    bar.style.backgroundColor = getProgressColor(value);
  }

  // Update tooltip if provided
  if (tooltip) {
    const tooltipEl = overlay.querySelector(
      `[data-tooltip="${metric}"]`,
    ) as HTMLElement;
    if (tooltipEl) {
      tooltipEl.title = tooltip;
      tooltipEl.textContent = "ℹ️";
      tooltipEl.style.cursor = "help";
    }
  }
}

/**
 * Get color for progress bar based on value
 */
function getProgressColor(value: number): string {
  if (value >= 80) return "#22c55e";
  if (value >= 60) return "#84cc16";
  if (value >= 40) return "#eab308";
  return "#ef4444";
}

/**
 * Render a suggestion item
 */
function renderSuggestion(suggestion: Suggestion): string {
  const typeClass = `xpo-suggestion-${suggestion.type}`;
  const impactClass = `xpo-impact-${suggestion.impact}`;
  return `
    <li class="xpo-suggestion ${typeClass} ${impactClass}">
      <span class="xpo-suggestion-icon">${suggestion.icon}</span>
      <span class="xpo-suggestion-text">${suggestion.message}</span>
    </li>
  `;
}

/**
 * Reset overlay to initial state
 */
export function resetOverlay(overlay: HTMLElement): void {
  const scoreValue = overlay.querySelector(".xpo-score-value");
  const scoreLabel = overlay.querySelector(".xpo-score-label");
  const scoreCircle = overlay.querySelector(".xpo-score-circle");
  const suggestionsList = overlay.querySelector(".xpo-suggestions-list");
  const aiBadge = overlay.querySelector(".xpo-ai-badge") as HTMLElement;
  const scoreReasoning = overlay.querySelector(
    ".xpo-score-reasoning",
  ) as HTMLElement;

  if (scoreValue) scoreValue.textContent = "--";
  if (scoreLabel) scoreLabel.textContent = "Start typing...";
  if (scoreCircle) (scoreCircle as HTMLElement).style.borderColor = "#666";
  if (suggestionsList) suggestionsList.innerHTML = "";
  if (aiBadge) aiBadge.style.display = "none";
  if (scoreReasoning) scoreReasoning.style.display = "none";

  const improvedTweetSection = overlay.querySelector(
    ".xpo-improved-tweet",
  ) as HTMLElement;
  if (improvedTweetSection) improvedTweetSection.style.display = "none";

  // Reset progress bars
  ["hook", "reply", "share", "media", "read"].forEach((metric) => {
    const bar = overlay.querySelector(
      `[data-metric="${metric}"]`,
    ) as HTMLElement;
    if (bar) {
      bar.style.width = "0%";
    }
  });
}

/**
 * Set loading state for AI analysis
 */
export function setLoadingState(
  overlay: HTMLElement,
  isLoading: boolean,
): void {
  const loadingEl = overlay.querySelector(".xpo-loading") as HTMLElement;
  const scoreSection = overlay.querySelector(
    ".xpo-score-section",
  ) as HTMLElement;
  const breakdown = overlay.querySelector(".xpo-breakdown") as HTMLElement;

  if (loadingEl) {
    loadingEl.style.display = isLoading ? "flex" : "none";
  }

  // Optionally dim other content while loading
  if (scoreSection) {
    scoreSection.style.opacity = isLoading ? "0.5" : "1";
  }
  if (breakdown) {
    breakdown.style.opacity = isLoading ? "0.5" : "1";
  }
}

/**
 * Setup close button functionality
 */
export function setupCloseHandler(overlay: HTMLElement): void {
  const closeBtn = overlay.querySelector(".xpo-close");

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      overlay.style.display = "none";
    });
  }
}

/**
 * Position overlay relative to compose box
 */
export function positionOverlay(
  overlay: HTMLElement,
  composeBox: HTMLElement,
): void {
  // If user has moved the overlay, don't auto-position it
  if (isUserMoved) return;

  const rect = composeBox.getBoundingClientRect();
  const overlayHeight = overlay.offsetHeight || 400;
  const viewportHeight = window.innerHeight;

  // Try to position to the right of compose box
  const rightSpace = window.innerWidth - rect.right;

  // Calculate top position, ensuring overlay stays within viewport
  let top = rect.top;

  // If overlay would go below viewport, adjust top position
  if (top + overlayHeight > viewportHeight - 20) {
    top = Math.max(20, viewportHeight - overlayHeight - 20);
  }

  // Calculate available height below top position
  const availableHeight = viewportHeight - top - 20;
  overlay.style.maxHeight = `${availableHeight}px`;

  if (rightSpace >= 300) {
    overlay.style.position = "fixed";
    overlay.style.top = `${top}px`;
    overlay.style.left = `${rect.right + 16}px`;
    overlay.style.right = "auto";
  } else {
    // Position below if no room on right
    // When positioning below, we need to be careful not to overlap if possible
    // or just reset top to be below
    const topBelow = Math.min(rect.bottom + 16, viewportHeight - 300); // 300 is min height
    overlay.style.position = "fixed";
    overlay.style.top = `${topBelow}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.right = "auto";

    // Update max-height for bottom positioning
    overlay.style.maxHeight = `${viewportHeight - topBelow - 20}px`;
  }
}

/**
 * Setup draggable behavior
 */
function setupDraggable(overlay: HTMLElement): void {
  const header = overlay.querySelector(".xpo-header") as HTMLElement;
  if (!header) return;

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let initialLeft = 0;
  let initialTop = 0;

  header.addEventListener("mousedown", (e) => {
    isDragging = true;
    overlay.classList.add("xpo-dragging");

    // Calculate offset from mouse to top-left of overlay
    const rect = overlay.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    initialLeft = rect.left;
    initialTop = rect.top;

    // Prevent text selection
    e.preventDefault();
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    // Update position
    overlay.style.position = "fixed";
    overlay.style.left = `${initialLeft + dx}px`;
    overlay.style.top = `${initialTop + dy}px`;
    overlay.style.right = "auto";
    overlay.style.bottom = "auto";

    isUserMoved = true;
  });

  window.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      overlay.classList.remove("xpo-dragging");
    }
  });
}
