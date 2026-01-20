"use strict";
(() => {
  // src/popup/popup.ts
  var DEFAULT_SETTINGS = {
    enableOverlay: true,
    autoExpand: true,
    showSuggestions: true,
    enableAI: false,
    analyzeImages: false
  };
  var SETTING_KEYS = [
    "enableOverlay",
    "autoExpand",
    "showSuggestions",
    "enableAI",
    "analyzeImages"
  ];
  var apiKeyInput;
  var saveApiKeyBtn;
  var statusDot;
  var statusText;
  var enableAIToggle;
  var analyzeImagesToggle;
  var enableOverlayToggle;
  var autoExpandToggle;
  var showSuggestionsToggle;
  async function loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(SETTING_KEYS, (result) => {
        const stored = result;
        resolve({
          enableOverlay: stored.enableOverlay ?? DEFAULT_SETTINGS.enableOverlay,
          autoExpand: stored.autoExpand ?? DEFAULT_SETTINGS.autoExpand,
          showSuggestions: stored.showSuggestions ?? DEFAULT_SETTINGS.showSuggestions,
          enableAI: stored.enableAI ?? DEFAULT_SETTINGS.enableAI,
          analyzeImages: stored.analyzeImages ?? DEFAULT_SETTINGS.analyzeImages
        });
      });
    });
  }
  async function saveSettings(settings) {
    return new Promise((resolve) => {
      chrome.storage.sync.set(settings, () => {
        resolve();
      });
    });
  }
  async function checkApiKeyStatus() {
    updateStatus("loading", "Checking...");
    try {
      const response = await chrome.runtime.sendMessage({
        type: "GET_API_KEY_STATUS"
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
  function updateStatus(status, text) {
    statusDot.className = `status-dot ${status}`;
    statusText.textContent = text;
  }
  function enableAIToggles(enabled) {
    enableAIToggle.disabled = !enabled;
    analyzeImagesToggle.disabled = !enabled;
  }
  async function handleSaveApiKey() {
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
      const validateResponse = await chrome.runtime.sendMessage({
        type: "VALIDATE_API_KEY",
        apiKey
      });
      if (validateResponse.success && validateResponse.isValid) {
        await chrome.runtime.sendMessage({ type: "SAVE_API_KEY", apiKey });
        updateStatus("connected", "API key saved!");
        enableAIToggles(true);
        apiKeyInput.value = "";
        apiKeyInput.placeholder = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
        enableAIToggle.checked = true;
        await saveSettings({ enableAI: true });
      } else {
        updateStatus("disconnected", "Invalid API key");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Error saving key";
      updateStatus("disconnected", errorMessage);
    } finally {
      saveApiKeyBtn.disabled = false;
      saveApiKeyBtn.textContent = "Save";
    }
  }
  async function init() {
    apiKeyInput = document.getElementById("apiKeyInput");
    saveApiKeyBtn = document.getElementById("saveApiKey");
    statusDot = document.getElementById("statusDot");
    statusText = document.getElementById("statusText");
    enableAIToggle = document.getElementById("enableAI");
    analyzeImagesToggle = document.getElementById(
      "analyzeImages"
    );
    enableOverlayToggle = document.getElementById(
      "enableOverlay"
    );
    autoExpandToggle = document.getElementById("autoExpand");
    showSuggestionsToggle = document.getElementById(
      "showSuggestions"
    );
    const settings = await loadSettings();
    enableOverlayToggle.checked = settings.enableOverlay;
    autoExpandToggle.checked = settings.autoExpand;
    showSuggestionsToggle.checked = settings.showSuggestions;
    enableAIToggle.checked = settings.enableAI;
    analyzeImagesToggle.checked = settings.analyzeImages;
    await checkApiKeyStatus();
    saveApiKeyBtn.addEventListener("click", handleSaveApiKey);
    apiKeyInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        handleSaveApiKey();
      }
    });
    enableOverlayToggle.addEventListener("change", async (e) => {
      const checked = e.target.checked;
      await saveSettings({ enableOverlay: checked });
      notifyContentScript({
        type: "SETTINGS_CHANGED",
        settings: { enableOverlay: checked }
      });
    });
    autoExpandToggle.addEventListener("change", async (e) => {
      const checked = e.target.checked;
      await saveSettings({ autoExpand: checked });
      notifyContentScript({
        type: "SETTINGS_CHANGED",
        settings: { autoExpand: checked }
      });
    });
    showSuggestionsToggle.addEventListener("change", async (e) => {
      const checked = e.target.checked;
      await saveSettings({ showSuggestions: checked });
      notifyContentScript({
        type: "SETTINGS_CHANGED",
        settings: { showSuggestions: checked }
      });
    });
    enableAIToggle.addEventListener("change", async (e) => {
      const checked = e.target.checked;
      await saveSettings({ enableAI: checked });
      notifyContentScript({
        type: "SETTINGS_CHANGED",
        settings: { enableAI: checked }
      });
    });
    analyzeImagesToggle.addEventListener("change", async (e) => {
      const checked = e.target.checked;
      await saveSettings({ analyzeImages: checked });
      notifyContentScript({
        type: "SETTINGS_CHANGED",
        settings: { analyzeImages: checked }
      });
    });
  }
  async function notifyContentScript(message) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, message).catch(() => {
      });
    }
  }
  document.addEventListener("DOMContentLoaded", init);
})();
