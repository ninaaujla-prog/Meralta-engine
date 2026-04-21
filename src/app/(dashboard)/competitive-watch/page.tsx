import { createClient } from "@/lib/supabase/server";
import type { Concept, MarketIntel } from "@/lib/supabase/database.types";

type ActiveConcept = Pick<Concept, "id" | "title" | "competitive_flag" | "updated_at" | "stage" | "format" | "genre" | "logline">;
type IntelRow = Pick<MarketIntel, "week_of" | "competitive_flags">;

export default async function CompetitiveWatchPage() {
  const supabase = await createClient();

  // Concepts in active development with competitive flags
  const { data: activeConcepts } = await supabase
    .from("concepts")
    .select("id, title, competitive_flag, updated_at, stage, format, genre, logline")
    .in("stage", ["viability", "development", "pitching", "in_prep"])
    .not("competitive_flag", "is", null)
    .order("updated_at", { ascending: false }) as { data: ActiveConcept[] | null };

  // Competitive flags from market intel
  const { data: recentIntel } = await supabase
    .from("market_intel")
    .select("week_of, competitive_flags")
    .order("week_of", { ascending: false })
    .limit(4) as { data: IntelRow[] | null };

  const allFlags = recentIntel?.flatMap((i) => {
    const flags = Array.isArray(i.competitive_flags)
      ? (i.competitive_flags as Array<{ active_concept_title: string; flag: string; detail: string; source_url: string | null }>)
      : [];
    return flags.map((f) => ({ ...f, week_of: i.week_of }));
  }) ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Competitive Watch</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          New competitive activity on projects currently in our pipeline.
        </p>
      </div>

      {/* Active project flags */}
      {activeConcepts && activeConcepts.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Active Pipeline — Competitive Status
          </div>
          {activeConcepts.map((c) => {
            const isRisk =
              c.competitive_flag &&
              !c.competitive_flag.toLowerCase().includes("clear") &&
              !c.competitive_flag.toLowerCase().includes("no known");

            return (
              <div
                key={c.id}
                className={`rounded-lg border p-4 space-y-2 ${
                  isRisk ? "border-amber-500/30 bg-amber-500/5" : "border-border bg-card"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-foreground">{c.title}</div>
                    {c.logline && (
                      <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {c.logline}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0 capitalize">
                    {c.stage}
                  </span>
                </div>
                <p
                  className={`text-xs ${isRisk ? "text-amber-300" : "text-muted-foreground"}`}
                >
                  {c.competitive_flag}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Weekly intel flags */}
      {allFlags.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Flagged in Weekly Intel
          </div>
          {allFlags.map((flag, i) => (
            <div
              key={i}
              className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 space-y-1"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-medium text-foreground">
                  {flag.active_concept_title}
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {new Date(flag.week_of).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
              <p className="text-xs text-amber-300">{flag.flag}</p>
              {flag.detail && (
                <p className="text-xs text-muted-foreground">{flag.detail}</p>
              )}
              {flag.source_url && (
                <a
                  href={flag.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline"
                >
                  Source →
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {(!activeConcepts || activeConcepts.length === 0) && allFlags.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <div className="text-sm">No competitive flags yet</div>
          <div className="text-xs mt-1">Flags surface automatically during slate generation and market intel runs</div>
        </div>
      )}
    </div>
  );
}
