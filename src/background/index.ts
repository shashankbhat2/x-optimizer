/**
 * Background service worker for X Post Optimizer
 * Handles settings, API calls, and cross-origin requests
 */

import {
  analyzePostContent,
  analyzeImage,
  validateApiKey,
  AIAnalysisResult,
  ImageAnalysisResult,
} from "../lib/openai";

// Message types
interface SettingsMessage {
  type: "GET_SETTINGS";
}

interface AnalyzePostMessage {
  type: "ANALYZE_POST";
  text: string;
}

interface AnalyzeImageMessage {
  type: "ANALYZE_IMAGE";
  imageDataUrl: string;
}

interface ValidateApiKeyMessage {
  type: "VALIDATE_API_KEY";
  apiKey: string;
}

interface SaveApiKeyMessage {
  type: "SAVE_API_KEY";
  apiKey: string;
}

interface GetApiKeyStatusMessage {
  type: "GET_API_KEY_STATUS";
}

type Message =
  | SettingsMessage
  | AnalyzePostMessage
  | AnalyzeImageMessage
  | ValidateApiKeyMessage
  | SaveApiKeyMessage
  | GetApiKeyStatusMessage;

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

const SETTING_KEYS: (keyof StorageData)[] = [
  "enableOverlay",
  "autoExpand",
  "showSuggestions",
  "enableAI",
  "analyzeImages",
];

// Listen for installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    console.log("[X Post Optimizer] Extension installed");
    chrome.storage.sync.set(DEFAULT_SETTINGS);
  }
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener(
  (message: Message, sender, sendResponse) => {
    handleMessage(message, sender, sendResponse);
    return true; // Indicates async response
  },
);

async function handleMessage(
  message: Message,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: unknown) => void,
): Promise<void> {
  try {
    switch (message.type) {
      case "GET_SETTINGS": {
        const stored = (await chrome.storage.sync.get(
          SETTING_KEYS,
        )) as StorageData;
        const settings: Settings = {
          enableOverlay: stored.enableOverlay ?? DEFAULT_SETTINGS.enableOverlay,
          autoExpand: stored.autoExpand ?? DEFAULT_SETTINGS.autoExpand,
          showSuggestions:
            stored.showSuggestions ?? DEFAULT_SETTINGS.showSuggestions,
          enableAI: stored.enableAI ?? DEFAULT_SETTINGS.enableAI,
          analyzeImages: stored.analyzeImages ?? DEFAULT_SETTINGS.analyzeImages,
        };
        sendResponse({ success: true, settings });
        break;
      }

      case "ANALYZE_POST": {
        const { text } = message as AnalyzePostMessage;
        const result = await getApiKeyAndAnalyzePost(text);
        sendResponse(result);
        break;
      }

      case "ANALYZE_IMAGE": {
        const { imageDataUrl } = message as AnalyzeImageMessage;
        const result = await getApiKeyAndAnalyzeImage(imageDataUrl);
        sendResponse(result);
        break;
      }

      case "VALIDATE_API_KEY": {
        const { apiKey } = message as ValidateApiKeyMessage;
        const isValid = await validateApiKey(apiKey);
        sendResponse({ success: true, isValid });
        break;
      }

      case "SAVE_API_KEY": {
        const { apiKey } = message as SaveApiKeyMessage;
        await chrome.storage.sync.set({ openaiApiKey: apiKey });
        sendResponse({ success: true });
        break;
      }

      case "GET_API_KEY_STATUS": {
        const stored = (await chrome.storage.sync.get([
          "openaiApiKey",
        ])) as StorageData;
        const hasApiKey = Boolean(
          stored.openaiApiKey && stored.openaiApiKey.length > 0,
        );
        sendResponse({ success: true, hasApiKey });
        break;
      }

      default:
        sendResponse({ success: false, error: "Unknown message type" });
    }
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error("[X Post Optimizer] Message handler error:", error);
    sendResponse({ success: false, error: errorMessage });
  }
}

async function getApiKeyAndAnalyzePost(text: string): Promise<{
  success: boolean;
  analysis?: AIAnalysisResult;
  error?: string;
}> {
  const stored = (await chrome.storage.sync.get([
    "openaiApiKey",
    "enableAI",
  ])) as StorageData;

  if (!stored.enableAI) {
    return { success: false, error: "AI analysis is disabled" };
  }

  if (!stored.openaiApiKey) {
    return { success: false, error: "API key not configured" };
  }

  try {
    const analysis = await analyzePostContent(text, stored.openaiApiKey);
    return { success: true, analysis };
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}

async function getApiKeyAndAnalyzeImage(imageDataUrl: string): Promise<{
  success: boolean;
  analysis?: ImageAnalysisResult;
  error?: string;
}> {
  const stored = (await chrome.storage.sync.get([
    "openaiApiKey",
    "analyzeImages",
  ])) as StorageData;

  if (!stored.analyzeImages) {
    return { success: false, error: "Image analysis is disabled" };
  }

  if (!stored.openaiApiKey) {
    return { success: false, error: "API key not configured" };
  }

  try {
    const analysis = await analyzeImage(imageDataUrl, stored.openaiApiKey);
    return { success: true, analysis };
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}

// Track analytics
chrome.storage.local.get(["postCount", "aiAnalysisCount"]).then((result) => {
  console.log(
    `[X Post Optimizer] Posts analyzed: ${result.postCount || 0}, AI analyses: ${result.aiAnalysisCount || 0}`,
  );
});
