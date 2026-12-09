"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { API_BASE_URL, BrandProfile, fetchBrands } from "@/lib/api";

type ContentType = "reel" | "static_post" | "carousel" | "script" | "caption";

const PROCESSING_STEPS = [
  "Validating upload & storing media securely",
  "Extracting opening 3s frames, scene transitions & audio metrics",
  "Transcribing speech across supported languages",
  "Auditing all 14 content modules & generating hooks, CTAs & script",
];

export default function NewAnalysisPage() {
  const router = useRouter();
  const [contentType, setContentType] = useState<ContentType>("reel");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [textContent, setTextContent] = useState("");
  const [captionNotes, setCaptionNotes] = useState("");

  const [brands, setBrands] = useState<BrandProfile[]>([]);
  const [title, setTitle] = useState("");
  const [brandName, setBrandName] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [contentObjective, setContentObjective] = useState("Engagement & Saves");
  const [language, setLanguage] = useState("English");
  const [submitting, setSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBrands().then(setBrands).catch(() => setBrands([]));
  }, []);

  const selectVideoFile = (file: File | null) => {
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  useEffect(() => {
    if (!submitting) return;
    const timer = setInterval(() => {
      setStepIndex((prev) => (prev < PROCESSING_STEPS.length - 1 ? prev + 1 : prev));
    }, 3500);
    return () => clearInterval(timer);
  }, [submitting]);

  const applyBrandPreset = (brandId: string) => {
    const found = brands.find((b) => b.id === brandId);
    if (!found) return;
    setBrandName(found.name);
    setIndustry(found.industry);
    setTargetAudience(found.target_audience);
    setLanguage(found.primary_language || "English");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      setStepIndex(0);
      setSubmitting(true);
      let res: Response;

      if (contentType === "reel") {
        if (!videoFile) {
          throw new Error("Please select a video file (.mp4, .mov, .webm).");
        }
        const formData = new FormData();
        formData.append("file", videoFile);
        formData.append("title", title || videoFile.name);
        formData.append("brand_name", brandName);
        formData.append("industry", industry);
        formData.append("target_audience", targetAudience);
        formData.append("content_objective", contentObjective);
        formData.append("language", language);

        res = await fetch(`${API_BASE_URL}/api/analyses/reel`, {
          method: "POST",
          body: formData,
        });
      } else if (contentType === "static_post" || contentType === "carousel") {
        if (imageFiles.length === 0) {
          throw new Error("Please select at least one image (.jpg, .png, .webp).");
        }
        const formData = new FormData();
        imageFiles.forEach((img) => formData.append("files", img));
        formData.append("content_type", contentType);
        formData.append("title", title || imageFiles[0].name);
        formData.append("brand_name", brandName);
        formData.append("industry", industry);
        formData.append("target_audience", targetAudience);
        formData.append("content_objective", contentObjective);
        formData.append("language", language);
        formData.append("caption_text", captionNotes);

        res = await fetch(`${API_BASE_URL}/api/analyses/images`, {
          method: "POST",
          body: formData,
        });
      } else {
        if (!textContent.trim()) {
          throw new Error(`Please enter the ${contentType} text to analyze.`);
        }
        res = await fetch(`${API_BASE_URL}/api/analyses/text`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title || `Untitled ${contentType}`,
            content_type: contentType,
            text_content: textContent,
            brand_name: brandName,
            industry,
            target_audience: targetAudience,
            content_objective: contentObjective,
            language,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Analysis failed");
      }
      router.push(`/analyses/${data.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (msg === "Failed to fetch" || msg.toLowerCase().includes("networkerror")) {
        setError(
          `Cannot reach backend API at ${API_BASE_URL}. Deploy backend/ (e.g., on Render using render.yaml) and set NEXT_PUBLIC_API_URL in your Vercel environment variables.`
        );
      } else {
        setError(msg);
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New Analysis</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Run a 14-module AI intelligence audit on Reels, static posts, carousels, scripts, or captions.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {submitting && (
        <div className="p-5 rounded-2xl border border-indigo-500/30 bg-indigo-500/8 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Running Contentside Analysis Pipeline...
          </div>
          <div className="space-y-2">
            {PROCESSING_STEPS.map((label, idx) => (
              <div
                key={idx}
                className={`flex items-center gap-2.5 text-xs ${
                  idx < stepIndex
                    ? "text-emerald-500"
                    : idx === stepIndex
                    ? "text-zinc-900 dark:text-zinc-100 font-medium"
                    : "text-zinc-400"
                }`}
              >
                {idx < stepIndex ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : idx === stepIndex ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-indigo-500" />
                ) : (
                  <span className="h-3.5 w-3.5 rounded-full border border-zinc-400/50 shrink-0" />
                )}
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 shadow-xs"
      >
        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-2">
            Content Format
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { id: "reel", label: "Reel Video", icon: Film },
              { id: "static_post", label: "Static Post", icon: ImageIcon },
              { id: "carousel", label: "Carousel", icon: ImageIcon },
              { id: "script", label: "Script", icon: FileText },
              { id: "caption", label: "Caption", icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              const active = contentType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setContentType(item.id as ContentType)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? "border-indigo-500 bg-indigo-500/12 text-indigo-600 dark:text-indigo-400"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {contentType === "reel" && (
          <div className="space-y-3">
            <label className="block text-sm font-medium">
              Instagram Reel Video (.mp4, .mov, .webm)
            </label>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0] || null;
                if (dropped) selectVideoFile(dropped);
              }}
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-8 cursor-pointer transition-colors ${
                dragActive
                  ? "border-indigo-500 bg-indigo-500/8"
                  : "border-zinc-300 dark:border-zinc-700 hover:border-indigo-500"
              }`}
            >
              <UploadCloud className="h-8 w-8 text-indigo-500 mb-2" />
              <span className="text-sm font-medium">
                {videoFile
                  ? videoFile.name
                  : "Drag & drop or click to select a Reel video"}
              </span>
              <span className="text-xs text-zinc-500 mt-1">
                {videoFile
                  ? `${(videoFile.size / (1024 * 1024)).toFixed(2)} MB`
                  : "Max 100 MB · Dense 0–3s & scene-transition frame extraction"}
              </span>
              <input
                type="file"
                accept=".mp4,.mov,.webm,.m4v"
                className="hidden"
                onChange={(e) => selectVideoFile(e.target.files?.[0] || null)}
              />
            </label>
            {videoPreviewUrl && (
              <video
                src={videoPreviewUrl}
                controls
                className="w-full max-h-56 rounded-xl bg-black border border-zinc-800"
              />
            )}
          </div>
        )}

        {(contentType === "static_post" || contentType === "carousel") && (
          <div className="space-y-3">
            <label className="block text-sm font-medium">
              {contentType === "carousel"
                ? "Carousel Slide Images (.jpg, .png, .webp)"
                : "Static Post Image (.jpg, .png, .webp)"}
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer hover:border-indigo-500 transition-colors">
              <UploadCloud className="h-7 w-7 text-indigo-500 mb-2" />
              <span className="text-sm font-medium">
                {imageFiles.length > 0
                  ? `${imageFiles.length} image(s) selected`
                  : "Click to select image(s)"}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                multiple={contentType === "carousel"}
                className="hidden"
                onChange={(e) =>
                  setImageFiles(Array.from(e.target.files || []))
                }
              />
            </label>
            <textarea
              rows={2}
              placeholder="Optional accompanying caption..."
              value={captionNotes}
              onChange={(e) => setCaptionNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>
        )}

        {(contentType === "script" || contentType === "caption") && (
          <div>
            <label className="block text-sm font-medium mb-2">
              {contentType === "script" ? "Reel Script" : "Instagram Caption"}
            </label>
            <textarea
              rows={6}
              required
              placeholder={`Paste your ${contentType} here (supports Malayalam, Kannada, Hindi, English, or mixed)...`}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>
        )}

        {brands.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
              Load Saved Brand Profile (Optional)
            </label>
            <select
              defaultValue=""
              onChange={(e) => applyBrandPreset(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
            >
              <option value="" disabled>
                Choose a saved brand profile...
              </option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.industry} · {b.primary_language})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
              Analysis Title
            </label>
            <input
              type="text"
              placeholder="e.g., Summer Skincare Launch Reel"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
              Brand Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., GlowCraft"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
              Industry *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., D2C Skincare"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
              Language *
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
            >
              <option value="English">English</option>
              <option value="Malayalam">Malayalam</option>
              <option value="Kannada">Kannada</option>
              <option value="Hindi">Hindi</option>
              <option value="Mixed (English + Malayalam)">Mixed (English + Malayalam)</option>
              <option value="Mixed (English + Hindi)">Mixed (English + Hindi)</option>
              <option value="Mixed (English + Kannada)">Mixed (English + Kannada)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1.5">
            Target Audience *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Gen-Z & Millennial women in India interested in clean skincare"
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500 mb-1.5">
            Content Objective *
          </label>
          <select
            value={contentObjective}
            onChange={(e) => setContentObjective(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
          >
            <option value="Brand Awareness & Reach">Brand Awareness & Reach</option>
            <option value="Engagement & Saves">Engagement & Saves</option>
            <option value="Lead Generation">Lead Generation</option>
            <option value="Direct Sales & Conversions">Direct Sales & Conversions</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium shadow-sm shadow-indigo-600/20 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing media & running AI analysis...
            </>
          ) : (
            "Run AI Content Analysis"
          )}
        </button>
      </form>
    </div>
  );
}
