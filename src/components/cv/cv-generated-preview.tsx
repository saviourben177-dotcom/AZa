"use client";

import { useState } from "react";
import { downloadCvExport } from "@/lib/cv/download-export";

export default function CvGeneratedPreview({
  content,
  generatedAt,
}: {
  content: string;
  generatedAt: string | null;
}) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    setDownloading(true);
    setError(null);
    try {
      await downloadCvExport();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the .docx file");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] font-semibold text-ink/45">
          {generatedAt ? `Generated ${new Date(generatedAt).toLocaleDateString()}` : "Preview"}
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="rounded-card bg-paper-dim px-3.5 py-1.5 text-[12px] font-bold text-ink/70 disabled:opacity-60"
        >
          {downloading ? "Preparing…" : "Download .docx"}
        </button>
      </div>
      {error && <p className="mt-2 text-[12px] text-red-600">{error}</p>}
      <div className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/80">
        {content}
      </div>
    </div>
  );
}
