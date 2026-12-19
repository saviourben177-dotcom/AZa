"use client";

import { ExternalLink } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { btn } from "@/components/aza/kit";

/**
 * Replaces a bare <iframe src={pdfUrl}> for courses.reader_mode =
 * 'pdf_fallback' — confirmed live that the iframe rendered a blank box
 * inside the native app shell (Capacitor's Android WebView has no PDF
 * renderer plugin wired in, so an iframe pointed straight at a raw .pdf
 * URL shows nothing, same root cause as the earlier external-link
 * button doing nothing). Opens the PDF via Browser.open() on native
 * (the system browser/Custom Tabs, which can render PDFs), or a plain
 * new-tab link on the web build where a bare iframe-or-link both work
 * fine.
 */
export default function PdfFallbackOpener({ pdfUrl }: { pdfUrl: string }) {
  async function handleOpen() {
    if (Capacitor.isNativePlatform()) {
      await Browser.open({ url: pdfUrl });
    } else {
      window.open(pdfUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed p-10 text-center">
      <p className="text-sm text-muted-foreground">
        This course&apos;s PDF couldn&apos;t be extracted into the in-app reader, so it opens in your browser instead.
      </p>
      <button type="button" onClick={handleOpen} className={btn.primary}>
        Open PDF <ExternalLink className="size-4" />
      </button>
    </div>
  );
}
