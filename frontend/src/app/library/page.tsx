"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Trash2 } from "lucide-react";
import { AnalysisRecord, deleteAnalysis, fetchAnalyses } from "@/lib/api";
import { ScoreRing, getScoreTone } from "@/components/ScoreBadge";

export default function ContentLibraryPage() {
  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "failed">("all");
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetchAnalyses()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    return `${item.title} ${item.brand_name} ${item.language} ${item.industry} ${item.content_type}`
      .toLowerCase()
      .includes(query.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Content Library</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Browse, search, and manage all analyzed Reels and content audits.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by title, brand, language..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
          />
        </div>
      </div>

      <div className="flex gap-2">
        {(["all", "completed", "failed"] as const).map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
              statusFilter === status
                ? "bg-indigo-600 text-white"
                : "border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No matching analyses found.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {filtered.map((item) => {
              const tone = getScoreTone(item.overall_score ?? 0);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <Link
                    href={`/analyses/${item.id}`}
                    className="flex items-center gap-4 flex-1 min-w-0"
                  >
                    {item.status === "completed" && item.overall_score !== undefined ? (
                      <ScoreRing score={item.overall_score} size={46} strokeWidth={5} />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-rose-500/12 text-rose-500 flex items-center justify-center text-[10px] font-bold uppercase shrink-0">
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
                      <div className="text-xs text-zinc-500 mt-0.5 truncate">
                        {item.brand_name} · {item.industry} · {item.language}
                        {item.duration_seconds ? ` · ${item.duration_seconds}s` : ""}
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center gap-3 shrink-0">
                    {item.status === "completed" && (
                      <span
                        className={`hidden sm:inline-flex text-xs px-2.5 py-0.5 rounded-full font-medium ${tone.bg} ${tone.text}`}
                      >
                        {tone.label}
                      </span>
                    )}
                    <button
                      onClick={async () => {
                        await deleteAnalysis(item.id);
                        load();
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="Delete analysis"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <Link href={`/analyses/${item.id}`}>
                      <ArrowUpRight className="h-4 w-4 text-zinc-400" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
