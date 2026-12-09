"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function getScoreTone(score: number) {
  if (score >= 80) {
    return {
      label: "Strong",
      text: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/12",
      border: "border-emerald-500/25",
      bar: "bg-emerald-500",
      stroke: "#10b981",
    };
  }
  if (score >= 60) {
    return {
      label: "Good",
      text: "text-indigo-600 dark:text-indigo-400",
      bg: "bg-indigo-500/12",
      border: "border-indigo-500/25",
      bar: "bg-indigo-500",
      stroke: "#6366f1",
    };
  }
  if (score >= 40) {
    return {
      label: "Needs Work",
      text: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/12",
      border: "border-amber-500/25",
      bar: "bg-amber-500",
      stroke: "#f59e0b",
    };
  }
  return {
    label: "Critical",
    text: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-500/12",
    border: "border-rose-500/25",
    bar: "bg-rose-500",
    stroke: "#f43f5e",
  };
}

export function ScoreRing({
  score,
  size = 84,
  strokeWidth = 7,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
}) {
  const tone = getScoreTone(score);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-zinc-200 dark:text-zinc-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tabular-nums tracking-tight">
          {clamped}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-zinc-500">
          /100
        </span>
      </div>
    </div>
  );
}

export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-zinc-800/70 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-500" />
          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 text-zinc-400" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
