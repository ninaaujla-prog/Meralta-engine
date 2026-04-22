"use client";

import { useState } from "react";
import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import { cn, FORMAT_LABELS, formatRelativeDate } from "@/lib/utils";
import { ConceptDetail } from "./concept-detail";
import { TriageActions } from "./triage-actions";
import { ExternalLink, ChevronDown, ChevronUp, Search } from "lucide-react";

interface ConceptCardProps {
  concept: Concept;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  siblings?: Concept[];
  onAction: (conceptId: string, action: string, payload?: Record<string, unknown>) => Promise<void>;
}

export function ConceptCard({ concept, currentUser, allUsers, siblings = [], onAction }: ConceptCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [exiting, setExiting] = useState(false);

  const buyers = Array.isArray(concept.potential_buyers)
    ? (concept.potential_buyers as Array<{ buyer: string; reason: string }>)
    : [];

  const keywords = concept.keywords
    ? concept.keywords.split(",").map((k) => k.trim()).filter(Boolean)
    : [];

  const formatLabel = concept.format ? (FORMAT_LABELS[concept.format] ?? concept.format) : null;
  const formatDetail = [formatLabel, concept.episode_count].filter(Boolean).join(" · ");

  async function handleAction(action: string, payload?: Record<string, unknown>) {
    if (action === "kill" || action === "shelve") {
      setExiting(true);
      await new Promise((r) => setTimeout(r, 280));
    }
    await onAction(concept.id, action, payload);
  }

  return (
    <>
      <div className={cn(
        "group rounded-xl border bg-card shadow-sm transition-all duration-200",
        exiting && "animate-slide-out pointer-events-none",
        expanded ? "shadow-md" : "hover:shadow-md",
        "border-border"
      )}>
        {/* Card header — always visible */}
        <div className="p-5 cursor-pointer" onClick={() => setExpanded((v) => !v)}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              {/* Title + badges */}
              <div className="flex items-start gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-foreground leading-snug">
                  {concept.title}
                </h3>
                {concept.smriti_flag && (
                  <span className="shrink-0 mt-0.5 inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary border border-primary/20">
                    Smriti
                  </span>
                )}
                {siblings.length > 0 && (
                  <span className="shrink-0 mt-0.5 inline-flex items-center rounded-md bg-purple-500/10 px-2 py-0.5 text-xs text-purple-600 dark:text-purple-400 border border-purple-500/20">
                    {siblings.length + 1} angles
                  </span>
                )}
              </div>

              {/* Genre · Format */}
              {(concept.genre || formatDetail) && (
                <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  {concept.genre && <span>{concept.genre}</span>}
                  {concept.genre && formatDetail && <span>·</span>}
                  {formatDetail && <span>{formatDetail}</span>}
                </div>
              )}
            </div>

            {/* Expand toggle */}
            <div className="flex items-center gap-2 shrink-0">
              {expanded
                ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
                : <ChevronDown className="w-4 h-4 text-muted-foreground" />
              }
            </div>
          </div>

          {/* Logline */}
          {concept.logline && (
            <p className={cn(
              "mt-3 text-sm text-foreground leading-relaxed",
              expanded ? "" : "line-clamp-3"
            )}>
              {concept.logline}
            </p>
          )}

          {/* Source link or search */}
          {(concept.seed_url || concept.seed_text) && (
            <div className="mt-2">
              {concept.seed_url ? (
                <a
                  href={concept.seed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  {concept.seed_url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
                </a>
              ) : concept.seed_text ? (
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(concept.seed_text.slice(0, 120))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                  title="Search for this source"
                >
                  <Search className="w-3 h-3" />
                  Search source
                </a>
              ) : null}
            </div>
          )}

          {/* Keywords */}
          {keywords.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {keywords.map((kw) => (
                <span key={kw} className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border/60">
                  {kw}
                </span>
              ))}
            </div>
          )}

          {/* Buyers row */}
          {buyers.length > 0 && (
            <div className="mt-3 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-muted-foreground/60 uppercase tracking-wide font-medium">Buyers:</span>
              {buyers.map((b) => (
                <span key={b.buyer} className="text-xs px-2 py-0.5 rounded border border-border/60 text-muted-foreground bg-secondary/50">
                  {b.buyer}
                </span>
              ))}
              <span className="text-xs text-muted-foreground/40 ml-auto">
                {formatRelativeDate(concept.created_at)}
              </span>
            </div>
          )}
        </div>

        {/* Triage actions */}
        <div className="border-t border-border/60">
          <TriageActions
            concept={concept}
            currentUser={currentUser}
            allUsers={allUsers}
            onAction={handleAction}
          />
        </div>

        {/* Expanded detail */}
        {expanded && (
          <div className="border-t border-border/60">
            <ConceptDetail concept={concept} allUsers={allUsers} currentUser={currentUser} />
          </div>
        )}
      </div>

      {/* Sibling cards */}
      {expanded && siblings.length > 0 && (
        <div className="ml-8 space-y-2 border-l-2 border-purple-500/20 pl-4">
          {siblings.map((sibling) => (
            <ConceptCard
              key={sibling.id}
              concept={sibling}
              currentUser={currentUser}
              allUsers={allUsers}
              onAction={onAction}
            />
          ))}
        </div>
      )}
    </>
  );
}
