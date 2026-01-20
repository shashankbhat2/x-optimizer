/**
 * Background service worker for X Post Optimizer
 */

// Listen for installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[X Post Optimizer] Extension installed');

    // Set default settings
    chrome.storage.sync.set({
      enableOverlay: true,
      autoExpand: true,
      showSuggestions: true,
    });
  }
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SETTINGS') {
    chrome.storage.sync.get({
      enableOverlay: true,
      autoExpand: true,
      showSuggestions: true,
    }, (settings) => {
      sendResponse(settings);
    });
    return true; // Indicates async response
  }
});

// Optional: Track post analytics (could be expanded later)
chrome.storage.local.get({ postCount: 0 }, (result) => {
  console.log(`[X Post Optimizer] Posts analyzed: ${result.postCount}`);
});
