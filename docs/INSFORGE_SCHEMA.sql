-- Contentside InsForge PostgreSQL Schema
-- Run via: insforge db import docs/INSFORGE_SCHEMA.sql
-- Also create public storage bucket: insforge storage create-bucket contentside-media --public

create extension if not exists "pgcrypto";

-- 1. Brand Profiles
create table if not exists public.brand_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null,
  target_audience text not null,
  tone_of_voice text default '',
  primary_language text not null default 'English',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Content Analyses
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  brand_profile_id uuid references public.brand_profiles(id) on delete set null,
  title text not null,
  content_type text not null check (content_type in ('reel', 'static_post', 'carousel', 'script', 'caption')),
  status text not null default 'processing' check (status in ('queued', 'processing', 'completed', 'failed')),

  -- Marketing Context
  brand_name text not null,
  industry text not null,
  target_audience text not null,
  content_objective text not null,
  language text not null default 'English',

  -- Media & Transcript
  media_url text,
  media_key text,
  duration_seconds numeric,
  resolution text,
  fps numeric,
  transcript jsonb,
  audio_metrics jsonb,
  frame_timestamps jsonb,

  -- Structured AI Report
  overall_score integer check (overall_score >= 0 and overall_score <= 100),
  report jsonb,
  error_message text,

  -- Usage & Cost
  model_used text,
  input_tokens integer default 0,
  output_tokens integer default 0,
  estimated_cost_usd numeric(10, 6) default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. API Usage Logs
create table if not exists public.api_usage_logs (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid references public.analyses(id) on delete cascade,
  endpoint text not null,
  model text not null,
  input_tokens integer default 0,
  output_tokens integer default 0,
  estimated_cost_usd numeric(10, 6) default 0,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_analyses_created_at on public.analyses(created_at desc);
create index if not exists idx_brand_profiles_created_at on public.brand_profiles(created_at desc);

-- Enable RLS (Admin server client bypasses RLS; allow read/write for Phase 1 public client if needed)
alter table public.brand_profiles enable row level security;
alter table public.analyses enable row level security;
alter table public.api_usage_logs enable row level security;

drop policy if exists "Allow all brand_profiles" on public.brand_profiles;
create policy "Allow all brand_profiles" on public.brand_profiles for all using (true) with check (true);

drop policy if exists "Allow all analyses" on public.analyses;
create policy "Allow all analyses" on public.analyses for all using (true) with check (true);

drop policy if exists "Allow all api_usage_logs" on public.api_usage_logs;
create policy "Allow all api_usage_logs" on public.api_usage_logs for all using (true) with check (true);
