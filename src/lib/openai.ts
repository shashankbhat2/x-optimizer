/**
 * OpenAI Service Module for X Post Optimizer
 * Handles NLP-based content analysis and image understanding
 */

// Types for AI analysis
export interface AIAnalysisResult {
  hookStrength: AIMetric;
  replyPotential: AIMetric;
  shareability: AIMetric;
  riskFactors: AIRiskFactor[];
  suggestions: string[];
  overallScore: number;
  reasoning: string;
  improvedVersion: string;
}

export interface AIMetric {
  score: number;
  reasoning: string;
}

export interface AIRiskFactor {
  type: string;
  severity: "low" | "medium" | "high";
  message: string;
}

export interface ImageAnalysisResult {
  visualAppeal: number;
  contentType:
    | "meme"
    | "infographic"
    | "photo"
    | "screenshot"
    | "artwork"
    | "other";
  suggestions: string[];
  engagementPotential: number;
}

export interface OpenAIConfig {
  apiKey: string;
  model?: string;
  visionModel?: string;
}

const DEFAULT_MODEL = "gpt-5-mini";
const DEFAULT_VISION_MODEL = "gpt-5-mini";

/**
 * System prompt for post analysis
 */
const POST_ANALYSIS_PROMPT = `You are an expert social media analyst specializing in X (Twitter) engagement optimization.
You understand the X recommendation algorithm deeply, including these key signals:
- Dwell time: How long users spend reading posts
- Replies: Posts that spark conversation get boosted significantly
- Retweets/Quotes: Shareable content that provides value
- Likes: Quick positive engagement
- Profile clicks: Indicates author credibility
- Media engagement: Photo expands, video quality views

Analyze the given post and provide scores and actionable feedback. Be direct and specific.
Consider viral potential, emotional triggers, clarity, and call-to-action effectiveness.`;

/**
 * Analyze post content using OpenAI
 */
export async function analyzePostContent(
  text: string,
  apiKey: string,
  model: string = DEFAULT_MODEL,
): Promise<AIAnalysisResult> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: POST_ANALYSIS_PROMPT,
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
}`,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `OpenAI API error: ${error.error?.message || "Unknown error"}`,
    );
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;

  if (!content) {
    throw new Error("Empty response from OpenAI");
  }

  return JSON.parse(content) as AIAnalysisResult;
}

/**
 * Analyze image using OpenAI Vision
 */
export async function analyzeImage(
  imageDataUrl: string,
  apiKey: string,
  model: string = DEFAULT_VISION_MODEL,
): Promise<ImageAnalysisResult> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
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
}`,
            },
            {
              type: "image_url",
              image_url: {
                url: imageDataUrl,
                detail: "low", // Use low detail to reduce costs
              },
            },
          ],
        },
      ],
      temperature: 0.3,
      max_tokens: 500,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `OpenAI Vision API error: ${error.error?.message || "Unknown error"}`,
    );
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;

  if (!content) {
    throw new Error("Empty response from OpenAI Vision");
  }

  return JSON.parse(content) as ImageAnalysisResult;
}

/**
 * Validate API key by making a simple request
 */
export async function validateApiKey(apiKey: string): Promise<boolean> {
  try {
    const response = await fetch("https://api.openai.com/v1/models", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Create default/fallback analysis result when AI is not available
 */
export function createFallbackAnalysis(): AIAnalysisResult {
  return {
    hookStrength: { score: 0, reasoning: "AI analysis not available" },
    replyPotential: { score: 0, reasoning: "AI analysis not available" },
    shareability: { score: 0, reasoning: "AI analysis not available" },
    riskFactors: [],
    suggestions: [],
    overallScore: 0,
    reasoning: "AI analysis not available",
    improvedVersion: "",
  };
}
