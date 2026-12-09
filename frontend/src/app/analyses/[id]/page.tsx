"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  Film,
  Layers,
  ListChecks,
  Mic,
  Palette,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { API_BASE_URL, AnalysisRecord, fetchAnalysis } from "@/lib/api";
import { CopyButton, ScoreRing, getScoreTone } from "@/components/ScoreBadge";

function formatTime(sec: number) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export default function AnalysisResultsPage() {
  const params = useParams<{ id: string }>();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [data, setData] = useState<AnalysisRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [moduleSort, setModuleSort] = useState<"default" | "lowest">("default");
  const [moduleFilter, setModuleFilter] = useState<"all" | "attention">("all");
  const [highlightedModule, setHighlightedModule] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    "modules" | "priorities" | "hooks" | "script" | "editing" | "transcript"
  >("modules");

  useEffect(() => {
    if (!params?.id) return;
    fetchAnalysis(params.id)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [params?.id]);

  const seekTo = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, seconds);
      videoRef.current.play().catch(() => {});
    }
  };

  const resolveMediaUrl = (url?: string) => {
    if (!url) return "";
    return url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
  };

  const report = data?.report;
  const duration = data?.duration_seconds || 0;

  const sortedModules = useMemo(() => {
    if (!report) return [];
    let list = [...report.module_scores];
    if (moduleFilter === "attention") {
      list = list.filter((m) => m.score < 70);
    }
    if (moduleSort === "lowest") {
      list.sort((a, b) => a.score - b.score);
    }
    return list;
  }, [report, moduleSort, moduleFilter]);

  const strongestAndWeakest = useMemo(() => {
    if (!report || report.module_scores.length === 0) return null;
    const sorted = [...report.module_scores].sort((a, b) => b.score - a.score);
    return {
      strongest: sorted[0],
      weakest: sorted[sorted.length - 1],
    };
  }, [report]);

  const filteredIssues = useMemo(() => {
    if (!report) return [];
    if (severityFilter === "all") return report.timestamp_issues;
    return report.timestamp_issues.filter((i) => i.severity === severityFilter);
  }, [report, severityFilter]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-12 space-y-4">
        <div className="h-8 w-64 rounded-lg bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
        <div className="h-44 rounded-2xl bg-zinc-200 dark:bg-zinc-800/60 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-96 rounded-2xl bg-zinc-200 dark:bg-zinc-800/60 animate-pulse" />
          <div className="lg:col-span-7 h-96 rounded-2xl bg-zinc-200 dark:bg-zinc-800/60 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto p-12 text-center space-y-3">
        <div className="text-sm text-rose-500 font-medium">Analysis not found.</div>
        <Link
          href="/library"
          className="inline-flex items-center gap-1.5 text-xs text-indigo-500 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Content Library
        </Link>
      </div>
    );
  }

  const overallTone = getScoreTone(data.overall_score ?? 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-3">
        <Link
          href="/library"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Content Library
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="uppercase font-semibold px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                {data.content_type.replace("_", " ")}
              </span>
              <span className="font-medium text-zinc-700 dark:text-zinc-200">
                {data.brand_name}
              </span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-500">{data.industry}</span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-500">{data.content_objective}</span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-500">{data.language}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              {data.title}
            </h1>
          </div>

          {data.model_used && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 font-mono">
                {data.model_used}
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 tabular-nums">
                {(data.input_tokens || 0).toLocaleString()} in /{" "}
                {(data.output_tokens || 0).toLocaleString()} out
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 tabular-nums font-medium text-zinc-700 dark:text-zinc-200">
                ${(data.estimated_cost_usd || 0).toFixed(4)}
              </span>
            </div>
          )}
        </div>
      </div>

      {data.status === "failed" && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-sm">
          Analysis failed: {data.error_message}
        </div>
      )}

      {/* Executive Scorecard Hero */}
      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-5 flex flex-col justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-5">
              <ScoreRing score={report.overall_score} size={98} strokeWidth={8} />
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Overall Content Score
                </div>
                <div
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${overallTone.bg} ${overallTone.text}`}
                >
                  {overallTone.label} Performance Readiness
                </div>
                <p className="text-xs text-zinc-500">
                  Evaluated across 14 evidence-backed strategy & creative modules.
                </p>
              </div>
            </div>

            {strongestAndWeakest && (
              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <div className="p-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/15">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                    <TrendingUp className="h-3 w-3" /> Strongest
                  </div>
                  <div className="text-xs font-medium mt-1 line-clamp-1">
                    {strongestAndWeakest.strongest.module_name}
                  </div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {strongestAndWeakest.strongest.score}/100
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-500/8 border border-rose-500/15">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-rose-600 dark:text-rose-400">
                    <TrendingDown className="h-3 w-3" /> Bottleneck
                  </div>
                  <div className="text-xs font-medium mt-1 line-clamp-1">
                    {strongestAndWeakest.weakest.module_name}
                  </div>
                  <div className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {strongestAndWeakest.weakest.score}/100
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-500">
              <Sparkles className="h-3.5 w-3.5" /> Executive Verdict
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {report.executive_summary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-xl bg-emerald-500/6 border border-emerald-500/20 space-y-2">
                <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> KEY STRENGTHS
                </div>
                <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {report.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-500/6 border border-rose-500/20 space-y-2">
                <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> CRITICAL WEAKNESSES
                </div>
                <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {report.critical_weaknesses.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Media Studio + Timestamp-Linked Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-4 space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200 font-semibold">
              <Film className="h-3.5 w-3.5 text-indigo-500" /> Media Studio
            </span>
            <span className="font-mono text-[11px]">
              {duration ? `${duration}s` : ""}{" "}
              {data.resolution ? `· ${data.resolution}` : ""}{" "}
              {data.fps ? `· ${data.fps}fps` : ""}
            </span>
          </div>

          {data.media_url ? (
            data.content_type === "reel" ? (
              <>
                <div className="rounded-xl overflow-hidden bg-black border border-zinc-800">
                  <video
                    ref={videoRef}
                    src={resolveMediaUrl(data.media_url)}
                    controls
                    onTimeUpdate={(e) =>
                      setCurrentTime(e.currentTarget.currentTime)
                    }
                    className="w-full max-h-[400px] object-contain mx-auto"
                  />
                </div>

                {/* Quick Scrub Controls */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime - 3)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3 w-3" /> -3s
                    </button>
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime + 3)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      +3s <RotateCw className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="font-mono text-xs text-zinc-500 tabular-nums">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>
                </div>

                {/* Interactive Timeline with Issue Markers */}
                {duration > 0 && report && report.timestamp_issues.length > 0 && (
                  <div className="space-y-1.5 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
                    <div className="flex justify-between text-[11px] font-medium text-zinc-500">
                      <span>Issue Markers (click dot to jump)</span>
                      <span>{report.timestamp_issues.length} markers</span>
                    </div>
                    <div className="relative h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-indigo-500/45 transition-all"
                        style={{
                          width: `${Math.min(100, (currentTime / duration) * 100)}%`,
                        }}
                      />
                      {report.timestamp_issues.map((issue, i) => {
                        const pct = Math.min(
                          97,
                          Math.max(3, (issue.timestamp_seconds / duration) * 100)
                        );
                        return (
                          <button
                            key={i}
                            type="button"
                            title={`${issue.timestamp_label} (${issue.severity}) — ${issue.category}`}
                            onClick={() => seekTo(issue.timestamp_seconds)}
                            style={{ left: `${pct}%` }}
                            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full border-2 border-white dark:border-zinc-900 shadow-sm hover:scale-125 transition-transform ${
                              issue.severity === "critical"
                                ? "bg-rose-500"
                                : issue.severity === "high"
                                ? "bg-amber-500"
                                : issue.severity === "medium"
                                ? "bg-indigo-500"
                                : "bg-zinc-400"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={resolveMediaUrl(data.media_url)}
                alt={data.title}
                className="w-full rounded-xl max-h-[420px] object-contain bg-zinc-950"
              />
            )
          ) : (
            <div className="h-48 flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 rounded-xl text-xs text-zinc-500">
              Text-only submission
            </div>
          )}

          {data.audio_metrics && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs">
              <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/40">
                <div className="text-[10px] text-zinc-500 uppercase">Audio RMS</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {data.audio_metrics.rms_db !== null
                    ? `${data.audio_metrics.rms_db} dB`
                    : "N/A"}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/40">
                <div className="text-[10px] text-zinc-500 uppercase">Silence</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {data.audio_metrics.silence_ratio !== null
                    ? `${Math.round(data.audio_metrics.silence_ratio * 100)}%`
                    : "N/A"}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/40">
                <div className="text-[10px] text-zinc-500 uppercase">Frames</div>
                <div className="font-semibold tabular-nums mt-0.5">
                  {data.frame_timestamps?.length ?? "—"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Timestamp-Linked Issues Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-500" />
              Timestamp-Linked Issues
              <span className="text-xs font-normal text-zinc-500">
                ({filteredIssues.length})
              </span>
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {["all", "critical", "high", "medium", "low"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                    severityFilter === sev
                      ? "bg-indigo-600 text-white"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredIssues.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                No issues match this severity filter.
              </div>
            ) : (
              filteredIssues.map((issue, idx) => {
                const isActive =
                  data.content_type === "reel" &&
                  Math.abs(currentTime - issue.timestamp_seconds) <= 1.25;
                return (
                  <div
                    key={idx}
                    onClick={() => seekTo(issue.timestamp_seconds)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        seekTo(issue.timestamp_seconds);
                      }
                    }}
                    className={`cursor-pointer p-4 rounded-xl border transition-all space-y-2.5 ${
                      isActive
                        ? "border-indigo-500 bg-indigo-500/8 ring-1 ring-indigo-500/30"
                        : "border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/50 bg-zinc-50/50 dark:bg-zinc-950/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                          <Play className="h-2.5 w-2.5 fill-current" />
                          {issue.timestamp_label}
                        </span>
                        <span className="text-xs font-medium text-zinc-500">
                          {issue.category}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          issue.severity === "critical"
                            ? "bg-rose-500/15 text-rose-500"
                            : issue.severity === "high"
                            ? "bg-amber-500/15 text-amber-500"
                            : issue.severity === "medium"
                            ? "bg-indigo-500/15 text-indigo-500"
                            : "bg-zinc-500/15 text-zinc-400"
                        }`}
                      >
                        {issue.severity}
                      </span>
                    </div>

                    <div className="text-sm font-semibold leading-snug">
                      {issue.what_is_wrong}
                    </div>

                    <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        Why it matters:{" "}
                      </span>
                      {issue.why_it_matters}
                    </div>

                    <div className="p-2.5 rounded-lg bg-emerald-500/8 border border-emerald-500/15 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                      <span className="font-semibold">How to fix: </span>
                      {issue.how_to_fix}
                    </div>

                    <div className="text-[11px] text-zinc-500 font-mono bg-zinc-100 dark:bg-zinc-900 px-2.5 py-1.5 rounded-md">
                      Observed: {issue.evidence_reference}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 14-Module Scorecard Heatmap Bar Matrix */}
      {report && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-500" />
              14-Module Scorecard Overview
            </h2>
            <span className="text-xs text-zinc-500">
              Click any bar to inspect evidence & inferences
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {report.module_scores.map((m, idx) => {
              const tone = getScoreTone(m.score);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveTab("modules");
                    setModuleFilter("all");
                    setHighlightedModule(m.module_name);
                  }}
                  className="text-left p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/50 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-sm font-bold tabular-nums ${tone.text}`}>
                      {m.score}
                    </span>
                    <span className="text-[10px] text-zinc-400">#{idx + 1}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${tone.bar}`}
                      style={{ width: `${m.score}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-medium leading-tight line-clamp-2 text-zinc-600 dark:text-zinc-300">
                    {m.module_name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Tabs */}
      {report && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 w-fit">
            {[
              { id: "modules", label: "14 Modules" },
              { id: "priorities", label: `Action Plan (${report.prioritized_recommendations.length})` },
              { id: "hooks", label: "5 Hooks & 5 CTAs" },
              { id: "script", label: "Script & Caption" },
              { id: "editing", label: "Editing & Cover" },
              { id: "transcript", label: "Synced Transcript" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all ${
                  activeTab === t.id
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "modules" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModuleFilter("all")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      moduleFilter === "all"
                        ? "bg-indigo-600 text-white"
                        : "border border-zinc-200 dark:border-zinc-800 text-zinc-500"
                    }`}
                  >
                    All 14 Modules
                  </button>
                  <button
                    type="button"
                    onClick={() => setModuleFilter("attention")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                      moduleFilter === "attention"
                        ? "bg-amber-600 text-white"
                        : "border border-zinc-200 dark:border-zinc-800 text-zinc-500"
                    }`}
                  >
                    Needs Attention (&lt;70)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setModuleSort(moduleSort === "default" ? "lowest" : "default")
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {moduleSort === "default" ? "Sort: Lowest Score First" : "Sort: Default Order"}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sortedModules.map((m, i) => {
                  const tone = getScoreTone(m.score);
                  const isHighlighted = highlightedModule === m.module_name;
                  return (
                    <div
                      key={i}
                      className={`p-5 rounded-2xl border bg-white dark:bg-zinc-900/60 space-y-3.5 transition-all ${
                        isHighlighted
                          ? "border-indigo-500 ring-1 ring-indigo-500/30"
                          : "border-zinc-200 dark:border-zinc-800/80"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold text-sm leading-snug">
                          {m.module_name}
                        </h3>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums ${tone.bg} ${tone.text}`}
                        >
                          {m.score}/100
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${tone.bar}`}
                          style={{ width: `${m.score}%` }}
                        />
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {m.summary}
                      </p>

                      <div className="p-3 rounded-xl bg-emerald-500/6 border border-emerald-500/15 space-y-1.5">
                        <div className="text-[10px] font-bold tracking-wider uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <Eye className="h-3 w-3" /> Observed Evidence
                        </div>
                        <ul className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                          {m.observed_evidence.map((ev, j) => (
                            <li key={j} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1 w-1 rounded-full bg-emerald-500 shrink-0" />
                              <span>{ev}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-3 rounded-xl bg-amber-500/6 border border-amber-500/15 space-y-1.5">
                        <div className="text-[10px] font-bold tracking-wider uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <Cpu className="h-3 w-3" /> AI Inferences
                        </div>
                        <ul className="text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                          {m.ai_inferences.map((inf, j) => (
                            <li key={j} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1 w-1 rounded-full bg-amber-500 shrink-0" />
                              <span>{inf}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "priorities" && (
            <div className="space-y-3">
              {report.prioritized_recommendations.map((rec, i) => (
                <div
                  key={i}
                  className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                        <ListChecks className="h-3.5 w-3.5" /> P{rec.priority}
                      </span>
                      <h3 className="font-semibold text-sm">{rec.title}</h3>
                    </div>
                    <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500">
                      Impact: {rec.expected_impact}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200/70 dark:border-zinc-800">
                      <div className="font-semibold text-zinc-500 uppercase text-[10px] mb-1">
                        What Is Wrong
                      </div>
                      <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        {rec.what_is_wrong}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200/70 dark:border-zinc-800">
                      <div className="font-semibold text-zinc-500 uppercase text-[10px] mb-1">
                        Why It Matters
                      </div>
                      <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        {rec.why_it_matters}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/20">
                      <div className="font-semibold text-emerald-600 dark:text-emerald-400 uppercase text-[10px] mb-1">
                        How To Fix
                      </div>
                      <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">
                        {rec.how_to_fix}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "hooks" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="font-semibold text-sm">5 Alternative Hooks</h3>
                {report.alternative_hooks.map((h, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                        #{i + 1} · {h.hook_type}
                      </span>
                      <CopyButton text={h.script_line} />
                    </div>
                    <div className="text-sm font-medium leading-snug">
                      &ldquo;{h.script_line}&rdquo;
                    </div>
                    <div className="text-xs text-zinc-500">
                      <strong className="text-zinc-700 dark:text-zinc-300">Visual:</strong>{" "}
                      {h.visual_direction}
                    </div>
                    <div className="text-xs text-zinc-500">
                      <strong className="text-zinc-700 dark:text-zinc-300">Rationale:</strong>{" "}
                      {h.rationale}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-sm">5 Alternative CTAs</h3>
                {report.alternative_ctas.map((c, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                        #{i + 1} · {c.cta_type}
                      </span>
                      <CopyButton text={c.cta_copy} />
                    </div>
                    <div className="text-sm font-medium leading-snug">
                      &ldquo;{c.cta_copy}&rdquo;
                    </div>
                    <div className="text-xs text-zinc-500">
                      <strong className="text-zinc-700 dark:text-zinc-300">Placement:</strong>{" "}
                      {c.placement_tip}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "script" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Rewritten Script</h3>
                  <CopyButton text={report.rewritten_script} label="Copy Script" />
                </div>
                <pre className="whitespace-pre-wrap text-xs text-zinc-700 dark:text-zinc-300 font-sans leading-relaxed p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800">
                  {report.rewritten_script}
                </pre>
              </div>
              <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Optimised Instagram Caption</h3>
                  <CopyButton text={report.optimized_caption} label="Copy Caption" />
                </div>
                <pre className="whitespace-pre-wrap text-xs text-zinc-700 dark:text-zinc-300 font-sans leading-relaxed p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800">
                  {report.optimized_caption}
                </pre>
              </div>
            </div>
          )}

          {activeTab === "editing" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Scissors className="h-4 w-4 text-indigo-500" /> Editing Instructions
                </h3>
                {report.editing_instructions.map((ed, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-1.5"
                  >
                    <span className="inline-block text-xs font-mono font-semibold px-2 py-0.5 rounded bg-indigo-500/12 text-indigo-500">
                      {ed.timestamp_range}
                    </span>
                    <div className="text-sm font-medium">{ed.instruction}</div>
                    <div className="text-xs text-zinc-500">{ed.reason}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Palette className="h-4 w-4 text-indigo-500" /> Cover Design Suggestions
                </h3>
                {report.cover_design_suggestions.map((cv, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-2"
                  >
                    <div className="text-sm font-semibold">{cv.concept_title}</div>
                    <div className="text-xs px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/70 font-medium">
                      Cover Text: &ldquo;{cv.text_overlay}&rdquo;
                    </div>
                    <div className="text-xs text-zinc-500">
                      <strong className="text-zinc-700 dark:text-zinc-300">Layout:</strong>{" "}
                      {cv.visual_layout}
                    </div>
                    <div className="text-xs text-zinc-500">
                      <strong className="text-zinc-700 dark:text-zinc-300">Typography & Color:</strong>{" "}
                      {cv.color_and_typography}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "transcript" && (
            <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Mic className="h-4 w-4 text-indigo-500" />
                  Synced Audio Transcript (Click to Seek)
                </h3>
                <span className="text-xs text-zinc-500">
                  Language: {data.transcript?.language || data.language}
                </span>
              </div>
              {data.transcript?.segments && data.transcript.segments.length > 0 ? (
                <div className="space-y-1.5">
                  {data.transcript.segments.map((seg, i) => {
                    const playingHere =
                      currentTime >= seg.start && currentTime <= seg.end;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => seekTo(seg.start)}
                        className={`w-full text-left flex items-start gap-3 p-3 rounded-xl transition-colors ${
                          playingHere
                            ? "bg-indigo-500/12 border border-indigo-500/40"
                            : "hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent"
                        }`}
                      >
                        <span className="text-xs font-mono font-semibold text-indigo-500 shrink-0 tabular-nums">
                          {formatTime(seg.start)} – {formatTime(seg.end)}
                        </span>
                        <span className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                          {seg.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  {data.transcript?.text || "No speech detected in audio track."}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
