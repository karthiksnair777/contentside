import { GoogleGenAI, Type, createPartFromBase64, createPartFromUri, type Schema } from "@google/genai";
import type { ContentAnalysisReport, TranscriptData } from "./types";

export const ANALYSIS_MODULES = [
  "Hook strength and scroll-stopping potential",
  "Storytelling and script quality",
  "Visual composition and creative quality",
  "Editing style, pacing and transitions",
  "Typography and subtitle readability",
  "Audio and voice delivery",
  "Potential audience retention issues",
  "CTA effectiveness",
  "Emotional appeal",
  "Audience relevance",
  "Shareability and save potential",
  "Instagram SEO",
  "Brand consistency",
  "Conversion potential",
];

const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash": { input: 0.15, output: 0.6 },
  "gemini-3.5-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-2.5-flash": { input: 0.15, output: 0.6 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "gemini-3.1-pro-preview": { input: 1.25, output: 10.0 },
};

const SYSTEM_PROMPT = `You are Contentside, an elite social media strategist, video editor, creative director, and conversion specialist. Analyze the provided Instagram content using all observed inputs (video visuals, audio track, spoken dialogue, images, text, and marketing context).

STRICT RULES:
1. Evaluate ALL 14 analysis modules in exact order, scoring each from 0 to 100.
2. Clearly separate 'observed_evidence' (exact dialogue, timestamps, visual elements seen, audio delivery, literal text) from 'ai_inferences' (retention, psychology, conversion predictions).
3. Every recommendation and timestamped issue MUST explain: what is wrong, why it matters, and how to fix it.
4. Reference actual dialogue, timestamps, scenes, and copy. NEVER give generic advice.
5. NEVER fabricate performance metrics (views, likes, CTR) or guarantee virality.
6. Support Malayalam, Kannada, Hindi, English, and mixed-language (code-switched) dialogue natively.
7. Provide exactly 14 module_scores, 5 alternative_hooks, and 5 alternative_ctas.`;

const REPORT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overall_score: { type: Type.INTEGER },
    executive_summary: { type: Type.STRING },
    module_scores: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          module_name: { type: Type.STRING },
          score: { type: Type.INTEGER },
          observed_evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
          ai_inferences: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
        },
        required: ["module_name", "score", "observed_evidence", "ai_inferences", "summary"],
      },
    },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    critical_weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    timestamp_issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timestamp_seconds: { type: Type.NUMBER },
          timestamp_label: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ["critical", "high", "medium", "low"] },
          category: { type: Type.STRING },
          what_is_wrong: { type: Type.STRING },
          why_it_matters: { type: Type.STRING },
          how_to_fix: { type: Type.STRING },
          evidence_reference: { type: Type.STRING },
        },
        required: [
          "timestamp_seconds",
          "timestamp_label",
          "severity",
          "category",
          "what_is_wrong",
          "why_it_matters",
          "how_to_fix",
          "evidence_reference",
        ],
      },
    },
    prioritized_recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          priority: { type: Type.INTEGER },
          title: { type: Type.STRING },
          what_is_wrong: { type: Type.STRING },
          why_it_matters: { type: Type.STRING },
          how_to_fix: { type: Type.STRING },
          expected_impact: { type: Type.STRING },
        },
        required: ["priority", "title", "what_is_wrong", "why_it_matters", "how_to_fix", "expected_impact"],
      },
    },
    alternative_hooks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          hook_type: { type: Type.STRING },
          script_line: { type: Type.STRING },
          visual_direction: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ["hook_type", "script_line", "visual_direction", "rationale"],
      },
    },
    alternative_ctas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          cta_type: { type: Type.STRING },
          cta_copy: { type: Type.STRING },
          placement_tip: { type: Type.STRING },
        },
        required: ["cta_type", "cta_copy", "placement_tip"],
      },
    },
    rewritten_script: { type: Type.STRING },
    optimized_caption: { type: Type.STRING },
    editing_instructions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timestamp_range: { type: Type.STRING },
          instruction: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ["timestamp_range", "instruction", "reason"],
      },
    },
    cover_design_suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          concept_title: { type: Type.STRING },
          visual_layout: { type: Type.STRING },
          text_overlay: { type: Type.STRING },
          color_and_typography: { type: Type.STRING },
        },
        required: ["concept_title", "visual_layout", "text_overlay", "color_and_typography"],
      },
    },
  },
  required: [
    "overall_score",
    "executive_summary",
    "module_scores",
    "strengths",
    "critical_weaknesses",
    "timestamp_issues",
    "prioritized_recommendations",
    "alternative_hooks",
    "alternative_ctas",
    "rewritten_script",
    "optimized_caption",
    "editing_instructions",
    "cover_design_suggestions",
  ],
};

