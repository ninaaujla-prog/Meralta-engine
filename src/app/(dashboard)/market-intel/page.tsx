import { createClient } from "@/lib/supabase/server";
import type { MarketIntel } from "@/lib/supabase/database.types";

export default async function MarketIntelPage() {
  const supabase = await createClient();

  const { data: intel } = await supabase
    .from("market_intel")
    .select("*")
    .order("week_of", { ascending: false })
    .limit(8) as { data: MarketIntel[] | null };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Market Intel</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What sold, to whom, and what it means for us — synthesized weekly.
        </p>
      </div>

      {(!intel || intel.length === 0) && (
        <div className="text-center py-16 text-muted-foreground">
          <div className="text-sm">No market intel yet</div>
          <div className="text-xs mt-1">Runs automatically with each Monday slate generation</div>
        </div>
      )}

      {intel?.map((entry) => {
        const items = Array.isArray(entry.items)
          ? (entry.items as Array<{
              headline: string;
              source: string;
              url: string | null;
              relevance: string;
              buyer: string;
              genre: string;
            }>)
          : [];

        return (
          <div key={entry.id} className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-foreground">
                Week of{" "}
                {new Date(entry.week_of).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            </div>

            {entry.summary && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {entry.summary}
              </p>
            )}

            {items.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
                  Deals & Moves
                </div>
                {items.map((item, i) => (
                  <div key={i} className="flex gap-3 py-2 border-t border-border/30">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-foreground">
                        {item.url ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary transition-colors"
                          >
                            {item.headline}
                          </a>
                        ) : (
                          item.headline
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {item.relevance}
                      </div>
                    </div>
                    <div className="shrink-0 text-right space-y-0.5">
                      <div className="text-xs text-muted-foreground">{item.buyer}</div>
                      <div className="text-xs text-muted-foreground/50">{item.genre}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
