import base64
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from models import ContentAnalysisReport, TranscriptResult

ANALYSIS_MODULES = [
    "Hook strength and scroll-stopping potential",
    "Storytelling and script quality",
    "Visual composition and creative quality",
    "Editing style, pacing and transitions",
    "Typography and subtitle readability",
    "Audio and voice delivery",
    "Potential audience retention issues",
    "CTA effectiveness",
    "Emotional appeal",
    "Audience relevance",
    "Shareability and save potential",
    "Instagram SEO",
    "Brand consistency",
    "Conversion potential",
]

GEMINI_PRICING_PER_1M = {
    "gemini-3.5-flash": {"input": 0.15, "output": 0.60},
    "gemini-3.5-flash-lite": {"input": 0.075, "output": 0.30},
    "gemini-2.5-flash": {"input": 0.15, "output": 0.60},
    "gemini-2.5-pro": {"input": 1.25, "output": 10.00},
    "gemini-3.1-pro-preview": {"input": 1.25, "output": 10.00},
}

SYSTEM_PROMPT = (
    "You are Contentside, an elite social media strategist, video editor, creative director, "
    "and conversion specialist. Analyze the provided Instagram content using all observed inputs "
    "(timestamped video frames, audio track, transcript, audio measurements, images, text, and marketing context).\n\n"
    "STRICT RULES:\n"
    "1. Evaluate ALL 14 analysis modules in exact order, scoring each from 0 to 100.\n"
    "2. Clearly separate 'observed_evidence' (exact dialogue, timestamps, visual elements seen in frames/images, "
    "audio RMS/silence, literal text) from 'ai_inferences' (retention, psychology, conversion predictions).\n"
    "3. Every recommendation and timestamped issue MUST explain: what is wrong, why it matters, and how to fix it.\n"
    "4. Reference actual dialogue, timestamps, frames, and copy. NEVER give generic advice.\n"
    "5. NEVER fabricate performance metrics (views, likes, CTR) or guarantee virality.\n"
    "6. Support Malayalam, Kannada, Hindi, English, and mixed-language (code-switched) dialogue natively.\n"
    "7. Provide exactly 14 module_scores, 5 alternative_hooks, and 5 alternative_ctas."
)


def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in the backend environment.")
    use_vertex = os.getenv("GEMINI_VERTEXAI", "false").strip().lower() == "true"
    return genai.Client(vertexai=use_vertex, api_key=api_key) if use_vertex else genai.Client(api_key=api_key)


def estimate_gemini_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    pricing = GEMINI_PRICING_PER_1M.get(model, {"input": 0.15, "output": 0.60})
    cost = (input_tokens / 1_000_000) * pricing["input"] + (output_tokens / 1_000_000) * pricing["output"]
    return round(cost, 6)


def _is_retryable_gemini_error(exc: BaseException) -> bool:
    if isinstance(exc, genai_errors.ServerError):
        return True
    if isinstance(exc, genai_errors.APIError):
        code = getattr(exc, "code", None)
        if code in (429, 500, 502, 503, 504):
            msg = str(exc).lower()
            if "quota" in msg and "billing" in msg:
                return False
            return True
        return False
    return False


@retry(
    retry=retry_if_exception(_is_retryable_gemini_error),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=8),
    reraise=True,
)
def transcribe_audio_with_gemini(mp3_path: str, language_hint: Optional[str] = None) -> Dict[str, Any]:
    if not os.path.exists(mp3_path) or os.path.getsize(mp3_path) == 0:
        return {"text": "", "segments": [], "language": language_hint or "unknown"}

    client = get_gemini_client()
    model = os.getenv("GEMINI_TRANSCRIPTION_MODEL", "gemini-3.5-flash").strip() or "gemini-3.5-flash"
    audio_bytes = Path(mp3_path).read_bytes()

    prompt = (
        f"Transcribe the speech in this audio verbatim with accurate start/end timestamps in seconds. "
        f"Language context hint: {language_hint or 'Auto-detect (supports Malayalam, Kannada, Hindi, English, and mixed dialogue)'}. "
        f"If there is no speech (only music/tones/silence), return empty text and empty segments."
    )

    response = client.models.generate_content(
        model=model,
        contents=[
            types.Part.from_bytes(data=audio_bytes, mime_type="audio/mp3"),
            prompt,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=TranscriptResult,
            temperature=0.0,
        ),
    )

    parsed: TranscriptResult = response.parsed or TranscriptResult.model_validate_json(response.text)
    return {
        "text": parsed.text.strip(),
        "language": parsed.language or language_hint or "unknown",
        "segments": [
            {
                "start": round(float(s.start), 2),
                "end": round(float(s.end), 2),
                "text": s.text.strip(),
            }
            for s in parsed.segments
        ],
    }


def _run_structured_gemini(contents: List[Any]) -> Tuple[ContentAnalysisReport, Dict[str, Any]]:
    client = get_gemini_client()
    model = os.getenv("GEMINI_ANALYSIS_MODEL", "gemini-3.5-flash").strip() or "gemini-3.5-flash"

    response = client.models.generate_content(
        model=model,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=ContentAnalysisReport,
            temperature=0.2,
        ),
    )

    report: ContentAnalysisReport = (
        response.parsed or ContentAnalysisReport.model_validate_json(response.text)
    )
    usage = getattr(response, "usage_metadata", None)
    input_tokens = int(getattr(usage, "prompt_token_count", 0) or 0)
    output_tokens = int(getattr(usage, "candidates_token_count", 0) or 0)

    usage_meta = {
        "model_used": model,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "estimated_cost_usd": estimate_gemini_cost(model, input_tokens, output_tokens),
    }
    return report, usage_meta