const REEL_BUNDLE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    duration_seconds: { type: Type.NUMBER },
    transcript: {
      type: Type.OBJECT,
      properties: {
        text: { type: Type.STRING },
        language: { type: Type.STRING },
        segments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              start: { type: Type.NUMBER },
              end: { type: Type.NUMBER },
              text: { type: Type.STRING },
            },
            required: ["start", "end", "text"],
          },
        },
      },
      required: ["text", "language", "segments"],
    },
    report: REPORT_SCHEMA,
  },
  required: ["duration_seconds", "transcript", "report"],
};

export interface MarketingContext {
  brand_name: string;
  industry: string;
  target_audience: string;
  content_objective: string;
  language: string;
}

export function getGeminiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_ANALYSIS_MODEL || "gemini-3.5-flash").trim() || "gemini-3.5-flash";
  return {
    apiKey,
    model,
    configured: Boolean(apiKey && apiKey !== "your_gemini_api_key_here"),
  };
}

function getClient() {
  const { apiKey } = getGeminiConfig();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in server environment variables.");
  }
  return new GoogleGenAI({ apiKey });
}

function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING_PER_1M[model] || { input: 0.15, output: 0.6 };
  const cost = (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

async function withRetries<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = String(err).toLowerCase();
      if (msg.includes("401") || msg.includes("403") || msg.includes("404") || msg.includes("api key")) {
        throw err;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function analyzeReelWithGemini(
  videoBytes: Buffer,
  mimeType: string,
  context: MarketingContext
): Promise<{
  duration_seconds: number;
  transcript: TranscriptData;
  report: ContentAnalysisReport;
  model_used: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
}> {
  const ai = getClient();
  const { model } = getGeminiConfig();

  const blob = new Blob([new Uint8Array(videoBytes)], { type: mimeType || "video/mp4" });
  const uploaded = await withRetries(() =>
    ai.files.upload({
      file: blob,
      config: { mimeType: mimeType || "video/mp4" },
    })
  );

  try {
    let fileInfo = uploaded;
    let polls = 0;
    while (fileInfo.state === "PROCESSING" && polls < 20) {
      await new Promise((r) => setTimeout(r, 1500));
      fileInfo = await ai.files.get({ name: uploaded.name! });
      polls++;
    }
    if (fileInfo.state === "FAILED") {
      throw new Error("Gemini failed to process the uploaded video file.");
    }

    const prompt = [
      "### Content Type: Instagram Reel",
      "### Marketing Context",
      `- Brand: ${context.brand_name}`,
      `- Industry: ${context.industry}`,
      `- Target Audience: ${context.target_audience}`,
      `- Content Objective: ${context.content_objective}`,
      `- Language: ${context.language}`,
      "",
      "Watch the entire video and listen closely to the audio track (especially the opening 3 seconds and scene transitions).",
      "1. Estimate total duration_seconds accurately.",
      "2. Produce a verbatim timestamped transcript in the original language(s) (Malayalam, Kannada, Hindi, English, or mixed).",
      "3. Produce the full 14-module structured audit referencing exact dialogue, timestamps, and visual scenes.",
      "",
      "### 14 Required Modules",
      ...ANALYSIS_MODULES.map((m, idx) => `${idx + 1}. ${m}`),
    ].join("\n");

    const response = await withRetries(() =>
      ai.models.generateContent({
        model,
        contents: [createPartFromUri(fileInfo.uri!, fileInfo.mimeType || "video/mp4"), prompt],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseSchema: REEL_BUNDLE_SCHEMA,
          temperature: 0.2,
        },
      })
    );

    const parsed = JSON.parse(response.text || "{}") as {
      duration_seconds: number;
      transcript: TranscriptData;
      report: ContentAnalysisReport;
    };

    const inputTokens = response.usageMetadata?.promptTokenCount || 0;
    const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;

    return {
      duration_seconds: Number((parsed.duration_seconds || 0).toFixed(2)),
      transcript: parsed.transcript || { text: "", language: context.language, segments: [] },
      report: parsed.report,
      model_used: model,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      estimated_cost_usd: estimateCost(model, inputTokens, outputTokens),
    };
  } finally {
    if (uploaded.name) {
      await ai.files.delete({ name: uploaded.name }).catch(() => {});
    }
  }
}

export async function analyzeImagesWithGemini(
  contentType: string,
  images: Array<{ mimeType: string; bytes: Buffer }>,
  context: MarketingContext,
  captionText = ""
) {
  const ai = getClient();
  const { model } = getGeminiConfig();

  const prompt = [
    `### Content Type: Instagram ${contentType.replace("_", " ")}`,
    "### Marketing Context",
    `- Brand: ${context.brand_name}`,
    `- Industry: ${context.industry}`,
    `- Target Audience: ${context.target_audience}`,
    `- Content Objective: ${context.content_objective}`,
    `- Language: ${context.language}`,
    `- Accompanying Caption / Notes: ${captionText || "(None provided)"}`,
    "",
    "Note: For static posts/carousels, use timestamp_seconds as slide index (0, 1, 2...) and timestamp_label as 'Slide 1', 'Slide 2', etc.",
    "",
    "### 14 Required Modules",
    ...ANALYSIS_MODULES.map((m, idx) => `${idx + 1}. ${m}`),
  ].join("\n");

  const contents = [
    prompt,
    ...images.flatMap((img, i) => [
      `Slide ${i + 1}:`,
      createPartFromBase64(img.bytes.toString("base64"), img.mimeType || "image/jpeg"),
    ]),
  ];

  const response = await withRetries(() =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: REPORT_SCHEMA,
        temperature: 0.2,
      },
    })
  );

  const report = JSON.parse(response.text || "{}") as ContentAnalysisReport;
  const inputTokens = response.usageMetadata?.promptTokenCount || 0;
  const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;

  return {
    report,
    model_used: model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    estimated_cost_usd: estimateCost(model, inputTokens, outputTokens),
  };
}

