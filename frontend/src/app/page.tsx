"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Film,
  PlusCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { AnalysisRecord, fetchAnalyses } from "@/lib/api";
import { ScoreRing, getScoreTone } from "@/components/ScoreBadge";

export default function OverviewPage() {
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFailed, setShowFailed] = useState(false);

  useEffect(() => {
    fetchAnalyses()
      .then(setAnalyses)
      .catch(() => setAnalyses([]))
      .finally(() => setLoading(false));
  }, []);

  const completed = useMemo(
    () => analyses.filter((a) => a.status === "completed"),
    [analyses]
  );

  const avgScore = useMemo(() => {
    if (completed.length === 0) return 0;
    return Math.round(
      completed.reduce((sum, a) => sum + (a.overall_score || 0), 0) /
        completed.length
    );
  }, [completed]);

  const totalCost = useMemo(
    () =>
      completed.reduce((sum, a) => sum + (a.estimated_cost_usd || 0), 0),
    [completed]
  );

  const weakestAverageModule = useMemo(() => {
    const totals: Record<string, { sum: number; count: number }> = {};
    for (const item of completed) {
      for (const m of item.report?.module_scores || []) {
        if (!totals[m.module_name]) totals[m.module_name] = { sum: 0, count: 0 };
        totals[m.module_name].sum += m.score;
        totals[m.module_name].count += 1;
      }
    }
    const entries = Object.entries(totals).map(([name, v]) => ({
      name,
      avg: Math.round(v.sum / v.count),
    }));
    entries.sort((a, b) => a.avg - b.avg);
    return entries[0] || null;
  }, [completed]);

  const visibleList = showFailed ? analyses : completed;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            AI-powered Instagram content intelligence platform.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {completed.length >= 2 && (
            <Link
              href="/compare"
              className="px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
            >
              Compare Reels
            </Link>
          )}
          <Link
            href="/analyze"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm shadow-indigo-600/20 transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            New Analysis
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60">
          <div className="flex items-center justify-between text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
            <span>Completed Audits</span>
            <Film className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums">
            {completed.length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {analyses.length} total submissions
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60">
          <div className="flex items-center justify-between text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
            <span>Avg Quality Score</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums">
            {completed.length > 0 ? `${avgScore}/100` : "—"}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            Across 14 intelligence modules
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60">
          <div className="flex items-center justify-between text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
            <span>Top Bottleneck</span>
            <AlertCircle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2.5 text-base font-semibold leading-snug line-clamp-1">
            {weakestAverageModule ? weakestAverageModule.name : "—"}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {weakestAverageModule
              ? `Avg ${weakestAverageModule.avg}/100`
              : "Run an audit to surface gaps"}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60">
          <div className="flex items-center justify-between text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
            <span>Estimated Spend</span>
            <Sparkles className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2.5 text-3xl font-bold tabular-nums">
            ${totalCost.toFixed(4)}
          </div>
          <div className="mt-1 text-xs text-zinc-500">API usage tracked</div>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <h2 className="font-semibold text-sm">Recent Content Audits</h2>
          <div className="flex items-center gap-3">
            {analyses.some((a) => a.status === "failed") && (
              <button
                type="button"
                onClick={() => setShowFailed(!showFailed)}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                {showFailed ? "Hide failed" : "Show failed"}
              </button>
            )}
            <Link
              href="/library"
              className="text-xs font-medium text-indigo-500 hover:underline"
            >
              View library
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            Loading analyses...
          </div>
        ) : visibleList.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-zinc-500">
              No completed analyses yet. Upload an Instagram Reel to get an evidence-backed audit.
            </p>
            <Link
              href="/analyze"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
            >
              Analyze a Reel
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {visibleList.slice(0, 6).map((item) => {
              const tone = getScoreTone(item.overall_score ?? 0);
              return (
                <Link
                  key={item.id}
                  href={`/analyses/${item.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {item.status === "completed" && item.overall_score !== undefined ? (
                      <ScoreRing score={item.overall_score} size={50} strokeWidth={5} />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-rose-500/12 text-rose-500 flex items-center justify-center text-[10px] font-bold uppercase shrink-0">
                        {item.status}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {item.content_type.replace("_", " ")}
                        </span>
                        <span className="font-medium text-sm truncate">
                          {item.title}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 mt-1 truncate">
                        {item.brand_name} · {item.language} · {item.content_objective}
                        {item.duration_seconds ? ` · ${item.duration_seconds}s` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {item.status === "completed" && item.overall_score !== undefined && (
                      <span
                        className={`hidden sm:inline-flex text-xs px-2.5 py-0.5 rounded-full font-medium ${tone.bg} ${tone.text}`}
                      >
                        {tone.label}
                      </span>
                    )}
                    <ArrowUpRight className="h-4 w-4 text-zinc-400" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
