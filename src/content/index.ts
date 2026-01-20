/**
 * Content script for X Post Optimizer
 * Injects into X.com and monitors the compose box
 */

import { calculateScore } from '../lib/scoring';
import { MediaType } from '../lib/patterns';
import { createOverlay, updateOverlay, resetOverlay, setupToggle, positionOverlay } from '../lib/ui';

// Selectors for X's compose box (may need updates as X changes their UI)
const COMPOSE_SELECTORS = {
  // Main compose area
  composeBox: '[data-testid="tweetTextarea_0"]',
  // Modal compose area
  modalComposeBox: '[data-testid="tweetTextarea_0RichTextInputContainer"]',
  // Alternative selectors
  draftEditor: '.DraftEditor-root',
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
  pollAttachment: '[data-testid="pollOptionInput"]',
};

let overlay: HTMLElement | null = null;
let currentComposeBox: HTMLElement | null = null;
let debounceTimer: number | null = null;

/**
 * Initialize the extension
 */
function init(): void {
  console.log('[X Post Optimizer] Initializing...');

  // Watch for compose box to appear
  observeComposeBox();

  // Listen for URL changes (SPA navigation)
  observeNavigation();
}

/**
 * Observe DOM for compose box appearance
 */
function observeComposeBox(): void {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        checkForComposeBox();
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Also check immediately
  checkForComposeBox();
}

/**
 * Check if compose box exists and attach overlay
 */
function checkForComposeBox(): void {
  // Try multiple selectors
  const composeBox = document.querySelector(COMPOSE_SELECTORS.composeBox) as HTMLElement
    || document.querySelector(COMPOSE_SELECTORS.editableDiv) as HTMLElement
    || document.querySelector(COMPOSE_SELECTORS.draftEditor) as HTMLElement;

  if (composeBox && composeBox !== currentComposeBox) {
    attachToComposeBox(composeBox);
  } else if (!composeBox && currentComposeBox) {
    // Compose box was removed
    detachFromComposeBox();
  }
}

/**
 * Attach the overlay to a compose box
 */
function attachToComposeBox(composeBox: HTMLElement): void {
  console.log('[X Post Optimizer] Attaching to compose box');
  currentComposeBox = composeBox;

  // Create overlay if doesn't exist
  if (!overlay) {
    overlay = createOverlay();
    document.body.appendChild(overlay);
    setupToggle(overlay);
  }

  // Position overlay
  positionOverlay(overlay, composeBox);

  // Reset state
  resetOverlay(overlay);

  // Listen for input
  composeBox.addEventListener('input', handleInput);
  composeBox.addEventListener('keyup', handleInput);

  // Also observe for text changes (X uses complex editors)
  observeTextChanges(composeBox);

  // Show overlay
  overlay.style.display = 'block';

  // Initial analysis if there's existing text
  const text = getComposeText(composeBox);
  if (text) {
    analyzeAndUpdate(text);
  }
}

/**
 * Detach from compose box
 */
function detachFromComposeBox(): void {
  if (currentComposeBox) {
    currentComposeBox.removeEventListener('input', handleInput);
    currentComposeBox.removeEventListener('keyup', handleInput);
  }
  currentComposeBox = null;

  if (overlay) {
    overlay.style.display = 'none';
  }
}

/**
 * Observe text changes in compose box
 */
function observeTextChanges(composeBox: HTMLElement): void {
  const observer = new MutationObserver(() => {
    const text = getComposeText(composeBox);
    analyzeAndUpdate(text);
  });

  observer.observe(composeBox, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

/**
 * Handle input events
 */
function handleInput(): void {
  if (!currentComposeBox) return;

  // Debounce to avoid too many updates
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  debounceTimer = window.setTimeout(() => {
    const text = getComposeText(currentComposeBox!);
    analyzeAndUpdate(text);
  }, 150);
}

/**
 * Get text from compose box
 */
function getComposeText(composeBox: HTMLElement): string {
  // X uses a complex editor, try multiple methods
  const textContent = composeBox.textContent || '';

  // Also try innerText which preserves line breaks better
  const innerText = composeBox.innerText || '';

  // Use the one with more content
  return innerText.length >= textContent.length ? innerText : textContent;
}

/**
 * Detect media type attached to post
 */
function detectMediaType(): MediaType | null {
  if (document.querySelector(COMPOSE_SELECTORS.videoAttachment)) {
    return 'video';
  }
  if (document.querySelector(COMPOSE_SELECTORS.gifAttachment)) {
    return 'gif';
  }
  if (document.querySelector(COMPOSE_SELECTORS.imageAttachment)) {
    return 'image';
  }
  if (document.querySelector(COMPOSE_SELECTORS.pollAttachment)) {
    return 'poll';
  }
  if (document.querySelector(COMPOSE_SELECTORS.mediaAttachment)) {
    return 'image'; // Default to image if attachment exists
  }
  return null;
}

/**
 * Analyze text and update overlay
 */
function analyzeAndUpdate(text: string): void {
  if (!overlay) return;

  if (!text || text.trim().length === 0) {
    resetOverlay(overlay);
    return;
  }

  const mediaType = detectMediaType();
  const score = calculateScore(text, mediaType);
  updateOverlay(overlay, score);

  // Reposition overlay in case compose box moved
  if (currentComposeBox) {
    positionOverlay(overlay, currentComposeBox);
  }
}

/**
 * Observe for SPA navigation
 */
function observeNavigation(): void {
  // Listen for history changes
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

  window.addEventListener('popstate', () => {
    setTimeout(checkForComposeBox, 100);
  });
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
