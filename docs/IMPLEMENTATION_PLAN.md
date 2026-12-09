# Contentside — Implementation Plan

## Phase 1: Foundation & Documentation (Current)
- [x] Inspect workspace and environment
- [x] Create PRD, Architecture, Database Schema, and Implementation Plan

## Phase 2: FastAPI Backend & Video Pipeline (`backend/`)
- Set up Python virtual environment with `fastapi`, `uvicorn`, `openai`, `pydantic`, `opencv-python-headless`, `imageio-ffmpeg`, `python-multipart`, `python-dotenv`, `tenacity`, `supabase`.
- Implement `.env.example` with configurable `OPENAI_API_KEY`, `OPENAI_ANALYSIS_MODEL`, `OPENAI_TRANSCRIPTION_MODEL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- Build `video_processor.py`:
  - FFmpeg audio extraction + OpenCV frame extraction (dense 0–3s frames, scene-transition frames, interval frames).
  - Audio measurements (duration, RMS energy, silence ratio).
- Build `openai_service.py`:
  - Official `OpenAI` SDK.
  - Audio Transcription API call with language hints (Malayalam, Kannada, Hindi, English, mixed).
  - Responses API call with vision + Structured Outputs (`Pydantic` schema for all 14 modules, timestamped issues, 5 hooks, 5 CTAs, rewritten script, optimized caption, editing instructions, cover design suggestions).
  - Retry logic & token/cost tracking.
- Build `storage.py` (Supabase persistence + local JSON/file fallback for seamless local testing).
- Build `main.py` FastAPI endpoints (`/api/health`, `/api/analyses`, `/api/analyses/{id}`, `/api/brands`, `/api/media/{filename}`).

## Phase 3: Next.js Frontend & Dashboard UI (`frontend/`)
- Initialize Next.js (App Router, TypeScript, Tailwind CSS) + shadcn/ui-style components + Lucide icons + Dark/Light theme toggle.
- Build all 7 pages:
  - Overview (`/`)
  - New Analysis (`/analyze`)
  - Analysis Results (`/analyses/[id]`) with interactive video player, clickable timestamp-linked issue markers, 14-module scores, evidence vs. inference badges, hooks/CTAs/script/caption tabs
  - Content Library (`/library`)
  - Compare Content (`/compare`)
  - Brand Profiles (`/brands`)
  - Settings (`/settings`)

## Phase 4: End-to-End Verification
- Generate/use a real sample `.mp4` video with speech/audio and visual changes.
- Run the backend and frontend, execute a real Reel analysis, and verify structured output, timestamps, and UI rendering.
