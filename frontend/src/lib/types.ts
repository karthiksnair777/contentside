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

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptData {
  text: string;
  language: string;
  segments: TranscriptSegment[];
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
  media_key?: string;
  duration_seconds?: number;
  resolution?: string;
  fps?: number;
  overall_score?: number;
  report?: ContentAnalysisReport;
  transcript?: TranscriptData;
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
  updated_at?: string;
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
