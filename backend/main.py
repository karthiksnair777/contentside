import os
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Tuple

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from gemini_service import (
    analyze_images_with_gemini,
    analyze_reel_with_gemini,
    analyze_text_with_gemini,
    transcribe_audio_with_gemini,
)
from models import BrandProfileCreate, TextAnalysisRequest
from openai_service import (
    analyze_images_with_openai,
    analyze_reel_with_openai,
    analyze_text_with_openai,
    transcribe_audio,
)
from storage import (
    UPLOADS_DIR,
    create_brand,
    delete_analysis,
    delete_brand,
    get_analysis,
    list_analyses,
    list_brands,
    save_analysis,
    upload_media_bytes,
)
from video_processor import extract_audio_and_metrics, extract_timestamped_frames

load_dotenv()

app = FastAPI(title="Contentside API", version="0.2.0")

cors_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,https://contentside.vercel.app",
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cors_origins if o.strip()],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ALLOWED_VIDEO_EXTS = {".mp4", ".mov", ".webm", ".m4v"}
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "100"))


def _get_ai_provider() -> str:
    provider = os.getenv("AI_PROVIDER", "gemini").strip().lower()
    return provider if provider in {"gemini", "openai"} else "gemini"


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "contentside-backend", "ai_provider": _get_ai_provider()}


@app.get("/api/config")
def get_config():
    provider = _get_ai_provider()
    if provider == "gemini":
        key = os.getenv("GEMINI_API_KEY", "").strip()
        api_configured = bool(key and key != "your_gemini_api_key_here")
        analysis_model = os.getenv("GEMINI_ANALYSIS_MODEL", "gemini-3.5-flash")
        transcription_model = os.getenv("GEMINI_TRANSCRIPTION_MODEL", "gemini-3.5-flash")
    else:
        key = os.getenv("OPENAI_API_KEY", "").strip()
        api_configured = bool(key and key != "your_openai_api_key_here")
        analysis_model = os.getenv("OPENAI_ANALYSIS_MODEL", "gpt-4o")
        transcription_model = os.getenv("OPENAI_TRANSCRIPTION_MODEL", "whisper-1")

    return {
        "ai_provider": provider,
        "api_configured": api_configured,
        "openai_configured": api_configured if provider == "openai" else False,
        "analysis_model": analysis_model,
        "transcription_model": transcription_model,
        "supabase_configured": bool(
            os.getenv("SUPABASE_URL", "").strip()
            and os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        ),
        "max_upload_mb": MAX_UPLOAD_MB,
    }


@app.get("/api/analyses")
def api_list_analyses():
    return {"items": list_analyses()}


@app.get("/api/analyses/{analysis_id}")
def api_get_analysis(analysis_id: str):
    item = get_analysis(analysis_id)
    if not item:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return item


@app.delete("/api/analyses/{analysis_id}")
def api_delete_analysis(analysis_id: str):
    if not delete_analysis(analysis_id):
        raise HTTPException(status_code=404, detail="Analysis not found")
    return {"deleted": True}


@app.get("/api/media/{filename}")
def api_get_media(filename: str):
    safe_name = Path(filename).name
    file_path = UPLOADS_DIR / safe_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Media file not found")
    return FileResponse(str(file_path))


