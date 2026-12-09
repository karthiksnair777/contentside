"use client";

import React, { useEffect, useState } from "react";
import { AppConfig, fetchConfig } from "@/lib/api";

export default function SettingsPage() {
  const [config, setConfig] = useState<AppConfig | null>(null);

  useEffect(() => {
    fetchConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          InsForge backend &amp; Gemini AI configuration status.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-zinc-500">Backend Mode</span>
          <span className={config?.insforge_configured ? "text-emerald-500 font-medium" : "text-amber-500 font-medium"}>
            {config?.backend_mode || "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">InsForge Database &amp; Storage</span>
          <span className={config?.insforge_configured ? "text-emerald-500" : "text-amber-500"}>
            {config ? (config.insforge_configured ? "Connected" : "Local Fallback") : "Offline"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Active AI Provider</span>
          <span className="font-mono uppercase">{config?.ai_provider || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">AI API Key Status</span>
          <span className={config?.api_configured ? "text-emerald-500" : "text-rose-400"}>
            {config ? (config.api_configured ? "Configured" : "Not Configured") : "Unreachable"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Analysis Model</span>
          <span className="font-mono">{config?.analysis_model || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Max Upload Size</span>
          <span>{config ? `${config.max_upload_mb} MB` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