@retry(
    retry=retry_if_exception(_is_retryable_gemini_error),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    reraise=True,
)
def analyze_reel_with_gemini(
    context: Dict[str, str],
    video_meta: Dict[str, Any],
    audio_metrics: Dict[str, Any],
    transcript: Dict[str, Any],
    frames: List[Dict[str, Any]],
    mp3_path: Optional[str] = None,
) -> Tuple[ContentAnalysisReport, Dict[str, Any]]:
    transcript_lines = "\n".join(
        f"[{s['start']}s - {s['end']}s] {s['text']}" for s in transcript.get("segments", [])
    ) or transcript.get("text", "(No speech detected)")

    user_text = (
        f"### Content Type: Instagram Reel\n"
        f"### Marketing Context\n"
        f"- Brand: {context.get('brand_name')}\n"
        f"- Industry: {context.get('industry')}\n"
        f"- Target Audience: {context.get('target_audience')}\n"
        f"- Content Objective: {context.get('content_objective')}\n"
        f"- Language: {context.get('language')}\n\n"
        f"### Video & Audio Measurements\n"
        f"- Duration: {video_meta.get('duration_seconds')}s\n"
        f"- Resolution: {video_meta.get('resolution')}, FPS: {video_meta.get('fps')}\n"
        f"- Audio RMS (dB): {audio_metrics.get('rms_db')}, Peak (dB): {audio_metrics.get('peak_db')}, "
        f"Silence Ratio: {audio_metrics.get('silence_ratio')}\n\n"
        f"### Timestamped Transcript\n{transcript_lines}\n\n"
        f"### 14 Required Modules\n" + "\n".join(f"{i+1}. {m}" for i, m in enumerate(ANALYSIS_MODULES))
    )

    contents: List[Any] = [user_text]
    if mp3_path and os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 0:
        contents.append("Audio track from the Reel:")
        contents.append(types.Part.from_bytes(data=Path(mp3_path).read_bytes(), mime_type="audio/mp3"))

    for frame in frames:
        contents.append(f"Frame at {frame['timestamp_seconds']}s ({frame['reason']}):")
        jpeg_bytes = base64.b64decode(frame["image_base64"])
        contents.append(types.Part.from_bytes(data=jpeg_bytes, mime_type="image/jpeg"))

    return _run_structured_gemini(contents)


@retry(
    retry=retry_if_exception(_is_retryable_gemini_error),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    reraise=True,
)
def analyze_images_with_gemini(
    content_type: str,
    context: Dict[str, str],
    images: List[Tuple[str, bytes]],
    caption_text: str = "",
) -> Tuple[ContentAnalysisReport, Dict[str, Any]]:
    user_text = (
        f"### Content Type: Instagram {content_type.replace('_', ' ').title()}\n"
        f"### Marketing Context\n"
        f"- Brand: {context.get('brand_name')}\n"
        f"- Industry: {context.get('industry')}\n"
        f"- Target Audience: {context.get('target_audience')}\n"
        f"- Content Objective: {context.get('content_objective')}\n"
        f"- Language: {context.get('language')}\n"
        f"- Accompanying Caption / Notes: {caption_text or '(None provided)'}\n\n"
        f"Note: For static posts/carousels, use timestamp_seconds as slide index (0, 1, 2...) "
        f"and timestamp_label as 'Slide 1', 'Slide 2', etc.\n\n"
        f"### 14 Required Modules\n" + "\n".join(f"{i+1}. {m}" for i, m in enumerate(ANALYSIS_MODULES))
    )
    contents: List[Any] = [user_text]
    for idx, (mime, img_bytes) in enumerate(images, start=1):
        contents.append(f"Slide {idx}:")
        contents.append(types.Part.from_bytes(data=img_bytes, mime_type=mime))

    return _run_structured_gemini(contents)


@retry(
    retry=retry_if_exception(_is_retryable_gemini_error),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    reraise=True,
)
def analyze_text_with_gemini(
    content_type: str,
    context: Dict[str, str],
    text_content: str,
) -> Tuple[ContentAnalysisReport, Dict[str, Any]]:
    user_text = (
        f"### Content Type: Instagram {content_type.title()}\n"
        f"### Marketing Context\n"
        f"- Brand: {context.get('brand_name')}\n"
        f"- Industry: {context.get('industry')}\n"
        f"- Target Audience: {context.get('target_audience')}\n"
        f"- Content Objective: {context.get('content_objective')}\n"
        f"- Language: {context.get('language')}\n\n"
        f"### Submitted {content_type.title()}\n{text_content}\n\n"
        f"Note: For scripts/captions without video, estimate beat timestamps (0s, 3s, 8s...) or line references.\n\n"
        f"### 14 Required Modules\n" + "\n".join(f"{i+1}. {m}" for i, m in enumerate(ANALYSIS_MODULES))
    )
    return _run_structured_gemini([user_text])
