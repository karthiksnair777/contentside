# Contentside — Product Requirements Document (PRD)

## 1. Product Vision
**Contentside** is an AI-powered Instagram content intelligence platform that acts as a senior social media strategist, video editor, creative director, and conversion specialist. It analyzes Instagram Reels, static posts, carousels, scripts, and captions to identify weaknesses, explain *why* they matter, and provide *specific, timestamped, evidence-backed* improvements.

## 2. Core Principles
- **Exclusive AI Engine**: OpenAI API only (Responses API with vision & Structured Outputs + Audio Transcription API). No Gemini API.
- **Evidence vs. Inference**: Every report clearly separates **observed evidence** (exact dialogue, timestamps, visual frames, audio metrics) from **AI inferences** (retention predictions, audience psychology, conversion potential).
- **No Generic Advice / No Fabricated Metrics**: Recommendations must reference actual dialogue, timestamps, frames, and marketing context. Never fabricate performance metrics or guarantee virality.
- **Multilingual Support**: Native support for **Malayalam, Kannada, Hindi, and English**, including mixed-language (code-switched) dialogue.

## 3. Target Users
- Social media strategists & content agencies
- D2C / SaaS brand marketing teams
- Solo creators & video editors

## 4. Content Inputs & Context
- **Formats**: Instagram Reels (MP4/MOV), Static Posts, Carousels, Scripts, Captions.
- **Marketing Context**: Brand name, Industry, Target Audience, Content Objective (e.g., Awareness, Engagement, Lead Gen, Sales), Language(s).

## 5. 14 AI Analysis Modules
1. Hook strength and scroll-stopping potential
2. Storytelling and script quality
3. Visual composition and creative quality
4. Editing style, pacing and transitions
5. Typography and subtitle readability
6. Audio and voice delivery
7. Potential audience retention issues
8. CTA effectiveness
9. Emotional appeal
10. Audience relevance
11. Shareability and save potential
12. Instagram SEO
13. Brand consistency
14. Conversion potential

## 6. Structured Analysis Output
- Overall content quality score (0–100)
- Individual category scores (all 14 modules, 0–100, with observed evidence & AI inferences)
- Content strengths
- Critical weaknesses
- Timestamp-specific issues (linked to video player)
- Prioritised improvement recommendations (What is wrong, Why it matters, How to fix it)
- 5 alternative hooks
- 5 alternative CTAs
- Rewritten script
- Optimised Instagram caption
- Editing instructions
- Cover design suggestions
- Token usage & estimated API cost tracking

## 7. User Interface
Premium, minimal SaaS dashboard with **Dark & Light themes**:
- **Overview**: KPI summary, recent analyses, average scores, quick actions
- **New Analysis**: Drag-and-drop Reel/media upload, context form (Brand, Industry, Audience, Objective, Language), real-time processing state
- **Analysis Results**: Interactive video player with timestamp-linked issue markers, overall & 14-module scores, evidence/inference badges, hooks/CTAs/script/caption tabs
- **Content Library**: Searchable/filterable archive of past analyses
- **Compare Content**: Side-by-side comparison of two analyses
- **Brand Profiles**: Reusable brand/audience/tone presets
- **Settings**: Theme, default language, API/model configuration status

## 8. Out of Scope (Phase 1)
- Billing & subscriptions
- Instagram account OAuth / Graph API integration
