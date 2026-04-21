"use client";

import { useState } from "react";
import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import { STAGE_LABELS, STAGE_COLORS, FORMAT_LABELS, cn, formatRelativeDate } from "@/lib/utils";

const STAGE_ORDER = [
  "triage", "viability", "development", "pitching",
  "in_prep", "delivered", "shelved", "pass",
] as const;

interface PipelineBoardProps {
  concepts: Concept[];
  currentUser: UserProfile;
  allUsers: UserProfile[];
}

export function PipelineBoard({ concepts, allUsers }: PipelineBoardProps) {
  const [expandedStages, setExpandedStages] = useState<Set<string>>(
    new Set(["triage", "viability", "development", "pitching"])
  );

  const byStage = STAGE_ORDER.reduce(
    (acc, stage) => {
      acc[stage] = concepts.filter((c) => c.stage === stage);
      return acc;
    },
    {} as Record<string, Concept[]>
  );

  function toggleStage(stage: string) {
    setExpandedStages((prev) => {
      const next = new Set(prev);
      if (next.has(stage)) next.delete(stage);
      else next.add(stage);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-foreground">Pipeline Board</h1>

      <div className="space-y-2">
        {STAGE_ORDER.map((stage) => {
          const stageConcepts = byStage[stage];
          const isExpanded = expandedStages.has(stage);

          return (
            <div key={stage} className="rounded-lg border border-border overflow-hidden">
              {/* Stage header */}
              <button
                onClick={() => toggleStage(stage)}
                className="w-full flex items-center justify-between px-4 py-3 bg-card hover:bg-secondary/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border",
                      STAGE_COLORS[stage]
                    )}
                  >
                    {STAGE_LABELS[stage]}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {stageConcepts.length} concept{stageConcepts.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <span className="text-muted-foreground text-xs">
                  {isExpanded ? "▲" : "▼"}
                </span>
              </button>

              {/* Stage rows */}
              {isExpanded && stageConcepts.length > 0 && (
                <div className="divide-y divide-border/50">
                  {stageConcepts.map((concept) => {
                    const pointExecUser = allUsers.find((u) => u.id === concept.point_exec);
                    return (
                      <div
                        key={concept.id}
                        className="px-4 py-3 flex items-center gap-4 hover:bg-secondary/20 transition-colors"
                      >
                        {/* Priority */}
                        <div className="w-4 text-xs text-muted-foreground text-center">
                          {concept.priority ?? "—"}
                        </div>

                        {/* Title + logline */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground truncate">
                              {concept.title}
                            </span>
                            {concept.smriti_flag && (
                              <span className="shrink-0 text-xs text-primary">S</span>
                            )}
                            {concept.is_hot && (
                              <span className="shrink-0 text-xs text-red-400">HOT</span>
                            )}
                          </div>
                          {concept.logline && (
                            <div className="text-xs text-muted-foreground truncate mt-0.5">
                              {concept.logline}
                            </div>
                          )}
                        </div>

                        {/* Format */}
                        <div className="w-28 text-xs text-muted-foreground shrink-0 text-right">
                          {concept.format ? FORMAT_LABELS[concept.format] : "—"}
                        </div>

                        {/* Point exec avatar */}
                        <div className="w-6 shrink-0">
                          {pointExecUser && (
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-medium text-white"
                              style={{ backgroundColor: pointExecUser.avatar_color }}
                              title={pointExecUser.display_name}
                            >
                              {pointExecUser.display_name.charAt(0)}
                            </div>
                          )}
                        </div>

                        {/* Last updated */}
                        <div className="w-20 text-xs text-muted-foreground shrink-0 text-right">
                          {formatRelativeDate(concept.updated_at)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {isExpanded && stageConcepts.length === 0 && (
                <div className="px-4 py-4 text-xs text-muted-foreground/50">
                  No concepts at this stage
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
