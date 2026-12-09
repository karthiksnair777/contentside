-- Contentside Supabase PostgreSQL Schema

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Brand Profiles
create table if not exists public.brand_profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  industry text not null,
  target_audience text not null,
  tone_of_voice text,
  primary_language text default 'English',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Content Analyses
create table if not exists public.analyses (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  brand_profile_id uuid references public.brand_profiles(id) on delete set null,
  title text not null,
  content_type text not null check (content_type in ('reel', 'static_post', 'carousel', 'script', 'caption')),
  status text not null default 'processing' check (status in ('queued', 'processing', 'completed', 'failed')),
  
  -- Marketing Context
  brand_name text not null,
  industry text not null,
  target_audience text not null,
  content_objective text not null,
  language text not null,

  -- Media & Transcript
  media_url text,
  duration_seconds numeric,
  transcript jsonb,
  audio_metrics jsonb,
  extracted_frames jsonb,

  -- Structured AI Report
  overall_score integer check (overall_score >= 0 and overall_score <= 100),
  report jsonb,
  error_message text,

  -- Usage & Cost
  model_used text,
  input_tokens integer default 0,
  output_tokens integer default 0,
  estimated_cost_usd numeric(10, 6) default 0,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. API Usage Logs
create table if not exists public.api_usage_logs (
  id uuid primary key default uuid_generate_v4(),
  analysis_id uuid references public.analyses(id) on delete cascade,
  endpoint text not null,
  model text not null,
  input_tokens integer default 0,
  output_tokens integer default 0,
  estimated_cost_usd numeric(10, 6) default 0,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_analyses_user_id on public.analyses(user_id);
create index if not exists idx_analyses_created_at on public.analyses(created_at desc);
create index if not exists idx_brand_profiles_user_id on public.brand_profiles(user_id);
