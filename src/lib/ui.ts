/**
 * UI component for the score overlay
 */

import { PostScore, getScoreLabel, Suggestion } from './scoring';

const OVERLAY_ID = 'x-post-optimizer-overlay';

/**
 * Create the overlay container
 */
export function createOverlay(): HTMLElement {
  // Remove existing overlay if present
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    existing.remove();
  }

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.className = 'xpo-overlay';
  overlay.innerHTML = getInitialHTML();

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
      </div>
      <button class="xpo-toggle" title="Toggle panel">−</button>
    </div>
    <div class="xpo-content">
      <div class="xpo-score-section">
        <div class="xpo-score-circle">
          <span class="xpo-score-value">--</span>
        </div>
        <span class="xpo-score-label">Start typing...</span>
      </div>
      <div class="xpo-breakdown">
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">🎯 Hook</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="hook" style="width: 0%"></div>
          </div>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">💬 Reply Potential</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="reply" style="width: 0%"></div>
          </div>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">🔄 Shareability</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="share" style="width: 0%"></div>
          </div>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">📸 Media Boost</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="media" style="width: 0%"></div>
          </div>
        </div>
        <div class="xpo-breakdown-item">
          <span class="xpo-breakdown-label">📖 Readability</span>
          <div class="xpo-progress-bar">
            <div class="xpo-progress-fill" data-metric="read" style="width: 0%"></div>
          </div>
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
 * Update the overlay with new score
 */
export function updateOverlay(overlay: HTMLElement, score: PostScore): void {
  const scoreValue = overlay.querySelector('.xpo-score-value');
  const scoreLabel = overlay.querySelector('.xpo-score-label');
  const scoreCircle = overlay.querySelector('.xpo-score-circle');
  const suggestionsList = overlay.querySelector('.xpo-suggestions-list');

  if (!scoreValue || !scoreLabel || !scoreCircle || !suggestionsList) return;

  // Update score
  const { label, color } = getScoreLabel(score.overall);
  scoreValue.textContent = score.overall.toString();
  scoreLabel.textContent = label;
  (scoreCircle as HTMLElement).style.borderColor = color;
  (scoreValue as HTMLElement).style.color = color;

  // Update progress bars
  updateProgressBar(overlay, 'hook', score.breakdown.hookStrength);
  updateProgressBar(overlay, 'reply', score.breakdown.replyPotential);
  updateProgressBar(overlay, 'share', score.breakdown.shareability);
  updateProgressBar(overlay, 'media', score.breakdown.mediaBoost);
  updateProgressBar(overlay, 'read', score.breakdown.readability);

  // Update suggestions
  suggestionsList.innerHTML = score.suggestions
    .map(s => renderSuggestion(s))
    .join('');
}

/**
 * Update a single progress bar
 */
function updateProgressBar(overlay: HTMLElement, metric: string, value: number): void {
  const bar = overlay.querySelector(`[data-metric="${metric}"]`) as HTMLElement;
  if (bar) {
    bar.style.width = `${value}%`;
    bar.style.backgroundColor = getProgressColor(value);
  }
}

/**
 * Get color for progress bar based on value
 */
function getProgressColor(value: number): string {
  if (value >= 80) return '#22c55e';
  if (value >= 60) return '#84cc16';
  if (value >= 40) return '#eab308';
  return '#ef4444';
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
  const scoreValue = overlay.querySelector('.xpo-score-value');
  const scoreLabel = overlay.querySelector('.xpo-score-label');
  const scoreCircle = overlay.querySelector('.xpo-score-circle');
  const suggestionsList = overlay.querySelector('.xpo-suggestions-list');

  if (scoreValue) scoreValue.textContent = '--';
  if (scoreLabel) scoreLabel.textContent = 'Start typing...';
  if (scoreCircle) (scoreCircle as HTMLElement).style.borderColor = '#666';
  if (suggestionsList) suggestionsList.innerHTML = '';

  // Reset progress bars
  ['hook', 'reply', 'share', 'media', 'read'].forEach(metric => {
    const bar = overlay.querySelector(`[data-metric="${metric}"]`) as HTMLElement;
    if (bar) {
      bar.style.width = '0%';
    }
  });
}

/**
 * Setup toggle functionality
 */
export function setupToggle(overlay: HTMLElement): void {
  const toggleBtn = overlay.querySelector('.xpo-toggle');
  const content = overlay.querySelector('.xpo-content');

  if (toggleBtn && content) {
    toggleBtn.addEventListener('click', () => {
      const isCollapsed = overlay.classList.toggle('xpo-collapsed');
      toggleBtn.textContent = isCollapsed ? '+' : '−';
    });
  }
}

/**
 * Position overlay relative to compose box
 */
export function positionOverlay(overlay: HTMLElement, composeBox: HTMLElement): void {
  const rect = composeBox.getBoundingClientRect();

  // Try to position to the right of compose box
  const rightSpace = window.innerWidth - rect.right;

  if (rightSpace >= 320) {
    overlay.style.position = 'fixed';
    overlay.style.top = `${rect.top}px`;
    overlay.style.left = `${rect.right + 16}px`;
    overlay.style.right = 'auto';
  } else {
    // Position below if no room on right
    overlay.style.position = 'fixed';
    overlay.style.top = `${rect.bottom + 16}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.right = 'auto';
  }
}
