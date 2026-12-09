import { NextResponse } from "next/server";
import { getInsForgeConfig } from "@/lib/insforge";
import { getGeminiConfig } from "@/lib/gemini";

export async function GET() {
  const insforge = getInsForgeConfig();
  const gemini = getGeminiConfig();

  return NextResponse.json({
    ai_provider: "gemini",
    api_configured: gemini.configured,
    openai_configured: false,
    analysis_model: gemini.model,
    transcription_model: gemini.model,
    insforge_configured: insforge.configured,
    supabase_configured: false,
    backend_mode: insforge.configured ? "InsForge Cloud" : "Local Fallback",
    max_upload_mb: Number(process.env.MAX_UPLOAD_MB || "100"),
  });
}
