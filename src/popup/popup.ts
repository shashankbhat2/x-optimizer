/**
 * Popup script for X Post Optimizer settings
 */

interface Settings {
  enableOverlay: boolean;
  autoExpand: boolean;
  showSuggestions: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  enableOverlay: true,
  autoExpand: true,
  showSuggestions: true,
};

/**
 * Load settings from storage
 */
async function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (result) => {
      resolve(result as Settings);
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
 * Initialize popup
 */
async function init(): Promise<void> {
  const settings = await loadSettings();

  // Set initial toggle states
  const enableOverlay = document.getElementById('enableOverlay') as HTMLInputElement;
  const autoExpand = document.getElementById('autoExpand') as HTMLInputElement;
  const showSuggestions = document.getElementById('showSuggestions') as HTMLInputElement;

  if (enableOverlay) enableOverlay.checked = settings.enableOverlay;
  if (autoExpand) autoExpand.checked = settings.autoExpand;
  if (showSuggestions) showSuggestions.checked = settings.showSuggestions;

  // Add event listeners
  enableOverlay?.addEventListener('change', async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ enableOverlay: checked });
    notifyContentScript({ type: 'SETTINGS_CHANGED', settings: { enableOverlay: checked } });
  });

  autoExpand?.addEventListener('change', async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ autoExpand: checked });
    notifyContentScript({ type: 'SETTINGS_CHANGED', settings: { autoExpand: checked } });
  });

  showSuggestions?.addEventListener('change', async (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    await saveSettings({ showSuggestions: checked });
    notifyContentScript({ type: 'SETTINGS_CHANGED', settings: { showSuggestions: checked } });
  });
}

/**
 * Send message to content script
 */
async function notifyContentScript(message: any): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, message).catch(() => {
      // Content script might not be loaded yet, that's OK
    });
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
