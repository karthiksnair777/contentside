# Contentside — System Architecture

## 1. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                     Next.js 15 + TypeScript                      │
│              Tailwind CSS + shadcn/ui (Dark & Light)             │
│  Overview | New Analysis | Results | Library | Compare | Brands  │
└───────────────────────────────┬──────────────────────────────────┘
                                │ REST / JSON (fetch)
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│                     Python FastAPI Backend                       │
│  - Upload validation & local/Supabase storage                    │
│  - FFmpeg + OpenCV video/audio extraction                        │
│  - OpenAI Audio Transcription API (whisper-1 / gpt-4o-transcribe)│
│  - OpenAI Responses API (vision + Structured Outputs)            │
│  - Retry logic, cost calculation, schema validation              │
└──────────┬───────────────────────────────────────┬───────────────┘
           │                                       │
           ▼                                       ▼
┌─────────────────────┐                 ┌──────────────────────────┐
│   OpenAI Platform   │                 │        Supabase          │
│ - Responses API     │                 │ - PostgreSQL (Analyses,  │
│ - Audio API         │                 │   Brands, Usage Logs)    │
└─────────────────────┘                 │ - Auth & Storage         │
                                        └──────────────────────────┘
```

## 2. Video Processing Pipeline (Reel Analysis)
1. **Upload & Validation**: Validate file extension (`.mp4`, `.mov`, `.webm`), size, and MIME type.
2. **Metadata & Audio Extraction (FFmpeg + OpenCV)**:
   - Extract video duration, resolution, FPS, and scene-change timestamps.
   - Extract audio track (`.mp3` / `.wav`) and compute basic audio measurements (RMS loudness, silence ratio).
   - Capture **dense frames in the opening 3 seconds** (e.g., 0.0s, 0.5s, 1.0s, 1.5s, 2.0s, 2.5s, 3.0s).
   - Capture **scene-transition frames** and **periodic interval frames** across the rest of the video (capped to stay within token/cost budgets).
3. **Audio Transcription (OpenAI Audio API)**:
   - Transcribe audio with timestamped segments.
   - Support Malayalam, Kannada, Hindi, English, and mixed-language dialogue.
4. **Multimodal Analysis (OpenAI Responses API)**:
   - Send system strategist prompt + marketing context + transcript + audio measurements + base64-encoded timestamped frames.
   - Enforce **Structured Outputs** (`text.format` JSON schema / Pydantic `responses.parse`) matching the 14-module report schema.
   - Retry transient API/network errors with exponential backoff.
5. **Cost & Usage Tracking**:
   - Record input/output tokens and estimated USD cost per analysis.
6. **Persistence**:
   - Store in Supabase (or local SQLite/JSON fallback when Supabase env vars are not yet configured, so local dev works out of the box).
