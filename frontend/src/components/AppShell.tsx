"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  Library,
  GitCompare,
  Briefcase,
  Settings,
  Sun,
  Moon,
  Sparkles,
  Menu,
  X,
} from "lucide-react";
import { fetchConfig } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/analyze", label: "New Analysis", icon: PlusCircle },
  { href: "/library", label: "Content Library", icon: Library },
  { href: "/compare", label: "Compare Content", icon: GitCompare },
  { href: "/brands", label: "Brand Profiles", icon: Briefcase },
  { href: "/settings", label: "Settings", icon: Settings },
];

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("contentside-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("contentside-theme-change", callback);
  };
}

function getThemeSnapshot() {
  const saved = localStorage.getItem("contentside-theme");
  return saved ? saved === "dark" : true;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const dark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [engineInfo, setEngineInfo] = useState<{
    provider: string;
    model: string;
    ready: boolean;
    backendMode: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    fetchConfig()
      .then((c) =>
        setEngineInfo({
          provider: c.ai_provider,
          model: c.analysis_model,
          ready: c.api_configured,
          backendMode: c.backend_mode,
        })
      )
      .catch(() => setEngineInfo(null));
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    localStorage.setItem("contentside-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event("contentside-theme-change"));
  };

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div>
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-2 py-2.5 mb-5"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/25 flex items-center justify-center text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold tracking-tight text-sm leading-none">
              Contentside
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
              Content Intelligence
            </div>
          </div>
        </Link>

        <Link
          href="/analyze"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-center gap-2 w-full mb-5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm shadow-indigo-600/20 transition-colors"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          Analyze Content
        </Link>

        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 px-3 mb-2">
          Workspace
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href) ||
                  (item.href === "/library" &&
                    pathname.startsWith("/analyses"));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 pt-4 border-t border-zinc-200 dark:border-zinc-800/80">
        {engineInfo && (
          <div className="px-3 py-2 rounded-lg bg-zinc-100/80 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-zinc-800 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="uppercase font-semibold text-zinc-500">
                {engineInfo.provider}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    engineInfo.ready ? "bg-emerald-500" : "bg-rose-500"
                  }`}
                />
                {engineInfo.ready ? "Ready" : "Key Missing"}
              </span>
            </div>
            <div className="font-mono text-zinc-600 dark:text-zinc-300 truncate mt-0.5">
              {engineInfo.model} · {engineInfo.backendMode}
            </div>
          </div>
        )}

        <button
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
        >
          <span>{dark ? "Dark Theme" : "Light Theme"}</span>
          {dark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-zinc-50 text-zinc-900 dark:bg-[#09090b] dark:text-zinc-100 transition-colors">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 sticky top-0 z-30 backdrop-blur">
        <Link href="/" className="flex items-center gap-2 font-semibold text-sm">
          <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          Contentside
        </Link>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-zinc-900 p-4 z-50 border-r border-zinc-200 dark:border-zinc-800">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/40 flex-col p-4 sticky top-0 h-screen">
        {navContent}
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto p-5 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
