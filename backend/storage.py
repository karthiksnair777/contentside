import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DATA_DIR = Path(__file__).parent / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
ANALYSES_FILE = DATA_DIR / "analyses.json"
BRANDS_FILE = DATA_DIR / "brands.json"

DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        return None
    from supabase import create_client
    return create_client(url, key)


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def upload_media_bytes(filename: str, content: bytes, content_type: str = "video/mp4") -> str:
    """Store media locally and optionally mirror to Supabase Storage if configured."""
    safe_name = Path(filename).name
    local_path = UPLOADS_DIR / safe_name
    local_path.write_bytes(content)

    sb = _get_supabase()
    if sb:
        try:
            sb.storage.from_("contentside-media").upload(
                path=safe_name,
                file=content,
                file_options={"content-type": content_type, "upsert": "true"},
            )
            return sb.storage.from_("contentside-media").get_public_url(safe_name)
        except Exception:
            pass
    return f"/api/media/{safe_name}"


def list_analyses() -> List[Dict[str, Any]]:
    sb = _get_supabase()
    if sb:
        try:
            res = sb.table("analyses").select("*").order("created_at", desc=True).execute()
            if res.data is not None:
                return res.data
        except Exception:
            pass
    items = _read_json(ANALYSES_FILE, [])
    return sorted(items, key=lambda x: x.get("created_at", ""), reverse=True)


def get_analysis(analysis_id: str) -> Optional[Dict[str, Any]]:
    sb = _get_supabase()
    if sb:
        try:
            res = sb.table("analyses").select("*").eq("id", analysis_id).limit(1).execute()
            if res.data:
                return res.data[0]
        except Exception:
            pass
    for item in _read_json(ANALYSES_FILE, []):
        if item.get("id") == analysis_id:
            return item
    return None


def save_analysis(record: Dict[str, Any]) -> Dict[str, Any]:
    sb = _get_supabase()
    if sb:
        try:
            sb_record = {
                "id": record["id"],
                "title": record.get("title"),
                "content_type": record.get("content_type"),
                "status": record.get("status"),
                "brand_name": record.get("brand_name"),
                "industry": record.get("industry"),
                "target_audience": record.get("target_audience"),
                "content_objective": record.get("content_objective"),
                "language": record.get("language"),
                "media_url": record.get("media_url"),
                "duration_seconds": record.get("duration_seconds"),
                "transcript": record.get("transcript"),
                "audio_metrics": record.get("audio_metrics"),
                "extracted_frames": record.get("frame_timestamps"),
                "overall_score": record.get("overall_score"),
                "report": record.get("report"),
                "error_message": record.get("error_message"),
                "model_used": record.get("model_used"),
                "input_tokens": record.get("input_tokens", 0),
                "output_tokens": record.get("output_tokens", 0),
                "estimated_cost_usd": record.get("estimated_cost_usd", 0),
            }
            sb.table("analyses").upsert(sb_record).execute()
            if record.get("status") == "completed":
                sb.table("api_usage_logs").insert(
                    {
                        "analysis_id": record["id"],
                        "endpoint": "/api/analyses",
                        "model": record.get("model_used") or "unknown",
                        "input_tokens": record.get("input_tokens", 0),
                        "output_tokens": record.get("output_tokens", 0),
                        "estimated_cost_usd": record.get("estimated_cost_usd", 0),
                    }
                ).execute()
        except Exception:
            pass

    items = _read_json(ANALYSES_FILE, [])
    idx = next((i for i, x in enumerate(items) if x.get("id") == record.get("id")), None)
    if idx is not None:
        items[idx] = record
    else:
        items.append(record)
    _write_json(ANALYSES_FILE, items)
    return record


def delete_analysis(analysis_id: str) -> bool:
    sb = _get_supabase()
    if sb:
        try:
            sb.table("analyses").delete().eq("id", analysis_id).execute()
        except Exception:
            pass
    items = _read_json(ANALYSES_FILE, [])
    new_items = [x for x in items if x.get("id") != analysis_id]
    if len(new_items) == len(items):
        return False
    _write_json(ANALYSES_FILE, new_items)
    return True


def list_brands() -> List[Dict[str, Any]]:
    sb = _get_supabase()
    if sb:
        try:
            res = sb.table("brand_profiles").select("*").order("created_at", desc=True).execute()
            if res.data is not None:
                return res.data
        except Exception:
            pass
    return _read_json(BRANDS_FILE, [])


def create_brand(payload: Dict[str, Any]) -> Dict[str, Any]:
    record = {
        "id": str(uuid.uuid4()),
        **payload,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    sb = _get_supabase()
    if sb:
        try:
            sb.table("brand_profiles").insert(record).execute()
        except Exception:
            pass
    brands = _read_json(BRANDS_FILE, [])
    brands.append(record)
    _write_json(BRANDS_FILE, brands)
    return record


def delete_brand(brand_id: str) -> bool:
    sb = _get_supabase()
    if sb:
        try:
            sb.table("brand_profiles").delete().eq("id", brand_id).execute()
        except Exception:
            pass
    brands = _read_json(BRANDS_FILE, [])
    new_brands = [b for b in brands if b.get("id") != brand_id]
    if len(new_brands) == len(brands):
        return False
    _write_json(BRANDS_FILE, new_brands)
    return True
