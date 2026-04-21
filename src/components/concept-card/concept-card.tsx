"use client";

import { useState } from "react";
import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import {
  cn,
  FORMAT_LABELS,
  RECOMMENDATION_COLORS,
  formatRelativeDate,
} from "@/lib/utils";
import { ConceptDetail } from "./concept-detail";
import { TriageActions } from "./triage-actions";

interface ConceptCardProps {
  concept: Concept;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  siblings?: Concept[];
  onAction: (
    conceptId: string,
    action: string,
    payload?: Record<string, unknown>
  ) => Promise<void>;
}

export function ConceptCard({
  concept,
  currentUser,
  allUsers,
  siblings = [],
  onAction,
}: ConceptCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [exiting, setExiting] = useState(false);

  const buyers = Array.isArray(concept.potential_buyers)
    ? (concept.potential_buyers as Array<{ buyer: string; reason: string }>)
    : [];

  const pointExecUser = allUsers.find((u) => u.id === concept.point_exec);

  async function handleAction(action: string, payload?: Record<string, unknown>) {
    if (action === "kill" || action === "shelve") {
      setExiting(true);
      await new Promise((r) => setTimeout(r, 280));
    }
    await onAction(concept.id, action, payload);
  }

  return (
    <>
      <div
        className={cn(
          "group relative rounded-lg border bg-card transition-all duration-200",
          exiting && "animate-slide-out pointer-events-none",
          concept.is_hot
            ? "border-red-500/40 hot-glow"
            : "border-border hover:border-border/80",
          expanded ? "shadow-lg" : "hover:shadow-md"
        )}
      >
        {/* HOT badge */}
        {concept.is_hot && (
          <div className="absolute -top-2 -right-2 z-10">
            <span className="inline-flex items-center rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white animate-hot-pulse">
              HOT
            </span>
          </div>
        )}

        {/* Card header */}
        <div
          className="p-4 cursor-pointer"
          onClick={() => setExpanded((v) => !v)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              {/* Title row */}
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-foreground truncate">
                  {concept.title}
                </h3>
                {concept.smriti_flag && (
                  <span className="shrink-0 inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary border border-primary/20">
                    Smriti
                  </span>
                )}
                {siblings.length > 0 && (
                  <span className="shrink-0 inline-flex items-center rounded-full bg-purple-500/10 px-2 py-0.5 text-xs text-purple-400 border border-purple-500/20">
                    {siblings.length + 1} angles
                  </span>
                )}
              </div>

              {/* Logline */}
              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                {concept.logline}
              </p>
            </div>

            {/* Right-side metadata */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              {concept.triage_recommendation && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border uppercase tracking-wide",
                    RECOMMENDATION_COLORS[concept.triage_recommendation]
                  )}
                >
                  {concept.triage_recommendation}
                </span>
              )}
              {concept.confidence_score !== null && (
                <div className="flex items-center gap-1">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          "w-1 h-3 rounded-sm",
                          i < (concept.confidence_score ?? 0)
                            ? "bg-primary"
                            : "bg-border"
                        )}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {concept.confidence_score}/10
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Metadata row */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {concept.format && (
              <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                {FORMAT_LABELS[concept.format] ?? concept.format}
              </span>
            )}
            {concept.genre && (
              <span className="text-xs text-muted-foreground">{concept.genre}</span>
            )}
            {buyers.slice(0, 2).map((b) => (
              <span
                key={b.buyer}
                className="text-xs text-muted-foreground border border-border/50 px-1.5 py-0.5 rounded"
              >
                {b.buyer}
              </span>
            ))}
            {concept.access_difficulty && (
              <span
                className={cn(
                  "text-xs px-1.5 py-0.5 rounded",
                  concept.access_difficulty === "low"
                    ? "text-green-400"
                    : concept.access_difficulty === "medium"
                    ? "text-amber-400"
                    : "text-red-400"
                )}
              >
                Access: {concept.access_difficulty}
              </span>
            )}
            {pointExecUser && (
              <div className="flex items-center gap-1 ml-auto">
                <div
                  className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-medium text-white"
                  style={{ backgroundColor: pointExecUser.avatar_color }}
                  title={pointExecUser.display_name}
                >
                  {pointExecUser.display_name.charAt(0)}
                </div>
              </div>
            )}
            <span className="text-xs text-muted-foreground/50 ml-auto">
              {formatRelativeDate(concept.created_at)}
            </span>
          </div>
        </div>

        {/* Triage action bar (always visible on hover, prominent) */}
        <div
          className={cn(
            "border-t border-border/50 transition-all duration-150",
            expanded ? "block" : "block"
          )}
        >
          <TriageActions
            concept={concept}
            currentUser={currentUser}
            allUsers={allUsers}
            onAction={handleAction}
            compact={!expanded}
          />
        </div>

        {/* Expanded detail */}
        {expanded && (
          <div className="border-t border-border/50">
            <ConceptDetail concept={concept} allUsers={allUsers} />
          </div>
        )}
      </div>

      {/* Sibling cards (indented) */}
      {expanded && siblings.length > 0 && (
        <div className="ml-6 space-y-2 border-l-2 border-purple-500/20 pl-4">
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
