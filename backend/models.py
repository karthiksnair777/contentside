from __future__ import annotations
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ModuleScore(BaseModel):
    module_name: str = Field(..., description="Exact name of the analysis module.")
    score: int = Field(..., description="Score from 0 to 100.")
    observed_evidence: List[str] = Field(
        ..., description="Concrete facts observed in frames, transcript, or audio metrics."
    )
    ai_inferences: List[str] = Field(
        ..., description="Strategic inferences about audience reaction, retention, or conversion."
    )
    summary: str = Field(..., description="Concise summary referencing observed evidence.")


class TimestampedIssue(BaseModel):
    timestamp_seconds: float = Field(..., description="Timestamp in seconds (>= 0).")
    timestamp_label: str = Field(..., description="Formatted timestamp e.g. 00:02.5.")
    severity: Literal["critical", "high", "medium", "low"]
    category: str
    what_is_wrong: str
    why_it_matters: str
    how_to_fix: str
    evidence_reference: str


class PrioritizedRecommendation(BaseModel):
    priority: int = Field(..., description="Priority rank starting at 1.")
    title: str
    what_is_wrong: str
    why_it_matters: str
    how_to_fix: str
    expected_impact: str


class AlternativeHook(BaseModel):
    hook_type: str
    script_line: str
    visual_direction: str
    rationale: str


class AlternativeCTA(BaseModel):
    cta_type: str
    cta_copy: str
    placement_tip: str


class EditingInstruction(BaseModel):
    timestamp_range: str
    instruction: str
    reason: str


class CoverDesignSuggestion(BaseModel):
    concept_title: str
    visual_layout: str
    text_overlay: str
    color_and_typography: str


class ContentAnalysisReport(BaseModel):
    overall_score: int = Field(..., description="Overall score from 0 to 100.")
    executive_summary: str
    module_scores: List[ModuleScore] = Field(
        ..., description="Exactly 14 items covering all 14 analysis modules in order."
    )
    strengths: List[str]
    critical_weaknesses: List[str]
    timestamp_issues: List[TimestampedIssue]
    prioritized_recommendations: List[PrioritizedRecommendation]
    alternative_hooks: List[AlternativeHook] = Field(
        ..., description="Exactly 5 alternative hooks tailored to the content."
    )
    alternative_ctas: List[AlternativeCTA] = Field(
        ..., description="Exactly 5 alternative CTAs tailored to the content objective."
    )
    rewritten_script: str
    optimized_caption: str
    editing_instructions: List[EditingInstruction]
    cover_design_suggestions: List[CoverDesignSuggestion]


class BrandProfileCreate(BaseModel):
    name: str
    industry: str
    target_audience: str
    tone_of_voice: Optional[str] = ""
    primary_language: str = "English"


class BrandProfile(BrandProfileCreate):
    id: str
    created_at: str


class TranscriptSegment(BaseModel):
    start: float = Field(..., description="Segment start time in seconds.")
    end: float = Field(..., description="Segment end time in seconds.")
    text: str = Field(..., description="Verbatim spoken dialogue in original script/language.")


class TranscriptResult(BaseModel):
    text: str = Field(..., description="Full verbatim transcript.")
    language: str = Field(..., description="Detected primary language or mixed languages.")
    segments: List[TranscriptSegment] = Field(
        default_factory=list, description="Timestamped speech segments."
    )


class TextAnalysisRequest(BaseModel):
    title: str = "Untitled Content"
    content_type: Literal["script", "caption"]
    text_content: str
    brand_name: str
    industry: str
    target_audience: str
    content_objective: str
    language: str = "English"
