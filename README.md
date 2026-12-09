# Contentside — AI Instagram Content Intelligence Platform

**Contentside** analyzes Instagram Reels, static posts, carousels, scripts, and captions across 14 marketing, creative, editing, and conversion modules, clearly separating observed evidence from AI inferences.

## Architecture & Stack
- **Frontend & API Layer**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide icons (`frontend/`)
- **Backend-as-a-Service**: **InsForge** (`@insforge/sdk`) — PostgreSQL database, S3-compatible media storage (`contentside-media`), and RLS ([docs/INSFORGE_SCHEMA.sql](docs/INSFORGE_SCHEMA.sql))
- **AI Engine**: Gemini API (`@google/genai`, `gemini-3.5-flash`) with native multimodal video/audio/image inspection, timestamped transcription, and structured JSON outputs
- **Optional Python Worker (`backend/`)**: FastAPI + FFmpeg + OpenCV microservice for local/Docker frame & RMS extraction

## Documentation
- [Product Requirements](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [InsForge PostgreSQL Schema](docs/INSFORGE_SCHEMA.sql)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)

## Quick Start (InsForge + Vercel)

### 1. Provision InsForge Backend
```bash
insforge login
insforge create --name contentside   # or `insforge link`
insforge db import docs/INSFORGE_SCHEMA.sql
insforge storage create-bucket contentside-media --public
insforge metadata                    # copy your baseUrl, apiKey, and anonKey
```

### 2. Run Frontend Locally
```bash
cd frontend
npm install
cp .env.example .env.local
# Fill INSFORGE_BASE_URL, INSFORGE_API_KEY, INSFORGE_ANON_KEY,
# NEXT_PUBLIC_INSFORGE_URL, NEXT_PUBLIC_INSFORGE_ANON_KEY, and GEMINI_API_KEY
npm run dev
```

### 3. Deploy on Vercel (`frontend/` root directory)
Add these Environment Variables in **Vercel Project Settings**:
- `INSFORGE_BASE_URL`
- `INSFORGE_API_KEY`
- `INSFORGE_ANON_KEY`
- `INSFORGE_STORAGE_BUCKET=contentside-media`
- `NEXT_PUBLIC_INSFORGE_URL`
- `NEXT_PUBLIC_INSFORGE_ANON_KEY`
- `GEMINI_API_KEY`
- `GEMINI_ANALYSIS_MODEL=gemini-3.5-flash`
