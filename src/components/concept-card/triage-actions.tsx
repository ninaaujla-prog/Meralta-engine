"use client";

import { useState } from "react";
import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import { ArrowRight, HelpCircle, RefreshCw, Archive, X, User, Send } from "lucide-react";
import { cn } from "@/lib/utils";

interface TriageActionsProps {
  concept: Concept;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}

const FORMAT_OPTIONS = [
  { value: "feature_doc", label: "Feature Doc" },
  { value: "limited_series", label: "Limited Series" },
  { value: "anthology", label: "Anthology" },
  { value: "reality", label: "Formatted Reality" },
  { value: "ongoing_series", label: "Ongoing Series" },
  { value: "hybrid", label: "Hybrid" },
];

const BUYER_OPTIONS = [
  "Netflix", "Amazon", "Hulu", "Max", "Apple TV+",
  "Disney+/NatGeo", "Peacock", "Paramount+",
];

type NoteMode = "pass" | "shelve" | null;

export function TriageActions({ concept, allUsers, onAction }: TriageActionsProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [showReframe, setShowReframe] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [noteMode, setNoteMode] = useState<NoteMode>(null);
  const [noteText, setNoteText] = useState("");

  async function act(action: string, payload?: Record<string, unknown>) {
    setLoading(action);
    try {
      await onAction(action, payload);
    } finally {
      setLoading(null);
      setShowReframe(false);
      setShowAssign(false);
    }
  }

  async function confirmPassOrShelve() {
    if (!noteMode) return;
    const action = noteMode === "pass" ? "kill" : "shelve";
    const payload = noteText.trim() ? { note: noteText.trim() } : undefined;
    setNoteMode(null);
    setNoteText("");
    await act(action, payload);
  }

  function openNoteMode(mode: NoteMode) {
    setNoteMode(mode);
    setNoteText("");
    setShowReframe(false);
    setShowAssign(false);
  }

  const isInTriage = concept.stage === "triage";
  const pointExecUser = allUsers.find((u) => u.id === concept.point_exec);

  return (
    <div className="px-5 py-3 space-y-2">
      <div className="flex items-center gap-1 flex-wrap">
        {isInTriage && (
          <Btn color="teal" loading={loading === "advance"} onClick={() => act("advance")}>
            <ArrowRight className="w-3.5 h-3.5" />
            Advance
          </Btn>
        )}
        <Btn color="blue" loading={loading === "need_more_info"} onClick={() => act("need_more_info")}>
          <HelpCircle className="w-3.5 h-3.5" />
          Need More Info
        </Btn>
        <Btn color="purple" loading={false} onClick={() => setShowReframe((v) => !v)}>
          <RefreshCw className="w-3.5 h-3.5" />
          Reframe
        </Btn>
        <Btn
          color="amber"
          loading={loading === "shelve"}
          onClick={() => noteMode === "shelve" ? setNoteMode(null) : openNoteMode("shelve")}
        >
          <Archive className="w-3.5 h-3.5" />
          Shelve
        </Btn>
        <Btn
          color="slate"
          loading={loading === "kill"}
          onClick={() => noteMode === "pass" ? setNoteMode(null) : openNoteMode("pass")}
        >
          <X className="w-3.5 h-3.5" />
          Pass
        </Btn>
        <div className="ml-auto">
          <button
            onClick={() => setShowAssign((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          >
            {pointExecUser ? (
              <div className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: pointExecUser.avatar_color }}>
                {pointExecUser.display_name.charAt(0)}
              </div>
            ) : (
              <User className="w-3.5 h-3.5" />
            )}
            {pointExecUser ? pointExecUser.display_name : "Assign"}
          </button>
        </div>
      </div>

      {/* Pass / Shelve note panel */}
      {noteMode && (
        <div className="rounded-lg bg-secondary/50 border border-border/60 p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {noteMode === "pass" ? "Why are you passing?" : "Why are you shelving?"}{" "}
            <span className="font-normal normal-case text-muted-foreground/60">(optional — helps Claude learn)</span>
          </div>
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={
              noteMode === "pass"
                ? "e.g. Access too speculative, subject unlikely to participate. Story too thin — only one source."
                : "e.g. Strong story but needs a journalist co-producer. Revisit if we find the right attachment."
            }
            rows={3}
            autoFocus
            className="w-full text-sm rounded-md border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={confirmPassOrShelve}
              disabled={!!loading}
              className={cn(
                "inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md font-medium transition-colors disabled:opacity-50",
                noteMode === "pass"
                  ? "bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                  : "bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:hover:bg-amber-900/50"
              )}
            >
              <Send className="w-3 h-3" />
              Confirm {noteMode === "pass" ? "Pass" : "Shelve"}
            </button>
            <button
              onClick={() => setNoteMode(null)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showReframe && (
        <div className="rounded-lg bg-secondary/50 border border-border/60 p-3.5 space-y-3">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Reframe as format</div>
          <div className="flex flex-wrap gap-1.5">
            {FORMAT_OPTIONS.filter((f) => f.value !== concept.format).map((f) => (
              <button key={f.value} onClick={() => act("reframe", { format: f.value })}
                className="text-xs px-2.5 py-1 rounded-md border border-border hover:border-purple-400/60 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                {f.label}
              </button>
            ))}
          </div>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Reframe for buyer</div>
          <div className="flex flex-wrap gap-1.5">
            {BUYER_OPTIONS.map((b) => (
              <button key={b} onClick={() => act("reframe", { buyer: b })}
                className="text-xs px-2.5 py-1 rounded-md border border-border hover:border-purple-400/60 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                {b}
              </button>
            ))}
          </div>
        </div>
      )}

      {showAssign && (
        <div className="rounded-lg bg-secondary/50 border border-border/60 p-3 space-y-2">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Assign point exec</div>
          <div className="flex gap-2 flex-wrap">
            {allUsers.map((u) => (
              <button key={u.id} onClick={() => act("assign_point_exec", { userId: u.id })}
                className={cn("flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border transition-colors",
                  concept.point_exec === u.id ? "border-primary text-primary bg-primary/10" : "border-border hover:border-border/80 hover:bg-secondary")}>
                <div className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: u.avatar_color }}>
                  {u.display_name.charAt(0)}
                </div>
                {u.display_name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Btn({ children, color, loading, onClick }: {
  children: React.ReactNode;
  color: "teal" | "blue" | "purple" | "amber" | "slate";
  loading: boolean;
  onClick: () => void;
}) {
  const colors = {
    teal:   "hover:bg-teal-50 hover:text-teal-700 hover:border-teal-300 dark:hover:bg-teal-500/10 dark:hover:text-teal-400 dark:hover:border-teal-500/30",
    blue:   "hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-400 dark:hover:border-blue-500/30",
    purple: "hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300 dark:hover:bg-purple-500/10 dark:hover:text-purple-400 dark:hover:border-purple-500/30",
    amber:  "hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300 dark:hover:bg-amber-500/10 dark:hover:text-amber-400 dark:hover:border-amber-500/30",
    slate:  "hover:bg-slate-100 hover:text-slate-600 hover:border-slate-300 dark:hover:bg-slate-500/10 dark:hover:text-slate-400 dark:hover:border-slate-500/30",
  };
  return (
    <button onClick={onClick} disabled={loading}
      className={cn("inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-transparent text-muted-foreground transition-all duration-150", colors[color], loading && "opacity-50 pointer-events-none")}>
      {children}
    </button>
  );
}
