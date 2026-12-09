export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface ModuleScore {
  module_name: string;
  score: number;
  observed_evidence: string[];
  ai_inferences: string[];
  summary: string;
}

export interface TimestampedIssue {
  timestamp_seconds: number;
  timestamp_label: string;
  severity: "critical" | "high" | "medium" | "low";
  category: string;
  what_is_wrong: string;
  why_it_matters: string;
  how_to_fix: string;
  evidence_reference: string;
}

export interface PrioritizedRecommendation {
  priority: number;
  title: string;
  what_is_wrong: string;
  why_it_matters: string;
  how_to_fix: string;
  expected_impact: string;
}

export interface AlternativeHook {
  hook_type: string;
  script_line: string;
  visual_direction: string;
  rationale: string;
}

export interface AlternativeCTA {
  cta_type: string;
  cta_copy: string;
  placement_tip: string;
}

export interface EditingInstruction {
  timestamp_range: string;
  instruction: string;
  reason: string;
}

export interface CoverDesignSuggestion {
  concept_title: string;
  visual_layout: string;
  text_overlay: string;
  color_and_typography: string;
}

export interface ContentAnalysisReport {
  overall_score: number;
  executive_summary: string;
  module_scores: ModuleScore[];
  strengths: string[];
  critical_weaknesses: string[];
  timestamp_issues: TimestampedIssue[];
  prioritized_recommendations: PrioritizedRecommendation[];
  alternative_hooks: AlternativeHook[];
  alternative_ctas: AlternativeCTA[];
  rewritten_script: string;
  optimized_caption: string;
  editing_instructions: EditingInstruction[];
  cover_design_suggestions: CoverDesignSuggestion[];
}

export interface AnalysisRecord {
  id: string;
  title: string;
  content_type: "reel" | "static_post" | "carousel" | "script" | "caption" | string;
  status: "queued" | "processing" | "completed" | "failed";
  brand_name: string;
  industry: string;
  target_audience: string;
  content_objective: string;
  language: string;
  media_url?: string;
  duration_seconds?: number;
  resolution?: string;
  fps?: number;
  overall_score?: number;
  report?: ContentAnalysisReport;
  transcript?: {
    text: string;
    language: string;
    segments: { start: number; end: number; text: string }[];
  };
  audio_metrics?: {
    has_audio: boolean;
    rms_db: number | null;
    peak_db?: number | null;
    silence_ratio: number | null;
    audio_duration_seconds?: number | null;
  };
  frame_timestamps?: { timestamp_seconds: number; reason: string }[];
  model_used?: string;
  input_tokens?: number;
  output_tokens?: number;
  estimated_cost_usd?: number;
  error_message?: string;
  created_at: string;
}

export interface BrandProfile {
  id: string;
  name: string;
  industry: string;
  target_audience: string;
  tone_of_voice?: string;
  primary_language: string;
  created_at: string;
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

export async function fetchConfig(): Promise<{
  ai_provider: string;
  api_configured: boolean;
  openai_configured: boolean;
  analysis_model: string;
  transcription_model: string;
  supabase_configured: boolean;
  max_upload_mb: number;
}> {
  const res = await fetch(`${API_BASE_URL}/api/config`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch config");
  return res.json();
}
