"use client";

import { useState } from "react";
import { type Seed } from "@/lib/supabase/database.types";
import { Send, Link, FileText, Clock, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";

interface SeedInboxViewProps {
  seeds: Seed[];
}

export function SeedInboxView({ seeds: initialSeeds }: SeedInboxViewProps) {
  const [seeds, setSeeds] = useState<Seed[]>(initialSeeds);
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const isUrl = input.startsWith("http://") || input.startsWith("https://");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/seeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isUrl
            ? { url: input.trim() }
            : { rawText: input.trim() }
        ),
      });

      if (res.ok) {
        setInput("");
        setSubmitted(true);
        setTimeout(() => setSubmitted(false), 3000);
        // Reload seeds
        const listRes = await fetch("/api/seeds");
        const { seeds: updatedSeeds } = await listRes.json();
        setSeeds(updatedSeeds);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const statusIcon = {
    pending: <Clock className="w-3.5 h-3.5 text-muted-foreground" />,
    processing: <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />,
    processed: <CheckCircle className="w-3.5 h-3.5 text-green-400" />,
    failed: <AlertCircle className="w-3.5 h-3.5 text-red-400" />,
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Seed Inbox</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Drop a URL, article text, or half-baked idea. The agent processes it into Stage 1 concept cards within 24 hours.
        </p>
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <div className="absolute left-3 top-3 text-muted-foreground">
            {isUrl ? <Link className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a URL, article text, tweet, or idea fragment... &#10;&#10;e.g. 'https://nytimes.com/...' or 'something about the Plex corporate retreat in the WSJ'"
            rows={4}
            className="w-full bg-card border border-border rounded-lg pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring resize-none"
          />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {isUrl ? "URL detected — agent will fetch and analyze" : "Text detected — agent will develop this into concept cards"}
          </p>
          <button
            type="submit"
            disabled={!input.trim() || submitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Submitting..." : submitted ? "Submitted!" : "Submit"}
          </button>
        </div>
      </form>

      {/* Seeds list */}
      {seeds.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Recent Seeds
          </div>
          {seeds.map((seed) => (
            <div
              key={seed.id}
              className="flex items-start gap-3 rounded-md border border-border bg-card p-3"
            >
              <div className="mt-0.5">{statusIcon[seed.status]}</div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-foreground truncate">
                  {seed.url ?? (seed.raw_text?.slice(0, 120) + "...")}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="capitalize">{seed.status}</span>
                  <span>·</span>
                  <span>{formatRelativeDate(seed.submitted_at)}</span>
                </div>
                {seed.status === "failed" && seed.error_message && (
                  <div className="mt-1 text-xs text-red-400">{seed.error_message}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
