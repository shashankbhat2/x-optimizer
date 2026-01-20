// src/lib/openai.ts
var DEFAULT_MODEL = "gpt-5-mini";
var DEFAULT_VISION_MODEL = "gpt-5-mini";
var POST_ANALYSIS_PROMPT = `You are an expert social media analyst specializing in X (Twitter) engagement optimization.
You understand the X recommendation algorithm deeply, including these key signals:
- Dwell time: How long users spend reading posts
- Replies: Posts that spark conversation get boosted significantly
- Retweets/Quotes: Shareable content that provides value
- Likes: Quick positive engagement
- Profile clicks: Indicates author credibility
- Media engagement: Photo expands, video quality views

Analyze the given post and provide scores and actionable feedback. Be direct and specific.
Consider viral potential, emotional triggers, clarity, and call-to-action effectiveness.`;
async function analyzePostContent(text, apiKey, model = DEFAULT_MODEL) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: POST_ANALYSIS_PROMPT
        },
        {
          role: "user",
          content: `Analyze this X post for engagement potential:

"${text}"

Respond in JSON format:
{
  "hookStrength": { "score": 0-100, "reasoning": "why this score" },
  "replyPotential": { "score": 0-100, "reasoning": "why this score" },
  "shareability": { "score": 0-100, "reasoning": "why this score" },
  "riskFactors": [{ "type": "type", "severity": "low|medium|high", "message": "explanation" }],
  "suggestions": ["specific actionable improvement 1", "improvement 2", "improvement 3"],
  "overallScore": 0-100,
  "reasoning": "brief overall assessment",
  "improvedVersion": "complete rewrite of the post applying all improvements"
}`
        }
      ],
      response_format: { type: "json_object" }
    })
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `OpenAI API error: ${error.error?.message || "Unknown error"}`
    );
  }
  const data = await response.json();
  const content = data.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response from OpenAI");
  }
  return JSON.parse(content);
}
async function analyzeImage(imageDataUrl, apiKey, model = DEFAULT_VISION_MODEL) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this image for X (Twitter) post engagement potential.
Consider: visual appeal, clarity, attention-grabbing elements, text readability if present.

Respond in JSON format:
{
  "visualAppeal": 0-100,
  "contentType": "meme|infographic|photo|screenshot|artwork|other",
  "suggestions": ["specific improvement 1", "improvement 2"],
  "engagementPotential": 0-100
}`
            },
            {
              type: "image_url",
              image_url: {
                url: imageDataUrl,
                detail: "low"
                // Use low detail to reduce costs
              }
            }
          ]
        }
      ],
      temperature: 0.3,
      max_tokens: 500,
      response_format: { type: "json_object" }
    })
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `OpenAI Vision API error: ${error.error?.message || "Unknown error"}`
    );
  }
  const data = await response.json();
  const content = data.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response from OpenAI Vision");
  }
  return JSON.parse(content);
}
async function validateApiKey(apiKey) {
  try {
    const response = await fetch("https://api.openai.com/v1/models", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`
      }
    });
    return response.ok;
  } catch {
    return false;
  }
}

// src/background/index.ts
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
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    console.log("[X Post Optimizer] Extension installed");
    chrome.storage.sync.set(DEFAULT_SETTINGS);
  }
});
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
    handleMessage(message, sender, sendResponse);
    return true;
  }
);
async function handleMessage(message, _sender, sendResponse) {
  try {
    switch (message.type) {
      case "GET_SETTINGS": {
        const stored = await chrome.storage.sync.get(
          SETTING_KEYS
        );
        const settings = {
          enableOverlay: stored.enableOverlay ?? DEFAULT_SETTINGS.enableOverlay,
          autoExpand: stored.autoExpand ?? DEFAULT_SETTINGS.autoExpand,
          showSuggestions: stored.showSuggestions ?? DEFAULT_SETTINGS.showSuggestions,
          enableAI: stored.enableAI ?? DEFAULT_SETTINGS.enableAI,
          analyzeImages: stored.analyzeImages ?? DEFAULT_SETTINGS.analyzeImages
        };
        sendResponse({ success: true, settings });
        break;
      }
      case "ANALYZE_POST": {
        const { text } = message;
        const result = await getApiKeyAndAnalyzePost(text);
        sendResponse(result);
        break;
      }
      case "ANALYZE_IMAGE": {
        const { imageDataUrl } = message;
        const result = await getApiKeyAndAnalyzeImage(imageDataUrl);
        sendResponse(result);
        break;
      }
      case "VALIDATE_API_KEY": {
        const { apiKey } = message;
        const isValid = await validateApiKey(apiKey);
        sendResponse({ success: true, isValid });
        break;
      }
      case "SAVE_API_KEY": {
        const { apiKey } = message;
        await chrome.storage.sync.set({ openaiApiKey: apiKey });
        sendResponse({ success: true });
        break;
      }
      case "GET_API_KEY_STATUS": {
        const stored = await chrome.storage.sync.get([
          "openaiApiKey"
        ]);
        const hasApiKey = Boolean(
          stored.openaiApiKey && stored.openaiApiKey.length > 0
        );
        sendResponse({ success: true, hasApiKey });
        break;
      }
      default:
        sendResponse({ success: false, error: "Unknown message type" });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[X Post Optimizer] Message handler error:", error);
    sendResponse({ success: false, error: errorMessage });
  }
}
async function getApiKeyAndAnalyzePost(text) {
  const stored = await chrome.storage.sync.get([
    "openaiApiKey",
    "enableAI"
  ]);
  if (!stored.enableAI) {
    return { success: false, error: "AI analysis is disabled" };
  }
  if (!stored.openaiApiKey) {
    return { success: false, error: "API key not configured" };
  }
  try {
    const analysis = await analyzePostContent(text, stored.openaiApiKey);
    return { success: true, analysis };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}
async function getApiKeyAndAnalyzeImage(imageDataUrl) {
  const stored = await chrome.storage.sync.get([
    "openaiApiKey",
    "analyzeImages"
  ]);
  if (!stored.analyzeImages) {
    return { success: false, error: "Image analysis is disabled" };
  }
  if (!stored.openaiApiKey) {
    return { success: false, error: "API key not configured" };
  }
  try {
    const analysis = await analyzeImage(imageDataUrl, stored.openaiApiKey);
    return { success: true, analysis };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: errorMessage };
  }
}
chrome.storage.local.get(["postCount", "aiAnalysisCount"]).then((result) => {
  console.log(
    `[X Post Optimizer] Posts analyzed: ${result.postCount || 0}, AI analyses: ${result.aiAnalysisCount || 0}`
  );
});
