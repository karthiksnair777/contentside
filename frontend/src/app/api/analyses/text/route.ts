import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { analyzeTextWithGemini } from "@/lib/gemini";
import { saveAnalysis } from "@/lib/insforge";
import type { AnalysisRecord } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const content_type = String(body.content_type || "script");
    const text_content = String(body.text_content || "");
    const title = String(body.title || `Untitled ${content_type}`);
    const brand_name = String(body.brand_name || "");
    const industry = String(body.industry || "");
    const target_audience = String(body.target_audience || "");
    const content_objective = String(body.content_objective || "");
    const language = String(body.language || "English");

    if (!text_content.trim() || !brand_name || !industry || !target_audience) {
      return NextResponse.json(
        { detail: "text_content, brand_name, industry, and target_audience are required." },
        { status: 400 }
      );
    }

    const analysisId = randomUUID();
    const now = new Date().toISOString();
    const record: AnalysisRecord = {
      id: analysisId,
      title: title.trim() || `Untitled ${content_type}`,
      content_type,
      status: "processing",
      brand_name,
      industry,
      target_audience,
      content_objective,
      language,
      created_at: now,
      updated_at: now,
    };

    await saveAnalysis(record);

    try {
      const result = await analyzeTextWithGemini(content_type, text_content, {
        brand_name,
        industry,
        target_audience,
        content_objective,
        language,
      });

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
      const message = err instanceof Error ? err.message : "Text analysis failed";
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
