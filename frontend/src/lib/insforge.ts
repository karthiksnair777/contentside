import { createAdminClient } from "@insforge/sdk";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import type { AnalysisRecord, BrandProfile } from "./types";

export const MEDIA_BUCKET = process.env.INSFORGE_STORAGE_BUCKET || "contentside-media";

const LOCAL_DATA_DIR = path.join(process.cwd(), ".contentside-data");
const LOCAL_UPLOADS_DIR = path.join(LOCAL_DATA_DIR, "uploads");
const LOCAL_ANALYSES_FILE = path.join(LOCAL_DATA_DIR, "analyses.json");
const LOCAL_BRANDS_FILE = path.join(LOCAL_DATA_DIR, "brands.json");

function ensureLocalDirs() {
  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  }
}

function readLocalJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(filePath: string, data: T): void {
  ensureLocalDirs();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

export function getInsForgeConfig() {
  const baseUrl = (
    process.env.INSFORGE_BASE_URL ||
    process.env.NEXT_PUBLIC_INSFORGE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const apiKey = (process.env.INSFORGE_API_KEY || "").trim();
  const anonKey = (
    process.env.INSFORGE_ANON_KEY ||
    process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY ||
    ""
  ).trim();

  return {
    baseUrl,
    apiKey,
    anonKey,
    configured: Boolean(baseUrl && apiKey),
  };
}

export function getInsForgeAdmin() {
  const { baseUrl, apiKey, configured } = getInsForgeConfig();
  if (!configured) return null;
  return createAdminClient({ baseUrl, apiKey });
}

export async function createStorageUploadStrategy(
  filename: string,
  contentType: string,
  size: number
) {
  const cfg = getInsForgeConfig();
  if (!cfg.configured) {
    return {
      mode: "local" as const,
      key: `${randomUUID()}_${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    };
  }

  const safeName = `${randomUUID()}_${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const res = await fetch(
    `${cfg.baseUrl}/api/storage/buckets/${MEDIA_BUCKET}/upload-strategy`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        "X-API-Key": cfg.apiKey,
      },
      body: JSON.stringify({
        filename: safeName,
        contentType: contentType || "application/octet-stream",
        size,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`InsForge upload-strategy failed (${res.status}): ${errText}`);
  }

  const strategy = await res.json();
  const publicUrl = `${cfg.baseUrl}/api/storage/buckets/${MEDIA_BUCKET}/objects/${encodeURIComponent(
    strategy.key || safeName
  )}`;

  return {
    mode: "insforge" as const,
    strategy,
    key: (strategy.key as string) || safeName,
    publicUrl,
  };
}

export async function uploadMediaToStorage(
  filename: string,
  bytes: Buffer,
  mimeType: string
): Promise<{ mediaUrl: string; mediaKey: string }> {
  const safeName = `${randomUUID()}_${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const admin = getInsForgeAdmin();

  if (admin) {
    const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
    const { data, error } = await admin.storage
      .from(MEDIA_BUCKET)
      .upload(safeName, blob);

    if (error) {
      throw new Error(`InsForge storage upload failed: ${error.message}`);
    }

    const key = data?.key || safeName;
    const { data: pub } = admin.storage.from(MEDIA_BUCKET).getPublicUrl(key);
    return {
      mediaUrl: pub?.publicUrl || `${getInsForgeConfig().baseUrl}/api/storage/buckets/${MEDIA_BUCKET}/objects/${encodeURIComponent(key)}`,
      mediaKey: key,
    };
  }

  ensureLocalDirs();
  fs.writeFileSync(path.join(LOCAL_UPLOADS_DIR, safeName), bytes);
  return {
    mediaUrl: `/api/media/${safeName}`,
    mediaKey: safeName,
  };
}

export async function downloadMediaBytes(
  mediaKey?: string,
  mediaUrl?: string
): Promise<Buffer> {
  const admin = getInsForgeAdmin();
  if (admin && mediaKey) {
    const { data, error } = await admin.storage
      .from(MEDIA_BUCKET)
      .download(mediaKey);
    if (!error && data) {
      const ab = await data.arrayBuffer();
      return Buffer.from(ab);
    }
  }

  if (mediaUrl && mediaUrl.startsWith("http")) {
    const cfg = getInsForgeConfig();
    const headers: Record<string, string> = {};
    if (cfg.apiKey && mediaUrl.startsWith(cfg.baseUrl)) {
      headers["Authorization"] = `Bearer ${cfg.apiKey}`;
      headers["X-API-Key"] = cfg.apiKey;
    }
    const res = await fetch(mediaUrl, { headers });
    if (!res.ok) {
      throw new Error(`Failed to fetch media from storage (${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  if (mediaKey) {
    const localPath = path.join(LOCAL_UPLOADS_DIR, path.basename(mediaKey));
    if (fs.existsSync(localPath)) {
      return fs.readFileSync(localPath);
    }
  }

  throw new Error("Could not resolve media file from InsForge or local storage.");
}

export function getLocalMediaPath(filename: string): string {
  return path.join(LOCAL_UPLOADS_DIR, path.basename(filename));
}

export async function listAnalyses(): Promise<AnalysisRecord[]> {
  const admin = getInsForgeAdmin();
  if (admin) {
    const { data, error } = await admin.database
      .from("analyses")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(`InsForge list analyses failed: ${error.message}`);
    }
    return (data || []) as AnalysisRecord[];
  }

  const items = readLocalJson<AnalysisRecord[]>(LOCAL_ANALYSES_FILE, []);
  return items.sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );
}

export async function getAnalysis(id: string): Promise<AnalysisRecord | null> {
  const admin = getInsForgeAdmin();
  if (admin) {
    const { data, error } = await admin.database
      .from("analyses")
      .select("*")
      .eq("id", id)
      .limit(1);
    if (error) {
      throw new Error(`InsForge get analysis failed: ${error.message}`);
    }
    return (data?.[0] as AnalysisRecord) || null;
  }

  const items = readLocalJson<AnalysisRecord[]>(LOCAL_ANALYSES_FILE, []);
  return items.find((i) => i.id === id) || null;
}

export async function saveAnalysis(record: AnalysisRecord): Promise<AnalysisRecord> {
  const admin = getInsForgeAdmin();
  if (admin) {
    const payload = {
      id: record.id,
      title: record.title,
      content_type: record.content_type,
      status: record.status,
      brand_name: record.brand_name,
      industry: record.industry,
      target_audience: record.target_audience,
      content_objective: record.content_objective,
      language: record.language,
      media_url: record.media_url ?? null,
      media_key: record.media_key ?? null,
      duration_seconds: record.duration_seconds ?? null,
      resolution: record.resolution ?? null,
      fps: record.fps ?? null,
      transcript: record.transcript ?? null,
      audio_metrics: record.audio_metrics ?? null,
      frame_timestamps: record.frame_timestamps ?? null,
      overall_score: record.overall_score ?? null,
      report: record.report ?? null,
      error_message: record.error_message ?? null,
      model_used: record.model_used ?? null,
      input_tokens: record.input_tokens ?? 0,
      output_tokens: record.output_tokens ?? 0,
      estimated_cost_usd: record.estimated_cost_usd ?? 0,
      created_at: record.created_at,
      updated_at: record.updated_at || new Date().toISOString(),
    };

    const { error } = await admin.database
      .from("analyses")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      throw new Error(`InsForge save analysis failed: ${error.message}`);
    }

    if (record.status === "completed") {
      await admin.database.from("api_usage_logs").insert({
        analysis_id: record.id,
        endpoint: `/api/analyses/${record.content_type}`,
        model: record.model_used || "gemini-3.5-flash",
        input_tokens: record.input_tokens || 0,
        output_tokens: record.output_tokens || 0,
        estimated_cost_usd: record.estimated_cost_usd || 0,
      });
    }
    return record;
  }

  const items = readLocalJson<AnalysisRecord[]>(LOCAL_ANALYSES_FILE, []);
  const idx = items.findIndex((i) => i.id === record.id);
  if (idx >= 0) items[idx] = record;
  else items.push(record);
  writeLocalJson(LOCAL_ANALYSES_FILE, items);
  return record;
}

export async function deleteAnalysis(id: string): Promise<boolean> {
  const existing = await getAnalysis(id);
  const admin = getInsForgeAdmin();
  if (admin) {
    if (existing?.media_key) {
      await admin.storage.from(MEDIA_BUCKET).remove(existing.media_key).catch(() => {});
    }
    const { error } = await admin.database.from("analyses").delete().eq("id", id);
    if (error) throw new Error(`InsForge delete analysis failed: ${error.message}`);
    return Boolean(existing);
  }

  const items = readLocalJson<AnalysisRecord[]>(LOCAL_ANALYSES_FILE, []);
  const next = items.filter((i) => i.id !== id);
  if (next.length === items.length) return false;
  if (existing?.media_key) {
    const p = getLocalMediaPath(existing.media_key);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  writeLocalJson(LOCAL_ANALYSES_FILE, next);
  return true;
}

export async function listBrands(): Promise<BrandProfile[]> {
  const admin = getInsForgeAdmin();
  if (admin) {
    const { data, error } = await admin.database
      .from("brand_profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`InsForge list brands failed: ${error.message}`);
    return (data || []) as BrandProfile[];
  }
  return readLocalJson<BrandProfile[]>(LOCAL_BRANDS_FILE, []);
}

export async function createBrand(
  payload: Omit<BrandProfile, "id" | "created_at">
): Promise<BrandProfile> {
  const record: BrandProfile = {
    id: randomUUID(),
    ...payload,
    created_at: new Date().toISOString(),
  };

  const admin = getInsForgeAdmin();
  if (admin) {
    const { data, error } = await admin.database
      .from("brand_profiles")
      .insert(record)
      .select();
    if (error) throw new Error(`InsForge create brand failed: ${error.message}`);
    return ((data?.[0] as BrandProfile) || record);
  }

  const items = readLocalJson<BrandProfile[]>(LOCAL_BRANDS_FILE, []);
  items.push(record);
  writeLocalJson(LOCAL_BRANDS_FILE, items);
  return record;
}

export async function deleteBrand(id: string): Promise<boolean> {
  const admin = getInsForgeAdmin();
  if (admin) {
    const { error } = await admin.database
      .from("brand_profiles")
      .delete()
      .eq("id", id);
    if (error) throw new Error(`InsForge delete brand failed: ${error.message}`);
    return true;
  }

  const items = readLocalJson<BrandProfile[]>(LOCAL_BRANDS_FILE, []);
  const next = items.filter((b) => b.id !== id);
  if (next.length === items.length) return false;
  writeLocalJson(LOCAL_BRANDS_FILE, next);
  return true;
}
