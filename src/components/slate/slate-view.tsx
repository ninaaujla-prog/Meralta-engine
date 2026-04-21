"use client";

import { useState, useEffect, useCallback } from "react";
import { type Concept, type UserProfile, type GenerationBatch } from "@/lib/supabase/database.types";
import { ConceptCard } from "@/components/concept-card/concept-card";
import { GenerateButton } from "./generate-button";
import { SlateFilters } from "./slate-filters";
import { createClient } from "@/lib/supabase/client";
import { FORMAT_LABELS } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface SlateViewProps {
  concepts: Concept[];
  latestBatch: Pick<GenerationBatch, "id" | "created_at" | "type" | "status" | "concepts_generated" | "market_intel_summary"> | null;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  generatedThisWeek: boolean;
}

type Filters = {
  format: string;
  smritiOnly: boolean;
  genre: string;
  recommendation: string;
};

export function SlateView({
  concepts: initialConcepts,
  latestBatch,
  currentUser,
  allUsers,
  generatedThisWeek,
}: SlateViewProps) {
  const [concepts, setConcepts] = useState<Concept[]>(initialConcepts);
  const [filters, setFilters] = useState<Filters>({
    format: "",
    smritiOnly: false,
    genre: "",
    recommendation: "",
  });
  const [generatingBatchId, setGeneratingBatchId] = useState<string | null>(null);
  const supabase = createClient();

  // Realtime subscription for live updates
  useEffect(() => {
    const channel = supabase
      .channel("slate-concepts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "concepts",
          filter: "stage=eq.triage",
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setConcepts((prev) => [payload.new as Concept, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Concept;
            if (updated.stage !== "triage") {
              // Moved out of triage — animate out
              setConcepts((prev) => prev.filter((c) => c.id !== updated.id));
            } else {
              setConcepts((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              );
            }
          } else if (payload.eventType === "DELETE") {
            setConcepts((prev) => prev.filter((c) => c.id !== (payload.old as Concept).id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleAction = useCallback(
    async (conceptId: string, action: string, payload?: Record<string, unknown>) => {
      const response = await fetch(`/api/concepts/${conceptId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });

      if (!response.ok) {
        console.error("Action failed", await response.text());
      }
    },
    []
  );

  // Filter logic
  const filteredConcepts = concepts.filter((c) => {
    if (filters.format && c.format !== filters.format) return false;
    if (filters.smritiOnly && !c.smriti_flag) return false;
    if (filters.genre && c.genre?.toLowerCase() !== filters.genre.toLowerCase()) return false;
    if (filters.recommendation && c.triage_recommendation !== filters.recommendation) return false;
    return true;
  });

  // Group siblings so we show the primary card with siblings attached
  const siblingMap = new Map<string, Concept[]>();
  const primaryConcepts: Concept[] = [];

  for (const c of filteredConcepts) {
    if (c.sibling_group_id && c.sibling_role !== "primary") {
      const existing = siblingMap.get(c.sibling_group_id) ?? [];
      siblingMap.set(c.sibling_group_id, [...existing, c]);
    } else {
      primaryConcepts.push(c);
    }
  }

  const hotCount = filteredConcepts.filter((c) => c.is_hot).length;
  const smritiCount = filteredConcepts.filter((c) => c.smriti_flag).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            This Week&apos;s Slate
          </h1>
          <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
            <span>{filteredConcepts.length} concepts at triage</span>
            {smritiCount > 0 && (
              <span className="text-primary">{smritiCount} flagged for Smriti</span>
            )}
            {hotCount > 0 && (
              <span className="text-red-400">{hotCount} HOT</span>
            )}
          </div>
        </div>
        <GenerateButton
          onBatchStarted={setGeneratingBatchId}
          generatedThisWeek={generatedThisWeek}
        />
      </div>

      {/* Generation in progress banner */}
      {generatingBatchId && (
        <div className="flex items-center gap-2 rounded-md bg-primary/10 border border-primary/20 px-4 py-3 text-sm text-primary">
          <Loader2 className="w-4 h-4 animate-spin" />
          Generating slate — concepts will appear as they&apos;re ready...
        </div>
      )}

      {/* Market intel summary */}
      {latestBatch?.market_intel_summary && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-1">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            Market Intel
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
            {latestBatch.market_intel_summary}
          </p>
        </div>
      )}

      {/* Filters */}
      <SlateFilters
        concepts={concepts}
        filters={filters}
        onChange={setFilters}
      />

      {/* Concept grid */}
      {primaryConcepts.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <div className="text-sm">No concepts at triage</div>
          <div className="text-xs mt-1">Generate the weekly slate to get started</div>
        </div>
      ) : (
        <div className="space-y-3">
          {primaryConcepts.map((concept) => (
            <div key={concept.id} className="space-y-2">
              <ConceptCard
                concept={concept}
                currentUser={currentUser}
                allUsers={allUsers}
                siblings={
                  concept.sibling_group_id
                    ? siblingMap.get(concept.sibling_group_id) ?? []
                    : []
                }
                onAction={handleAction}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
