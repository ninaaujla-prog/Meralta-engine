"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Search, RefreshCw } from "lucide-react";

type IntelItem = {
  headline: string;
  source: string;
  url: string | null;
  relevance: string;
  buyer: string;
  genre: string;
  date: string;
};

type MarketIntelEntry = {
  id: string;
  week_of: string;
  summary: string | null;
  items: IntelItem[];
};

export default function MarketIntelPage() {
  const [entry, setEntry] = useState<MarketIntelEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [regenerated, setRegenerated] = useState(false);

  async function load() {
    const res = await fetch("/api/market-intel/latest");
    if (res.ok) {
      const data = await res.json();
      setEntry(data.entry ?? null);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function regenerate() {
    if (!window.confirm("Regenerate market intel? This will search the trades for this week's news and replace everything currently shown.")) return;
    setRegenerating(true);
    setRegenerated(false);
    const startedAt = Date.now();
    await fetch("/api/market-intel", { method: "POST" });
    // Poll every 3s for up to 3 minutes
    const poll = setInterval(async () => {
      const res = await fetch("/api/market-intel/latest");
      if (res.ok) {
        const data = await res.json();
        // Fresh if it was created after we triggered regeneration
        if (data.entry) {
          const entryTime = new Date(data.entry.created_at).getTime();
          if (entryTime > startedAt) {
            clearInterval(poll);
            setEntry(data.entry);
            setRegenerating(false);
            setRegenerated(true);
            return;
          }
        }
      }
      if (Date.now() - startedAt > 180000) {
        clearInterval(poll);
        setRegenerating(false);
        await load();
      }
    }, 3000);
  }

  const items = entry?.items ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Market Intel</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What sold, to whom, and what it means for us — from this week&apos;s trades.
          </p>
        </div>
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? "animate-spin" : ""}`} />
          {regenerating ? "Searching trades…" : "Regenerate"}
        </button>
      </div>

      {regenerated && (
        <div className="text-xs text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 rounded-md px-3 py-2">
          Market intel updated from latest trade coverage.
        </div>
      )}

      {loading && (
        <div className="text-sm text-muted-foreground py-8 text-center">Loading…</div>
      )}

      {!loading && !entry && (
        <div className="text-center py-16 text-muted-foreground">
          <div className="text-sm">No market intel yet</div>
          <div className="text-xs mt-1">Click Regenerate to pull the latest from the trades</div>
        </div>
      )}

      {entry && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="text-xs text-muted-foreground/60 uppercase tracking-wide font-medium">
            Week of{" "}
            {new Date(entry.week_of + "T12:00:00").toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </div>

          {entry.summary && (
            <div className="space-y-2">
              {entry.summary.split("\n").filter(Boolean).map((para, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {para}
                </p>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <div>
              <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide pb-2 border-b border-border/40">
                Deals &amp; Moves ({items.length})
              </div>
              <div className="divide-y divide-border/30">
                {items.map((item, i) => {
                  const searchQuery = [item.headline, item.source, item.date].filter(Boolean).join(" ");
                  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;

                  return (
                    <div key={i} className="py-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground leading-snug">
                            {item.headline}
                          </div>
                          <div className="mt-1 flex items-center gap-2 flex-wrap">
                            {item.source && (
                              <span className="text-xs text-muted-foreground/70">{item.source}</span>
                            )}
                            {item.date && (
                              <span className="text-xs text-muted-foreground/50">{item.date}</span>
                            )}
                            {item.url ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Read article
                              </a>
                            ) : (
                              <a
                                href={searchUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                              >
                                <Search className="w-3 h-3" />
                                Search article
                              </a>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                            {item.relevance}
                          </div>
                        </div>
                        <div className="shrink-0 text-right space-y-1">
                          {item.buyer && (
                            <div className="text-xs px-2 py-0.5 rounded border border-border/60 text-muted-foreground bg-secondary/50 whitespace-nowrap">
                              {item.buyer}
                            </div>
                          )}
                          {item.genre && (
                            <div className="text-xs text-muted-foreground/50">{item.genre}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
