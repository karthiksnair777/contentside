# Contentside — AI Instagram Content Intelligence Platform

**Contentside** analyzes Instagram Reels, static posts, carousels, scripts, and captions across 14 marketing, creative, editing, and conversion modules, clearly separating observed evidence from AI inferences.

## Architecture & Stack
- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide icons (`frontend/`)
- **Backend**: Python FastAPI, FFmpeg (`imageio-ffmpeg`), OpenCV (`backend/`)
- **AI Engine**: Configurable via `AI_PROVIDER` (`gemini` via `google-genai` or `openai` via `openai` SDK) with structured JSON outputs and audio transcription
- **Database & Storage**: Supabase schema in [docs/DATABASE_SCHEMA.sql](docs/DATABASE_SCHEMA.sql) with automatic local JSON/file fallback when Supabase credentials are unset

## Documentation
- [Product Requirements](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.sql)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)

## Quick Start

### 1. Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Set AI_PROVIDER and your GEMINI_API_KEY (or OPENAI_API_KEY) in backend/.env
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Deploying to Production (Vercel + Render)
1. **Backend (Render / Railway / Docker)**:
   - Deploy `backend/` using the included [render.yaml](render.yaml) or [backend/Dockerfile](backend/Dockerfile).
   - Set `GEMINI_API_KEY` (or `OPENAI_API_KEY` with `AI_PROVIDER=openai`) and `CORS_ORIGINS=https://contentside.vercel.app,http://localhost:3000`.
2. **Frontend (Vercel)**:
   - Set Root Directory to `frontend`.
   - Add environment variable `NEXT_PUBLIC_API_URL=https://<your-deployed-backend-url>` and redeploy.
