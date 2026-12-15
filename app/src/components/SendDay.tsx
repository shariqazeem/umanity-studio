"use client";

import { useEffect, useState } from "react";

/**
 * Sends a day to someone: the phone's own share sheet where there is one, otherwise the link is copied.
 * The link is the day's page, which carries its own share image.
 */
export function SendDay({ path, text, label = "Send", className = "btn ghost" }: { path: string; text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2200);
    return () => clearTimeout(t);
  }, [state]);

  async function send() {
    const url = new URL(path, window.location.origin).toString();
    // The share sheet on touch devices; on a desktop a copied link is quicker than the system dialog.
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "Umanity", text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" className={className} onClick={send} aria-live="polite">
      {state === "copied" ? "Link copied" : state === "failed" ? "Couldn't copy the link" : label}
    </button>
  );
}
