"use client";

import { useState } from "react";
import { Sparkles, ChevronDown, CheckCircle2 } from "lucide-react";

interface GenerateButtonProps {
  onBatchStarted: (batchId: string) => void;
  generatedThisWeek: boolean;
}

export function GenerateButton({ onBatchStarted, generatedThisWeek }: GenerateButtonProps) {
  const [loading, setLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  async function trigger(type: "monday_drop" | "midweek_hot" | "manual", force = false) {
    if (force && !window.confirm("This will delete ALL concepts currently in triage (any week) and regenerate from scratch with real sourced stories. Continue?")) {
      return;
    }
    setLoading(true);
    setShowMenu(false);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, force }),
      });
      if (res.status === 409) {
        alert("A slate has already been generated this week.");
        return;
      }
      const data = await res.json();
      if (data.batchId) onBatchStarted(data.batchId);
    } catch (err) {
      console.error("Generation trigger failed", err);
    } finally {
      setLoading(false);
    }
  }

  if (generatedThisWeek && !loading) {
    return (
      <div className="relative">
        <div className="flex">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-l-md bg-muted text-muted-foreground text-sm font-medium cursor-default">
            <CheckCircle2 className="w-4 h-4 text-teal-500" />
            Slate generated this week
          </div>
          <button
            onClick={() => setShowMenu((v) => !v)}
            className="px-2 py-2 rounded-r-md bg-muted text-muted-foreground border-l border-border hover:bg-accent transition-colors"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {showMenu && (
          <div className="absolute right-0 top-full mt-1 w-56 rounded-md border border-border bg-popover shadow-lg z-10">
            <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border">
              Additional options
            </div>
            <button
              onClick={() => trigger("midweek_hot")}
              className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-accent"
            >
              Mid-week Hot Drop (~5)
            </button>
            <div className="border-t border-border" />
            <button
              onClick={() => trigger("manual", true)}
              className="w-full text-left px-3 py-2 text-sm text-amber-600 dark:text-amber-400 hover:bg-accent"
            >
              Clear &amp; Regenerate with real sources
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex">
        <button
          onClick={() => trigger("manual")}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-l-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? "Generating..." : "Generate Slate"}
        </button>
        <button
          onClick={() => setShowMenu((v) => !v)}
          disabled={loading}
          className="px-2 py-2 rounded-r-md bg-primary text-primary-foreground border-l border-primary-foreground/20 hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {showMenu && (
        <div className="absolute right-0 top-full mt-1 w-44 rounded-md border border-border bg-popover shadow-lg z-10">
          <button
            onClick={() => trigger("monday_drop")}
            className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-accent"
          >
            Monday Drop (~20)
          </button>
          <button
            onClick={() => trigger("midweek_hot")}
            className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-accent"
          >
            Mid-week Hot Drop (~5)
          </button>
          <button
            onClick={() => trigger("manual")}
            className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-accent"
          >
            Manual (20 concepts)
          </button>
        </div>
      )}
    </div>
  );
}
