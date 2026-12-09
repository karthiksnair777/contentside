import { randomUUID } from "crypto";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { analyzeReelWithGemini } from "@/lib/gemini";
import {
  downloadMediaBytes,
  saveAnalysis,
  uploadMediaToStorage,
} from "@/lib/insforge";
import type { AnalysisRecord } from "@/lib/types";

export const maxDuration = 60;

const ALLOWED_VIDEO_EXTS = new Set([".mp4", ".mov", ".webm", ".m4v"]);

export async function POST(req: NextRequest) {
  const contentTypeHeader = req.headers.get("content-type") || "";
  let title = "Untitled Reel";
  let brand_name = "";
  let industry = "";
  let target_audience = "";
  let content_objective = "";
  let language = "English";
  let mediaUrl = "";
  let mediaKey = "";
  let mimeType = "video/mp4";
  let videoBytes: Buffer | null = null;

  try {
    if (contentTypeHeader.includes("application/json")) {
      const body = await req.json();
      title = String(body.title || "Untitled Reel");
      brand_name = String(body.brand_name || "");
      industry = String(body.industry || "");
      target_audience = String(body.target_audience || "");
      content_objective = String(body.content_objective || "");
      language = String(body.language || "English");
      mediaUrl = String(body.media_url || "");
      mediaKey = String(body.media_key || "");
      mimeType = String(body.mime_type || "video/mp4");

      if (!mediaUrl && !mediaKey) {
        return NextResponse.json(
          { detail: "media_url or media_key is required." },
          { status: 400 }
        );
      }
      videoBytes = await downloadMediaBytes(mediaKey, mediaUrl);
    } else {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { detail: "Please attach a video file." },
          { status: 400 }
        );
      }
      const ext = path.extname(file.name || "").toLowerCase();
      if (!ALLOWED_VIDEO_EXTS.has(ext)) {
        return NextResponse.json(
          {
            detail: `Unsupported video format '${ext}'. Allowed: .mp4, .mov, .webm, .m4v`,
          },
          { status: 400 }
        );
      }
      videoBytes = Buffer.from(await file.arrayBuffer());
      if (videoBytes.byteLength === 0) {
        return NextResponse.json(
          { detail: "Uploaded video file is empty." },
          { status: 400 }
        );
      }
      mimeType = file.type || "video/mp4";
      title = String(formData.get("title") || file.name || "Untitled Reel");
      brand_name = String(formData.get("brand_name") || "");
      industry = String(formData.get("industry") || "");
      target_audience = String(formData.get("target_audience") || "");
      content_objective = String(formData.get("content_objective") || "");
      language = String(formData.get("language") || "English");

      const uploaded = await uploadMediaToStorage(
        file.name || "reel.mp4",
        videoBytes,
        mimeType
      );
      mediaUrl = uploaded.mediaUrl;
      mediaKey = uploaded.mediaKey;
    }

    if (!brand_name || !industry || !target_audience || !content_objective) {
      return NextResponse.json(
        { detail: "Brand name, industry, target audience, and objective are required." },
        { status: 400 }
      );
    }

    const analysisId = randomUUID();
    const now = new Date().toISOString();
    const record: AnalysisRecord = {
      id: analysisId,
      title: title.trim() || "Untitled Reel",
      content_type: "reel",
      status: "processing",
      brand_name,
      industry,
      target_audience,
      content_objective,
      language,
      media_url: mediaUrl,
      media_key: mediaKey,
      created_at: now,
      updated_at: now,
    };

    await saveAnalysis(record);

    try {
      const result = await analyzeReelWithGemini(videoBytes, mimeType, {
        brand_name,
        industry,
        target_audience,
        content_objective,
        language,
      });

      const completed: AnalysisRecord = {
        ...record,
        status: "completed",
        duration_seconds: result.duration_seconds,
        transcript: result.transcript,
        overall_score: result.report.overall_score,
        report: result.report,
        model_used: result.model_used,
        input_tokens: result.input_tokens,
        output_tokens: result.output_tokens,
        estimated_cost_usd: result.estimated_cost_usd,
        updated_at: new Date().toISOString(),
      };
      await saveAnalysis(completed);
      return NextResponse.json(completed);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Reel analysis failed";
      await saveAnalysis({
        ...record,
        status: "failed",
        error_message: message,
        updated_at: new Date().toISOString(),
      });
      return NextResponse.json({ detail: `Analysis failed: ${message}` }, { status: 500 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid request";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}
