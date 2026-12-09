"use client";

import React, { useEffect, useState } from "react";
import { AnalysisRecord, fetchAnalyses } from "@/lib/api";
import { ScoreRing, getScoreTone } from "@/components/ScoreBadge";

export default function CompareContentPage() {
  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");

  useEffect(() => {
    fetchAnalyses()
      .then((data) => {
        const completed = data.filter((d) => d.status === "completed");
        setItems(completed);
        if (completed.length > 0) setLeftId(completed[0].id);
        if (completed.length > 1) setRightId(completed[1].id);
      })
      .catch(() => setItems([]));
  }, []);

  const left = items.find((i) => i.id === leftId);
  const right = items.find((i) => i.id === rightId);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Compare Content</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Side-by-side 14-module comparison with score deltas between two analyses.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <select
          value={leftId}
          onChange={(e) => setLeftId(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
        >
          <option value="">Select first analysis (Baseline)</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.title} ({i.overall_score}/100)
            </option>
          ))}
        </select>
        <select
          value={rightId}
          onChange={(e) => setRightId(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
        >
          <option value="">Select second analysis (Challenger)</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.title} ({i.overall_score}/100)
            </option>
          ))}
        </select>
      </div>

      {left && right ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[left, right].map((item, idx) => (
              <div
                key={item.id + idx}
                className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 flex items-center gap-4"
              >
                <ScoreRing score={item.overall_score ?? 0} size={74} strokeWidth={6} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-semibold text-indigo-500">
                    {idx === 0 ? "Baseline" : "Challenger"}
                  </div>
                  <div className="font-semibold text-sm truncate">{item.title}</div>
                  <div className="text-xs text-zinc-500 mt-0.5">
                    {item.brand_name} · {item.language}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 overflow-hidden">
            <div className="grid grid-cols-12 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <div className="col-span-6">Module</div>
              <div className="col-span-2 text-center">Baseline</div>
              <div className="col-span-2 text-center">Challenger</div>
              <div className="col-span-2 text-right">Delta</div>
            </div>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
              {left.report?.module_scores.map((m, idx) => {
                const rm = right.report?.module_scores[idx];
                const diff = rm ? rm.score - m.score : 0;
                const leftTone = getScoreTone(m.score);
                const rightTone = getScoreTone(rm?.score ?? 0);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 px-5 py-3 text-xs items-center"
                  >
                    <div className="col-span-6 font-medium text-zinc-700 dark:text-zinc-200 pr-2">
                      {m.module_name}
                    </div>
                    <div className={`col-span-2 text-center font-semibold tabular-nums ${leftTone.text}`}>
                      {m.score}/100
                    </div>
                    <div className={`col-span-2 text-center font-semibold tabular-nums ${rightTone.text}`}>
                      {rm ? `${rm.score}/100` : "—"}
                    </div>
                    <div className="col-span-2 text-right font-mono font-semibold tabular-nums">
                      {rm ? (
                        <span
                          className={
                            diff > 0
                              ? "text-emerald-500"
                              : diff < 0
                              ? "text-rose-500"
                              : "text-zinc-400"
                          }
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </span>
                      ) : (
                        "—"
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
          Complete at least two analyses to compare them side by side.
        </div>
      )}
    </div>
  );
}
