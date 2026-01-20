/**
 * Content script for X Post Optimizer
 * Injects into X.com and monitors the compose box
 * Supports both pattern-based and AI-powered analysis
 */

import { calculateScore, PostScore } from "../lib/scoring";
import { MediaType } from "../lib/patterns";
import { AIAnalysisResult, ImageAnalysisResult } from "../lib/openai";
import {
  createOverlay,
  updateOverlay,
  resetOverlay,
  setupCloseHandler,
  positionOverlay,
  setLoadingState,
  updateOverlayWithAI,
} from "../lib/ui";

// Selectors for X's compose box (may need updates as X changes their UI)
const COMPOSE_SELECTORS = {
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
  pollAttachment: '[data-testid="pollOptionInput"]',
};

interface Settings {
  enableOverlay: boolean;
  autoExpand: boolean;
  showSuggestions: boolean;
  enableAI: boolean;
  analyzeImages: boolean;
}

let overlay: HTMLElement | null = null;
let currentComposeBox: HTMLElement | null = null;
let debounceTimer: number | null = null;
let aiDebounceTimer: number | null = null;
let currentSettings: Settings = {
  enableOverlay: true,
  autoExpand: true,
  showSuggestions: true,
  enableAI: false,
  analyzeImages: false,
};
let lastAnalyzedText = "";
let isAIAnalyzing = false;

/**
 * Initialize the extension
 */
function init(): void {
  console.log("[X Post Optimizer] Initializing...");

  // Load settings
  loadSettings();

  // Watch for compose box to appear
  observeComposeBox();

  // Listen for URL changes (SPA navigation)
  observeNavigation();

  // Listen for settings changes from popup
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "SETTINGS_CHANGED") {
      Object.assign(currentSettings, message.settings);
      console.log("[X Post Optimizer] Settings updated:", currentSettings);
    }
  });
}

/**
 * Load settings from storage
 */
async function loadSettings(): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
    if (response.success) {
      currentSettings = { ...currentSettings, ...response.settings };
    }
  } catch (error) {
    console.error("[X Post Optimizer] Error loading settings:", error);
  }
}

/**
 * Observe DOM for compose box appearance
 */
function observeComposeBox(): void {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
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
  if (!currentSettings.enableOverlay) return;

  // Try multiple selectors
  const composeBox =
    (document.querySelector(COMPOSE_SELECTORS.composeBox) as HTMLElement) ||
    (document.querySelector(COMPOSE_SELECTORS.editableDiv) as HTMLElement) ||
    (document.querySelector(COMPOSE_SELECTORS.draftEditor) as HTMLElement);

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
  console.log("[X Post Optimizer] Attaching to compose box");
  currentComposeBox = composeBox;

  // Create overlay if doesn't exist
  if (!overlay) {
    overlay = createOverlay();
    document.body.appendChild(overlay);
    setupCloseHandler(overlay);

    // Setup AI analyze button click handler
    const aiBtn = overlay.querySelector(
      ".xpo-analyze-ai-btn",
    ) as HTMLButtonElement;
    if (aiBtn) {
      aiBtn.addEventListener("click", () => {
        triggerAIAnalysis();
      });
    }
  }

  // Position overlay
  positionOverlay(overlay, composeBox);

  // Reset state
  resetOverlay(overlay);
  lastAnalyzedText = "";

  // Listen for input
  composeBox.addEventListener("input", handleInput);
  composeBox.addEventListener("keyup", handleInput);

  // Also observe for text changes (X uses complex editors)
  observeTextChanges(composeBox);

  // Show overlay
  overlay.style.display = "block";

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
    currentComposeBox.removeEventListener("input", handleInput);
    currentComposeBox.removeEventListener("keyup", handleInput);
  }
  currentComposeBox = null;
  lastAnalyzedText = "";

  if (overlay) {
    overlay.style.display = "none";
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
  const textContent = composeBox.textContent || "";

  // Also try innerText which preserves line breaks better
  const innerText = composeBox.innerText || "";

  // Use the one with more content
  return innerText.length >= textContent.length ? innerText : textContent;
}

/**
 * Detect media type attached to post
 */
function detectMediaType(): MediaType | null {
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
    return "image"; // Default to image if attachment exists
  }
  return null;
}

/**
 * Capture attached image as data URL for AI analysis
 */
async function captureAttachedImage(): Promise<string | null> {
  const imageElement = document.querySelector(
    COMPOSE_SELECTORS.imageAttachment + " img",
  ) as HTMLImageElement;
  if (!imageElement) return null;

  try {
    // Create canvas to convert image to data URL
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Wait for image to load if needed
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

/**
 * Analyze text and update overlay
 */
async function analyzeAndUpdate(text: string): Promise<void> {
  if (!overlay) return;

  if (!text || text.trim().length === 0) {
    resetOverlay(overlay);
    lastAnalyzedText = "";
    return;
  }

  const mediaType = detectMediaType();

  // Always do pattern-based analysis first (fast)
  const score = calculateScore(text, mediaType);
  updateOverlay(overlay, score);

  // Reposition overlay in case compose box moved
  if (currentComposeBox) {
    positionOverlay(overlay, currentComposeBox);
  }
}

/**
 * Trigger AI analysis (called on button click)
 */
async function triggerAIAnalysis(): Promise<void> {
  if (!overlay || !currentComposeBox) return;

  const text = getComposeText(currentComposeBox);
  if (!text || text.length < 10) {
    console.log("[X Post Optimizer] Not enough text to analyze");
    return;
  }

  if (isAIAnalyzing) return;

  isAIAnalyzing = true;
  setLoadingState(overlay, true);

  const mediaType = detectMediaType();

  try {
    // Request AI analysis from background script
    const response = await chrome.runtime.sendMessage({
      type: "ANALYZE_POST",
      text,
    });

    if (response.success && response.analysis && overlay) {
      // Blend AI analysis with pattern-based score
      const patternScore = calculateScore(text, mediaType);
      updateOverlayWithAI(overlay, patternScore, response.analysis);

      // Re-position overlay as content has expanded
      if (currentComposeBox) {
        positionOverlay(overlay, currentComposeBox);
      }
    }

    // Optionally analyze image if enabled
    if (currentSettings.analyzeImages && mediaType === "image") {
      const imageDataUrl = await captureAttachedImage();
      if (imageDataUrl) {
        const imageResponse = await chrome.runtime.sendMessage({
          type: "ANALYZE_IMAGE",
          imageDataUrl,
        });

        if (imageResponse.success && imageResponse.analysis && overlay) {
          console.log(
            "[X Post Optimizer] Image analysis:",
            imageResponse.analysis,
          );
        }
      }
    }
  } catch (error) {
    console.error("[X Post Optimizer] AI analysis error:", error);
  } finally {
    isAIAnalyzing = false;
    if (overlay) setLoadingState(overlay, false);
  }
}

/**
 * Observe for SPA navigation
 */
function observeNavigation(): void {
  // Listen for history changes
  const originalPushState = history.pushState;
  history.pushState = function (...args) {
    originalPushState.apply(this, args);
    setTimeout(checkForComposeBox, 100);
  };

  const originalReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args);
    setTimeout(checkForComposeBox, 100);
  };

  window.addEventListener("popstate", () => {
    setTimeout(checkForComposeBox, 100);
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