export async function analyzeTextWithGemini(
  contentType: string,
  textContent: string,
  context: MarketingContext
) {
  const ai = getClient();
  const { model } = getGeminiConfig();

  const prompt = [
    `### Content Type: Instagram ${contentType}`,
    "### Marketing Context",
    `- Brand: ${context.brand_name}`,
    `- Industry: ${context.industry}`,
    `- Target Audience: ${context.target_audience}`,
    `- Content Objective: ${context.content_objective}`,
    `- Language: ${context.language}`,
    "",
    `### Submitted ${contentType}`,
    textContent,
    "",
    "Note: For scripts/captions without video, estimate beat timestamps (0s, 3s, 8s...) or line references.",
    "",
    "### 14 Required Modules",
    ...ANALYSIS_MODULES.map((m, idx) => `${idx + 1}. ${m}`),
  ].join("\n");

  const response = await withRetries(() =>
    ai.models.generateContent({
      model,
      contents: [prompt],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: REPORT_SCHEMA,
        temperature: 0.2,
      },
    })
  );

  const report = JSON.parse(response.text || "{}") as ContentAnalysisReport;
  const inputTokens = response.usageMetadata?.promptTokenCount || 0;
  const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;

  return {
    report,
    model_used: model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    estimated_cost_usd: estimateCost(model, inputTokens, outputTokens),
  };
}
