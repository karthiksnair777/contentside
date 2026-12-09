"use client";

import React, { useEffect, useState } from "react";
import { API_BASE_URL, fetchConfig } from "@/lib/api";

export default function SettingsPage() {
  const [config, setConfig] = useState<{
    ai_provider: string;
    api_configured: boolean;
    analysis_model: string;
    transcription_model: string;
    supabase_configured: boolean;
    max_upload_mb: number;
  } | null>(null);

  useEffect(() => {
    fetchConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Backend AI engine and storage configuration status.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-zinc-500">Backend API Endpoint</span>
          <span className="font-mono text-xs truncate">{API_BASE_URL}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Active AI Provider</span>
          <span className="font-mono uppercase">{config?.ai_provider || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">API Key Status</span>
          <span className={config?.api_configured ? "text-emerald-500" : "text-rose-400"}>
            {config ? (config.api_configured ? "Configured" : "Not Configured") : "Unreachable"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Analysis Model</span>
          <span className="font-mono">{config?.analysis_model || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Transcription Model</span>
          <span className="font-mono">{config?.transcription_model || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Supabase</span>
          <span>{config?.supabase_configured ? "Connected" : "Local JSON Fallback"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Max Upload Size</span>
          <span>{config ? `${config.max_upload_mb} MB` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
