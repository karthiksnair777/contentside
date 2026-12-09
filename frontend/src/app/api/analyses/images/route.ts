import { randomUUID } from "crypto";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { analyzeImagesWithGemini } from "@/lib/gemini";
import {
  downloadMediaBytes,
  saveAnalysis,
  uploadMediaToStorage,
} from "@/lib/insforge";
import type { AnalysisRecord } from "@/lib/types";

export const maxDuration = 60;

const ALLOWED_IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export async function POST(req: NextRequest) {
  const contentTypeHeader = req.headers.get("content-type") || "";
  let content_type = "static_post";
  let title = "Untitled Visual Post";
  let brand_name = "";
  let industry = "";
  let target_audience = "";
  let content_objective = "";
  let language = "English";
  let caption_text = "";
  let firstMediaUrl = "";
  let firstMediaKey = "";
  const images: Array<{ mimeType: string; bytes: Buffer }> = [];

  try {
    if (contentTypeHeader.includes("application/json")) {
      const body = await req.json();
      content_type = String(body.content_type || "static_post");
      title = String(body.title || "Untitled Visual Post");
      brand_name = String(body.brand_name || "");
      industry = String(body.industry || "");
      target_audience = String(body.target_audience || "");
      content_objective = String(body.content_objective || "");
      language = String(body.language || "English");
      caption_text = String(body.caption_text || "");

      const items = (body.media_items || []) as Array<{
        media_url: string;
        media_key: string;
        mime_type?: string;
      }>;
      if (!items.length) {
        return NextResponse.json({ detail: "At least one image is required." }, { status: 400 });
      }
      firstMediaUrl = items[0].media_url;
      firstMediaKey = items[0].media_key;

      for (const item of items) {
        const bytes = await downloadMediaBytes(item.media_key, item.media_url);
        images.push({ mimeType: item.mime_type || "image/jpeg", bytes });
      }
    } else {
      const formData = await req.formData();
      const files = formData.getAll("files").filter((f): f is File => f instanceof File);
      if (!files.length) {
        return NextResponse.json({ detail: "At least one image is required." }, { status: 400 });
      }
      content_type = String(formData.get("content_type") || "static_post");
      title = String(formData.get("title") || files[0].name || "Untitled Visual Post");
      brand_name = String(formData.get("brand_name") || "");
      industry = String(formData.get("industry") || "");
      target_audience = String(formData.get("target_audience") || "");
      content_objective = String(formData.get("content_objective") || "");
      language = String(formData.get("language") || "English");
      caption_text = String(formData.get("caption_text") || "");

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const ext = path.extname(f.name || "").toLowerCase();
        if (!ALLOWED_IMAGE_EXTS.has(ext)) {
          return NextResponse.json({ detail: `Unsupported image format '${ext}'.` }, { status: 400 });
        }
        const bytes = Buffer.from(await f.arrayBuffer());
        const mimeType = f.type || "image/jpeg";
        const uploaded = await uploadMediaToStorage(f.name || `slide_${i}.jpg`, bytes, mimeType);
        if (i === 0) {
          firstMediaUrl = uploaded.mediaUrl;
          firstMediaKey = uploaded.mediaKey;
        }
        images.push({ mimeType, bytes });
      }
    }

    const analysisId = randomUUID();
    const now = new Date().toISOString();
    const record: AnalysisRecord = {
      id: analysisId,
      title: title.trim() || "Untitled Visual Post",
      content_type,
      status: "processing",
      brand_name,
      industry,
      target_audience,
      content_objective,
      language,
      media_url: firstMediaUrl,
      media_key: firstMediaKey,
      created_at: now,
      updated_at: now,
    };

    await saveAnalysis(record);

    try {
      const result = await analyzeImagesWithGemini(
        content_type,
        images,
        { brand_name, industry, target_audience, content_objective, language },
        caption_text
      );
      const completed: AnalysisRecord = {
        ...record,
        status: "completed",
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
      const message = err instanceof Error ? err.message : "Image analysis failed";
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
