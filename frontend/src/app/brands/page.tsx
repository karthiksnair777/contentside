"use client";

import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { BrandProfile, createBrand, deleteBrand, fetchBrands } from "@/lib/api";

export default function BrandProfilesPage() {
  const [brands, setBrands] = useState<BrandProfile[]>([]);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [primaryLanguage, setPrimaryLanguage] = useState("English");

  const load = () => {
    fetchBrands().then(setBrands).catch(() => setBrands([]));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createBrand({
      name,
      industry,
      target_audience: targetAudience,
      primary_language: primaryLanguage,
    });
    setName("");
    setIndustry("");
    setTargetAudience("");
    load();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Brand Profiles</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Save reusable brand, audience, and language presets.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        <input
          required
          placeholder="Brand Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
        />
        <input
          required
          placeholder="Industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
        />
        <input
          required
          placeholder="Target Audience"
          value={targetAudience}
          onChange={(e) => setTargetAudience(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
        />
        <select
          value={primaryLanguage}
          onChange={(e) => setPrimaryLanguage(e.target.value)}
          className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
        >
          <option value="English">English</option>
          <option value="Malayalam">Malayalam</option>
          <option value="Kannada">Kannada</option>
          <option value="Hindi">Hindi</option>
        </select>
        <button
          type="submit"
          className="sm:col-span-2 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
        >
          Add Brand Profile
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {brands.map((b) => (
          <div
            key={b.id}
            className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 flex items-start justify-between"
          >
            <div>
              <div className="font-medium text-sm">{b.name}</div>
              <div className="text-xs text-zinc-500 mt-0.5">
                {b.industry} · {b.primary_language}
              </div>
              <div className="text-xs text-zinc-400 mt-1">{b.target_audience}</div>
            </div>
            <button
              onClick={async () => {
                await deleteBrand(b.id);
                load();
              }}
              className="text-zinc-400 hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
