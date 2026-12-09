import { createClient } from "@insforge/sdk";
export type {
  AlternativeCTA,
  AlternativeHook,
  AnalysisRecord,
  BrandProfile,
  ContentAnalysisReport,
  CoverDesignSuggestion,
  EditingInstruction,
  ModuleScore,
  PrioritizedRecommendation,
  TimestampedIssue,
} from "./types";
import type { AnalysisRecord, BrandProfile } from "./types";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export interface AppConfig {
  ai_provider: string;
  api_configured: boolean;
  openai_configured: boolean;
  analysis_model: string;
  transcription_model: string;
  insforge_configured: boolean;
  supabase_configured: boolean;
  backend_mode: string;
  max_upload_mb: number;
}

export async function uploadMediaFile(file: File): Promise<{
  media_url: string;
  media_key: string;
  mime_type: string;
}> {
  const presignRes = await fetch(`${API_BASE_URL}/api/storage/presign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type || "application/octet-stream",
      size: file.size,
    }),
  });

  if (!presignRes.ok) {
    const err = await presignRes.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to initialize media upload");
  }

  const info = await presignRes.json();

  if (info.mode === "insforge" && info.strategy?.method === "presigned" && info.strategy?.uploadUrl) {
    const fd = new FormData();
    if (info.strategy.fields) {
      for (const [k, v] of Object.entries(info.strategy.fields as Record<string, string>)) {
        fd.append(k, v);
      }
    }
    fd.append("file", file);

    const s3Res = await fetch(info.strategy.uploadUrl, {
      method: "POST",
      body: fd,
    });
    if (!s3Res.ok) {
      throw new Error(`Direct InsForge storage upload failed (${s3Res.status})`);
    }
    return {
      media_url: info.publicUrl,
      media_key: info.key,
      mime_type: file.type || "application/octet-stream",
    };
  }

  // Try direct browser SDK upload if public InsForge env vars are set for >4MB files
  const insUrl = process.env.NEXT_PUBLIC_INSFORGE_URL;
  const insAnon = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;
  if (info.mode === "insforge" && insUrl && insAnon && file.size > 4 * 1024 * 1024) {
    const client = createClient({ baseUrl: insUrl, anonKey: insAnon });
    const { data, error } = await client.storage.from("contentside-media").uploadAuto(file);
    if (error || !data) {
      throw new Error(error?.message || "Direct InsForge upload failed");
    }
    const { data: pub } = client.storage.from("contentside-media").getPublicUrl(data.key);
    return {
      media_url: pub?.publicUrl || data.url,
      media_key: data.key,
      mime_type: file.type || "application/octet-stream",
    };
  }

  // Direct server upload (local dev or <=4MB on Vercel)
  const fd = new FormData();
  fd.append("file", file);
  const upRes = await fetch(`${API_BASE_URL}/api/storage/upload`, {
    method: "POST",
    body: fd,
  });
  const upData = await upRes.json();
  if (!upRes.ok) {
    throw new Error(upData.detail || "Upload failed");
  }
  return {
    media_url: upData.mediaUrl,
    media_key: upData.mediaKey,
    mime_type: file.type || "application/octet-stream",
  };
}

export async function fetchAnalyses(): Promise<AnalysisRecord[]> {
  const res = await fetch(`${API_BASE_URL}/api/analyses`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch analyses");
  const data = await res.json();
  return data.items || [];
}

export async function fetchAnalysis(id: string): Promise<AnalysisRecord> {
  const res = await fetch(`${API_BASE_URL}/api/analyses/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Analysis not found");
  return res.json();
}

export async function deleteAnalysis(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/analyses/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete analysis");
}

export async function fetchBrands(): Promise<BrandProfile[]> {
  const res = await fetch(`${API_BASE_URL}/api/brands`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch brands");
  const data = await res.json();
  return data.items || [];
}

export async function createBrand(payload: Omit<BrandProfile, "id" | "created_at">): Promise<BrandProfile> {
  const res = await fetch(`${API_BASE_URL}/api/brands`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to create brand");
  return res.json();
}

export async function deleteBrand(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/brands/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete brand");
}

export async function fetchConfig(): Promise<AppConfig> {
  const res = await fetch(`${API_BASE_URL}/api/config`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch config");
  return res.json();
}