@app.post("/api/analyses/reel")
async def api_analyze_reel(
    file: UploadFile = File(...),
    title: str = Form("Untitled Reel"),
    brand_name: str = Form(...),
    industry: str = Form(...),
    target_audience: str = Form(...),
    content_objective: str = Form(...),
    language: str = Form("English"),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_VIDEO_EXTS))}",
        )

    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > MAX_UPLOAD_MB:
        raise HTTPException(status_code=400, detail=f"File exceeds {MAX_UPLOAD_MB}MB limit.")
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    analysis_id = str(uuid.uuid4())
    saved_filename = f"{analysis_id}{ext}"
    media_url = upload_media_bytes(saved_filename, content, file.content_type or "video/mp4")
    saved_video_path = UPLOADS_DIR / saved_filename

    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": analysis_id,
        "title": title.strip() or (file.filename or "Untitled Reel"),
        "content_type": "reel",
        "status": "processing",
        "brand_name": brand_name,
        "industry": industry,
        "target_audience": target_audience,
        "content_objective": content_objective,
        "language": language,
        "media_url": media_url,
        "created_at": now,
        "updated_at": now,
    }
    save_analysis(record)

    try:
        provider = _get_ai_provider()
        with tempfile.TemporaryDirectory() as tmp_dir:
            mp3_path, audio_metrics = extract_audio_and_metrics(str(saved_video_path), tmp_dir)
            video_data = extract_timestamped_frames(str(saved_video_path))
            context = {
                "brand_name": brand_name,
                "industry": industry,
                "target_audience": target_audience,
                "content_objective": content_objective,
                "language": language,
            }
            if provider == "gemini":
                transcript = transcribe_audio_with_gemini(mp3_path, language_hint=language)
                report, usage_meta = analyze_reel_with_gemini(
                    context=context,
                    video_meta=video_data,
                    audio_metrics=audio_metrics,
                    transcript=transcript,
                    frames=video_data["frames"],
                    mp3_path=mp3_path,
                )
            else:
                transcript = transcribe_audio(mp3_path, language_hint=language)
                report, usage_meta = analyze_reel_with_openai(
                    context=context,
                    video_meta=video_data,
                    audio_metrics=audio_metrics,
                    transcript=transcript,
                    frames=video_data["frames"],
                )

        record.update(
            {
                "status": "completed",
                "duration_seconds": video_data["duration_seconds"],
                "resolution": video_data["resolution"],
                "fps": video_data["fps"],
                "audio_metrics": audio_metrics,
                "transcript": transcript,
                "extracted_frames_count": len(video_data["frames"]),
                "frame_timestamps": [
                    {"timestamp_seconds": f["timestamp_seconds"], "reason": f["reason"]}
                    for f in video_data["frames"]
                ],
                "overall_score": report.overall_score,
                "report": report.model_dump(),
                **usage_meta,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        return record

    except Exception as exc:
        record.update(
            {
                "status": "failed",
                "error_message": str(exc),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}")


@app.post("/api/analyses/images")
async def api_analyze_images(
    files: List[UploadFile] = File(...),
    content_type: str = Form("static_post"),
    title: str = Form("Untitled Visual Post"),
    brand_name: str = Form(...),
    industry: str = Form(...),
    target_audience: str = Form(...),
    content_objective: str = Form(...),
    language: str = Form("English"),
    caption_text: str = Form(""),
):
    if content_type not in {"static_post", "carousel"}:
        raise HTTPException(status_code=400, detail="content_type must be 'static_post' or 'carousel'")
    if not files:
        raise HTTPException(status_code=400, detail="At least one image is required.")

    images: List[Tuple[str, bytes]] = []
    first_media_url = ""
    analysis_id = str(uuid.uuid4())
    for idx, f in enumerate(files):
        ext = Path(f.filename or "").suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTS:
            raise HTTPException(status_code=400, detail=f"Unsupported image format '{ext}'.")
        raw = await f.read()
        if not raw:
            raise HTTPException(status_code=400, detail="Uploaded image is empty.")
        mime = f.content_type or "image/jpeg"
        url = upload_media_bytes(f"{analysis_id}_{idx}{ext}", raw, mime)
        if idx == 0:
            first_media_url = url
        images.append((mime, raw))

    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": analysis_id,
        "title": title.strip() or "Untitled Visual Post",
        "content_type": content_type,
        "status": "processing",
        "brand_name": brand_name,
        "industry": industry,
        "target_audience": target_audience,
        "content_objective": content_objective,
        "language": language,
        "media_url": first_media_url,
        "created_at": now,
        "updated_at": now,
    }
    save_analysis(record)

    try:
        context = {
            "brand_name": brand_name,
            "industry": industry,
            "target_audience": target_audience,
            "content_objective": content_objective,
            "language": language,
        }
        if _get_ai_provider() == "gemini":
            report, usage_meta = analyze_images_with_gemini(content_type, context, images, caption_text)
        else:
            report, usage_meta = analyze_images_with_openai(content_type, context, images, caption_text)
        record.update(
            {
                "status": "completed",
                "overall_score": report.overall_score,
                "report": report.model_dump(),
                **usage_meta,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        return record
    except Exception as exc:
        record.update(
            {
                "status": "failed",
                "error_message": str(exc),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}")


@app.post("/api/analyses/text")
def api_analyze_text(payload: TextAnalysisRequest):
    analysis_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": analysis_id,
        "title": payload.title.strip() or f"Untitled {payload.content_type.title()}",
        "content_type": payload.content_type,
        "status": "processing",
        "brand_name": payload.brand_name,
        "industry": payload.industry,
        "target_audience": payload.target_audience,
        "content_objective": payload.content_objective,
        "language": payload.language,
        "created_at": now,
        "updated_at": now,
    }
    save_analysis(record)

    try:
        context = {
            "brand_name": payload.brand_name,
            "industry": payload.industry,
            "target_audience": payload.target_audience,
            "content_objective": payload.content_objective,
            "language": payload.language,
        }
        if _get_ai_provider() == "gemini":
            report, usage_meta = analyze_text_with_gemini(
                payload.content_type, context, payload.text_content
            )
        else:
            report, usage_meta = analyze_text_with_openai(
                payload.content_type, context, payload.text_content
            )
        record.update(
            {
                "status": "completed",
                "overall_score": report.overall_score,
                "report": report.model_dump(),
                **usage_meta,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        return record
    except Exception as exc:
        record.update(
            {
                "status": "failed",
                "error_message": str(exc),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        save_analysis(record)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}")


@app.get("/api/brands")
def api_list_brands():
    return {"items": list_brands()}


@app.post("/api/brands")
def api_create_brand(payload: BrandProfileCreate):
    return create_brand(payload.model_dump())


@app.delete("/api/brands/{brand_id}")
def api_delete_brand(brand_id: str):
    if not delete_brand(brand_id):
        raise HTTPException(status_code=404, detail="Brand profile not found")
    return {"deleted": True}
