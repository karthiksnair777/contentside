import base64
import os
from typing import Any, Dict, List, Optional, Tuple
from openai import APIConnectionError, APITimeoutError, InternalServerError, OpenAI, RateLimitError
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from models import ContentAnalysisReport


def _is_retryable_openai_error(exc: BaseException) -> bool:
    if isinstance(exc, RateLimitError):
        msg = str(exc).lower()
        if "insufficient_quota" in msg or "no credits remaining" in msg:
            return False
        return True
    return isinstance(exc, (APIConnectionError, APITimeoutError, InternalServerError))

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

MODEL_PRICING_PER_1M = {
    "gpt-4o": {"input": 2.50, "output": 10.00},
    "gpt-4o-mini": {"input": 0.15, "output": 0.60},
    "gpt-4.1": {"input": 2.00, "output": 8.00},
    "gpt-4.1-mini": {"input": 0.40, "output": 1.60},
    "gpt-4.1-nano": {"input": 0.10, "output": 0.40},
}

SYSTEM_PROMPT = (
    "You are Contentside, an elite social media strategist, video editor, creative director, "
    "and conversion specialist. Analyze the provided Instagram content using all observed inputs "
    "(timestamped video frames, images, transcript, audio measurements, text, and marketing context).\n\n"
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


def get_openai_client() -> OpenAI:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key or api_key == "your_openai_api_key_here":
        raise RuntimeError("OPENAI_API_KEY is not configured in the backend environment.")
    return OpenAI(api_key=api_key)


def estimate_cost(model: str, input_tokens: int, output_tokens: int, audio_seconds: float = 0.0) -> float:
    pricing = MODEL_PRICING_PER_1M.get(model, {"input": 2.50, "output": 10.00})
    llm_cost = (input_tokens / 1_000_000) * pricing["input"] + (output_tokens / 1_000_000) * pricing["output"]
    # Whisper / audio transcription estimate (~$0.006/min)
    audio_cost = (max(0.0, audio_seconds) / 60.0) * 0.006
    return round(llm_cost + audio_cost, 6)


@retry(retry=retry_if_exception(_is_retryable_openai_error), stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8), reraise=True)
def transcribe_audio(mp3_path: str, language_hint: Optional[str] = None) -> Dict[str, Any]:
    if not os.path.exists(mp3_path) or os.path.getsize(mp3_path) == 0:
        return {"text": "", "segments": [], "language": language_hint or "unknown"}

    client = get_openai_client()
    model = os.getenv("OPENAI_TRANSCRIPTION_MODEL", "whisper-1").strip() or "whisper-1"

    with open(mp3_path, "rb") as audio_file:
        kwargs: Dict[str, Any] = {
            "model": model,
            "file": audio_file,
        }
        if model == "whisper-1":
            kwargs["response_format"] = "verbose_json"
            kwargs["timestamp_granularities"] = ["segment"]
        else:
            kwargs["response_format"] = "json"

        resp = client.audio.transcriptions.create(**kwargs)

    data = resp.model_dump() if hasattr(resp, "model_dump") else dict(resp)
    segments = [
        {
            "start": round(float(s.get("start", 0.0)), 2),
            "end": round(float(s.get("end", 0.0)), 2),
            "text": s.get("text", "").strip(),
        }
        for s in (data.get("segments") or [])
    ]
    return {
        "text": data.get("text", "").strip(),
        "language": data.get("language", language_hint or "unknown"),
        "segments": segments,
    }


def _run_structured_responses(
    content_parts: List[Dict[str, Any]],
    audio_seconds: float = 0.0,
) -> Tuple[ContentAnalysisReport, Dict[str, Any]]:
    client = get_openai_client()
    model = os.getenv("OPENAI_ANALYSIS_MODEL", "gpt-4o").strip() or "gpt-4o"

    response = client.responses.parse(
        model=model,
        input=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": content_parts},
        ],
        text_format=ContentAnalysisReport,
    )

    report: ContentAnalysisReport = response.output_parsed
    usage = getattr(response, "usage", None)
    input_tokens = int(getattr(usage, "input_tokens", 0) if usage else 0)
    output_tokens = int(getattr(usage, "output_tokens", 0) if usage else 0)

    usage_meta = {
        "model_used": model,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "estimated_cost_usd": estimate_cost(model, input_tokens, output_tokens, audio_seconds),
    }
    return report, usage_meta


@retry(retry=retry_if_exception(_is_retryable_openai_error), stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def analyze_reel_with_openai(
    context: Dict[str, str],
    video_meta: Dict[str, Any],
    audio_metrics: Dict[str, Any],
    transcript: Dict[str, Any],
    frames: List[Dict[str, Any]],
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

    content_parts: List[Dict[str, Any]] = [{"type": "input_text", "text": user_text}]
    for frame in frames:
        content_parts.append(
            {
                "type": "input_text",
                "text": f"Frame at {frame['timestamp_seconds']}s ({frame['reason']}):",
            }
        )
        content_parts.append(
            {
                "type": "input_image",
                "image_url": f"data:image/jpeg;base64,{frame['image_base64']}",
            }
        )

    return _run_structured_responses(
        content_parts,
        audio_seconds=float(video_meta.get("duration_seconds") or 0.0),
    )


@retry(retry=retry_if_exception(_is_retryable_openai_error), stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def analyze_images_with_openai(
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
    content_parts: List[Dict[str, Any]] = [{"type": "input_text", "text": user_text}]
    for idx, (mime, img_bytes) in enumerate(images, start=1):
        b64 = base64.b64encode(img_bytes).decode("utf-8")
        content_parts.append({"type": "input_text", "text": f"Slide {idx}:"})
        content_parts.append({"type": "input_image", "image_url": f"data:{mime};base64,{b64}"})

    return _run_structured_responses(content_parts)


@retry(retry=retry_if_exception(_is_retryable_openai_error), stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10), reraise=True)
def analyze_text_with_openai(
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
    return _run_structured_responses([{"type": "input_text", "text": user_text}])
