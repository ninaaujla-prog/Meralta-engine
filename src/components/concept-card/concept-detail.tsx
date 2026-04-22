"use client";

import { useState, useEffect } from "react";
import { type Concept, type UserProfile, type ConceptNote } from "@/lib/supabase/database.types";
import { ExternalLink, AlertTriangle, MessageSquare, Send } from "lucide-react";
import { cn, formatRelativeDate } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

interface ConceptDetailProps {
  concept: Concept;
  allUsers: UserProfile[];
  currentUser: UserProfile;
}

export function ConceptDetail({ concept, allUsers, currentUser }: ConceptDetailProps) {
  const buyers = Array.isArray(concept.potential_buyers)
    ? (concept.potential_buyers as Array<{ buyer: string; reason: string }>)
    : [];

  const hasCompetitiveRisk =
    concept.competitive_flag &&
    !concept.competitive_flag.toLowerCase().includes("clear") &&
    !concept.competitive_flag.toLowerCase().includes("no known");

  return (
    <div className="divide-y divide-border/50">
      {/* Core detail fields */}
      <div className="p-5 space-y-5">
        {/* Competitive flag — prominent if there's risk */}
        {hasCompetitiveRisk && (
          <div className="flex gap-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3.5">
            <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-0.5 uppercase tracking-wide">
                Competitive Flag
              </div>
              <p className="text-sm text-amber-800 dark:text-amber-300/80">{concept.competitive_flag}</p>
            </div>
          </div>
        )}

        {/* Why Now + Theme */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Why Now" value={concept.why_now} />
          <Field label="Theme" value={concept.theme} />
        </div>

        {/* Source */}
        {(concept.seed_text || concept.seed_url) && (
          <div className="space-y-1.5">
            <Label>Source</Label>
            {concept.seed_text && (
              <p className="text-sm text-foreground/80 leading-relaxed">{concept.seed_text}</p>
            )}
            {concept.seed_url && (
              <a
                href={concept.seed_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {concept.seed_url.replace(/^https?:\/\/(www\.)?/, "").split("?")[0]}
              </a>
            )}
          </div>
        )}

        {/* Format details */}
        {(concept.episode_count || concept.runtime || concept.tone) && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {concept.episode_count && <Field label="Episodes" value={concept.episode_count} />}
            {concept.runtime && <Field label="Runtime" value={concept.runtime} />}
            {concept.tone && <Field label="Tone" value={concept.tone} />}
          </div>
        )}

        {/* Visual approach */}
        {concept.visual_approach && (
          <Field label="Visual Approach" value={concept.visual_approach} />
        )}

        {/* Comparables */}
        {concept.comparables && (
          <Field label="Comparables" value={concept.comparables} />
        )}

        {/* Competitive scan (clean version) */}
        {!hasCompetitiveRisk && concept.competitive_flag && (
          <Field label="Competitive Scan" value={concept.competitive_flag} />
        )}

        {/* Potential buyers */}
        {buyers.length > 0 && (
          <div className="space-y-2">
            <Label>Potential Buyers</Label>
            <div className="space-y-2">
              {buyers.map((b, i) => (
                <div key={i} className="flex gap-3">
                  <span className="text-sm font-semibold text-foreground shrink-0 w-28">{b.buyer}</span>
                  <span className="text-sm text-muted-foreground">{b.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Smriti flag */}
        {concept.smriti_flag_reason && (
          <div className="space-y-1">
            <Label>Smriti Flag</Label>
            <p className={cn("text-sm", concept.smriti_flag ? "text-primary font-medium" : "text-muted-foreground")}>
              {concept.smriti_flag ? "YES — " : "NO — "}{concept.smriti_flag_reason}
            </p>
          </div>
        )}

        {/* Top confirms */}
        {concept.triage_top_confirms && (
          <Field label="Top 3 Things to Confirm" value={concept.triage_top_confirms} />
        )}

        {/* Next steps */}
        {concept.next_steps && (
          <Field label="Next Steps" value={concept.next_steps} />
        )}
      </div>

      {/* Notes section */}
      <ConceptNotes conceptId={concept.id} currentUser={currentUser} allUsers={allUsers} />
    </div>
  );
}

function ConceptNotes({
  conceptId,
  currentUser,
  allUsers,
}: {
  conceptId: string;
  currentUser: UserProfile;
  allUsers: UserProfile[];
}) {
  const [notes, setNotes] = useState<ConceptNote[]>([]);
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    supabase
      .from("concept_notes")
      .select("*")
      .eq("concept_id", conceptId)
      .order("created_at", { ascending: true })
      .then(({ data }) => setNotes((data as ConceptNote[]) ?? []));

    const channel = supabase
      .channel(`notes-${conceptId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "concept_notes", filter: `concept_id=eq.${conceptId}` },
        (payload) => setNotes((prev) => [...prev, payload.new as ConceptNote])
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conceptId]);

  async function postNote() {
    if (!body.trim()) return;
    setPosting(true);
    await supabase.from("concept_notes").insert({
      concept_id: conceptId,
      user_id: currentUser.id,
      body: body.trim(),
    });
    setBody("");
    setPosting(false);
  }

  function userFor(userId: string) {
    return allUsers.find((u) => u.id === userId);
  }

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Notes {notes.length > 0 && `(${notes.length})`}
        </span>
      </div>

      {notes.length > 0 && (
        <div className="space-y-3">
          {notes.map((note) => {
            const author = userFor(note.user_id);
            return (
              <div key={note.id} className="flex gap-3">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 mt-0.5"
                  style={{ backgroundColor: author?.avatar_color ?? "#6366f1" }}
                >
                  {author?.display_name.charAt(0) ?? "?"}
                </div>
                <div className="flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold text-foreground">{author?.display_name ?? "Unknown"}</span>
                    <span className="text-xs text-muted-foreground/60">{formatRelativeDate(note.created_at)}</span>
                  </div>
                  <p className="mt-0.5 text-sm text-foreground/80 leading-relaxed">{note.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add note */}
      <div className="space-y-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Question, thought, or next step for the team..."
          rows={2}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) postNote(); }}
          className="w-full text-sm bg-secondary/60 border border-border/60 rounded-lg px-3 py-2.5 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none transition-colors"
        />
        <div className="flex justify-end">
          <button
            onClick={postNote}
            disabled={!body.trim() || posting}
            className="inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 bg-primary text-primary-foreground rounded-md disabled:opacity-40 hover:bg-primary/90 transition-colors"
          >
            <Send className="w-3 h-3" />
            Post note
          </button>
        </div>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <Label>{label}</Label>
      <p className="text-sm text-foreground/80 leading-relaxed">{value}</p>
    </div>
  );
}
