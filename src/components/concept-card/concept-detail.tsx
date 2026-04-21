"use client";

import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import { ExternalLink, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConceptDetailProps {
  concept: Concept;
  allUsers: UserProfile[];
}

export function ConceptDetail({ concept }: ConceptDetailProps) {
  const buyers = Array.isArray(concept.potential_buyers)
    ? (concept.potential_buyers as Array<{ buyer: string; reason: string }>)
    : [];

  const hasCompetitiveRisk =
    concept.competitive_flag &&
    !concept.competitive_flag.toLowerCase().includes("clear") &&
    !concept.competitive_flag.toLowerCase().includes("no known");

  return (
    <div className="p-4 space-y-4 text-sm">
      {/* Competitive flag — surfaced prominently if there's risk */}
      {hasCompetitiveRisk && (
        <div className="flex gap-2 rounded-md bg-amber-500/10 border border-amber-500/20 p-3">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-medium text-amber-400 mb-0.5">
              Competitive Flag
            </div>
            <div className="text-xs text-muted-foreground">
              {concept.competitive_flag}
            </div>
          </div>
        </div>
      )}

      {/* Two-column grid for core fields */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        <Field label="Why Now" value={concept.why_now} />
        <Field label="Theme" value={concept.theme} />
        <Field label="Access Required" value={concept.access_required} />
        <Field label="Visual Approach" value={concept.visual_approach} />
        {concept.episode_count && (
          <Field label="Episodes" value={concept.episode_count} />
        )}
        {concept.runtime && <Field label="Runtime" value={concept.runtime} />}
        {concept.tone && <Field label="Tone" value={concept.tone} />}
        {concept.comparables && (
          <Field label="Comparables" value={concept.comparables} />
        )}
      </div>

      {/* Seed source */}
      {(concept.seed_text || concept.seed_url) && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            The Seed
          </div>
          {concept.seed_text && (
            <p className="text-xs text-muted-foreground">{concept.seed_text}</p>
          )}
          {concept.seed_url && (
            <a
              href={concept.seed_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              Source <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Buyers */}
      {buyers.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Potential Buyers
          </div>
          <div className="space-y-1.5">
            {buyers.map((b, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-xs font-medium text-foreground shrink-0 w-28">
                  {b.buyer}
                </span>
                <span className="text-xs text-muted-foreground">{b.reason}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Smriti flag reason */}
      {concept.smriti_flag_reason && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Smriti Flag
          </div>
          <p
            className={cn(
              "text-xs",
              concept.smriti_flag ? "text-primary" : "text-muted-foreground"
            )}
          >
            {concept.smriti_flag ? "YES — " : "NO — "}
            {concept.smriti_flag_reason}
          </p>
        </div>
      )}

      {/* Top confirms / next steps */}
      {concept.triage_top_confirms && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Top 3 Things to Confirm
          </div>
          <p className="text-xs text-muted-foreground">{concept.triage_top_confirms}</p>
        </div>
      )}

      {concept.next_steps && (
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Next Steps if Greenlit
          </div>
          <p className="text-xs text-muted-foreground">{concept.next_steps}</p>
        </div>
      )}

      {/* Competitive flag (clean) */}
      {!hasCompetitiveRisk && concept.competitive_flag && (
        <Field label="Competitive Scan" value={concept.competitive_flag} />
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="space-y-0.5">
      <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
        {label}
      </div>
      <p className="text-xs text-muted-foreground">{value}</p>
    </div>
  );
}
