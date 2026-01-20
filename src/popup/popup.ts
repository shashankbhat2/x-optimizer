/**
 * Popup script for X Post Optimizer settings
 * Handles settings management and API key configuration
 */

interface Settings {
  enableOverlay: boolean;
  autoExpand: boolean;
  showSuggestions: boolean;
  enableAI: boolean;
  analyzeImages: boolean;
}

interface StorageData {
  enableOverlay?: boolean;
  autoExpand?: boolean;
  showSuggestions?: boolean;
  enableAI?: boolean;
  analyzeImages?: boolean;
  openaiApiKey?: string;
}

const DEFAULT_SETTINGS: Settings = {
  enableOverlay: true,
  autoExpand: true,
  showSuggestions: true,
  enableAI: false,
  analyzeImages: false,
};

const SETTING_KEYS = [
  "enableOverlay",
  "autoExpand",
  "showSuggestions",
  "enableAI",
  "analyzeImages",
];

// DOM Elements
let apiKeyInput: HTMLInputElement;
let saveApiKeyBtn: HTMLButtonElement;
let statusDot: HTMLElement;
let statusText: HTMLElement;
let enableAIToggle: HTMLInputElement;
let analyzeImagesToggle: HTMLInputElement;
let enableOverlayToggle: HTMLInputElement;
let autoExpandToggle: HTMLInputElement;
let showSuggestionsToggle: HTMLInputElement;

/**
 * Load settings from storage
 */
async function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.sync.get(SETTING_KEYS, (result) => {
      const stored = result as StorageData;
      resolve({
        enableOverlay: stored.enableOverlay ?? DEFAULT_SETTINGS.enableOverlay,
        autoExpand: stored.autoExpand ?? DEFAULT_SETTINGS.autoExpand,
        showSuggestions:
          stored.showSuggestions ?? DEFAULT_SETTINGS.showSuggestions,
        enableAI: stored.enableAI ?? DEFAULT_SETTINGS.enableAI,
        analyzeImages: stored.analyzeImages ?? DEFAULT_SETTINGS.analyzeImages,
      });
    });
  });
}

/**
 * Save settings to storage
 */
async function saveSettings(settings: Partial<Settings>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.sync.set(settings, () => {
      resolve();
    });
  });
}

/**
 * Check API key status
 */
async function checkApiKeyStatus(): Promise<void> {
  updateStatus("loading", "Checking...");

  try {
    const response = await chrome.runtime.sendMessage({
      type: "GET_API_KEY_STATUS",
    });

    if (response.success && response.hasApiKey) {
      updateStatus("connected", "API key configured");
      enableAIToggles(true);
    } else {
      updateStatus("disconnected", "Not connected");
      enableAIToggles(false);
    }
  } catch {
    updateStatus("disconnected", "Error checking status");
    enableAIToggles(false);
  }
}

/**
 * Update status indicator
 */
function updateStatus(
  status: "connected" | "disconnected" | "loading",
  text: string,
): void {
  statusDot.className = `status-dot ${status}`;
  statusText.textContent = text;
}

/**
 * Enable/disable AI toggles based on API key status
 */
function enableAIToggles(enabled: boolean): void {
  enableAIToggle.disabled = !enabled;
  analyzeImagesToggle.disabled = !enabled;
}

/**
 * Save API key
 */
async function handleSaveApiKey(): Promise<void> {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    updateStatus("disconnected", "Please enter an API key");
    return;
  }

  if (!apiKey.startsWith("sk-")) {
    updateStatus("disconnected", "Invalid API key format");
    return;
  }

  saveApiKeyBtn.disabled = true;
  saveApiKeyBtn.textContent = "Validating...";
  updateStatus("loading", "Validating API key...");

  try {
    // Validate the API key
    const validateResponse = await chrome.runtime.sendMessage({
      type: "VALIDATE_API_KEY",
      apiKey,
    });

    if (validateResponse.success && validateResponse.isValid) {
      // Save the API key
      await chrome.runtime.sendMessage({ type: "SAVE_API_KEY", apiKey });

      updateStatus("connected", "API key saved!");
      enableAIToggles(true);
      apiKeyInput.value = "";
      apiKeyInput.placeholder = "••••••••••••••••";

      // Auto-enable AI analysis
      enableAIToggle.checked = true;
      await saveSettings({ enableAI: true });
    } else {
      updateStatus("disconnected", "Invalid API key");
    }
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Error saving key";
    updateStatus("disconnected", errorMessage);
  } finally {
    saveApiKeyBtn.disabled = false;
    saveApiKeyBtn.textContent = "Save";
  }
}

/**
 * Initialize popup
 */
async function init(): Promise<void> {
  // Get DOM elements
  apiKeyInput = document.getElementById("apiKeyInput") as HTMLInputElement;
  saveApiKeyBtn = document.getElementById("saveApiKey") as HTMLButtonElement;
  statusDot = document.getElementById("statusDot") as HTMLElement;
  statusText = document.getElementById("statusText") as HTMLElement;
  enableAIToggle = document.getElementById("enableAI") as HTMLInputElement;
  analyzeImagesToggle = document.getElementById(
    "analyzeImages",
  ) as HTMLInputElement;
  enableOverlayToggle = document.getElementById(
    "enableOverlay",
  ) as HTMLInputElement;
  autoExpandToggle = document.getElementById("autoExpand") as HTMLInputElement;
  showSuggestionsToggle = document.getElementById(
    "showSuggestions",
  ) as HTMLInputElement;

  // Load settings
  const settings = await loadSettings();

  // Set initial toggle states
  enableOverlayToggle.checked = settings.enableOverlay;
  autoExpandToggle.checked = settings.autoExpand;
  showSuggestionsToggle.checked = settings.showSuggestions;
  enableAIToggle.checked = settings.enableAI;
  analyzeImagesToggle.checked = settings.analyzeImages;

  // Check API key status
  await checkApiKeyStatus();

  // Add event listeners
  saveApiKeyBtn.addEventListener("click", handleSaveApiKey);

  apiKeyInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      handleSaveApiKey();
    }
  });

  enableOverlayToggle.addEventListener("change", async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ enableOverlay: checked });
    notifyContentScript({
      type: "SETTINGS_CHANGED",
      settings: { enableOverlay: checked },
    });
  });

  autoExpandToggle.addEventListener("change", async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ autoExpand: checked });
    notifyContentScript({
      type: "SETTINGS_CHANGED",
      settings: { autoExpand: checked },
    });
  });

  showSuggestionsToggle.addEventListener("change", async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ showSuggestions: checked });
    notifyContentScript({
      type: "SETTINGS_CHANGED",
      settings: { showSuggestions: checked },
    });
  });

  enableAIToggle.addEventListener("change", async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ enableAI: checked });
    notifyContentScript({
      type: "SETTINGS_CHANGED",
      settings: { enableAI: checked },
    });
  });

  analyzeImagesToggle.addEventListener("change", async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ analyzeImages: checked });
    notifyContentScript({
      type: "SETTINGS_CHANGED",
      settings: { analyzeImages: checked },
    });
  });
}

/**
 * Send message to content script
 */
async function notifyContentScript(message: unknown): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, message).catch(() => {
      // Content script might not be loaded yet, that's OK
    });
  }
}

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", init);
