import { NextResponse } from "next/server";
import { getInsForgeConfig } from "@/lib/insforge";
import { getGeminiConfig } from "@/lib/gemini";

export async function GET() {
  const insforge = getInsForgeConfig();
  const gemini = getGeminiConfig();
  return NextResponse.json({
    status: "ok",
    service: "contentside-insforge-api",
    storage_mode: insforge.configured ? "insforge" : "local-fallback",
    ai_provider: "gemini",
    ai_configured: gemini.configured,
  });
}
