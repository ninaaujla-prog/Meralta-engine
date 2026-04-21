"use client";

import { useState } from "react";
import { type Concept, type UserProfile } from "@/lib/supabase/database.types";
import {
  ArrowRight,
  HelpCircle,
  RefreshCw,
  Archive,
  X,
  MessageSquare,
  User,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TriageActionsProps {
  concept: Concept;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  compact?: boolean;
}

const FORMAT_OPTIONS = [
  { value: "feature_doc", label: "Feature Doc" },
  { value: "limited_series", label: "Limited Series" },
  { value: "anthology", label: "Anthology" },
  { value: "reality", label: "Reality / Unscripted" },
  { value: "ongoing_series", label: "Ongoing Series" },
  { value: "hybrid", label: "Hybrid" },
];

const BUYER_OPTIONS = [
  "Netflix", "Amazon", "Hulu", "Max", "Apple TV+",
  "Disney+/NatGeo", "Peacock", "Paramount+",
];

export function TriageActions({
  concept,
  currentUser,
  allUsers,
  onAction,
  compact = false,
}: TriageActionsProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [showReframe, setShowReframe] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [noteText, setNoteText] = useState("");

  async function act(action: string, payload?: Record<string, unknown>) {
    setLoading(action);
    try {
      await onAction(action, payload);
    } finally {
      setLoading(null);
      setShowReframe(false);
      setShowNote(false);
      setShowAssign(false);
    }
  }

  const isInTriage = concept.stage === "triage";

  return (
    <div className="px-4 py-2.5 space-y-2">
      {/* Primary action row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {isInTriage && (
          <ActionBtn
            icon={ArrowRight}
            label="Advance"
            color="green"
            loading={loading === "advance"}
            onClick={() => act("advance")}
          />
        )}
        <ActionBtn
          icon={HelpCircle}
          label="Need More Info"
          color="blue"
          loading={loading === "need_more_info"}
          onClick={() => act("need_more_info")}
        />
        <ActionBtn
          icon={RefreshCw}
          label="Reframe"
          color="purple"
          loading={false}
          onClick={() => setShowReframe((v) => !v)}
        />
        <ActionBtn
          icon={Archive}
          label="Shelve"
          color="zinc"
          loading={loading === "shelve"}
          onClick={() => act("shelve")}
        />
        <ActionBtn
          icon={X}
          label="Kill"
          color="red"
          loading={loading === "kill"}
          onClick={() => act("kill")}
        />
        <div className="ml-auto flex items-center gap-1.5">
          <ActionBtn
            icon={User}
            label={concept.point_exec ? "Reassign" : "Assign"}
            color="zinc"
            loading={false}
            onClick={() => setShowAssign((v) => !v)}
          />
          <ActionBtn
            icon={MessageSquare}
            label="Note"
            color="zinc"
            loading={false}
            onClick={() => setShowNote((v) => !v)}
          />
        </div>
      </div>

      {/* Reframe sub-menu */}
      {showReframe && (
        <div className="bg-secondary/50 rounded-md p-3 space-y-3 border border-border/50">
          <div className="text-xs text-muted-foreground font-medium">
            Reframe as format:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FORMAT_OPTIONS.filter((f) => f.value !== concept.format).map((f) => (
              <button
                key={f.value}
                onClick={() => act("reframe", { format: f.value })}
                className="text-xs px-2.5 py-1 rounded border border-border hover:border-purple-500/50 hover:text-purple-400 transition-colors"
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="text-xs text-muted-foreground font-medium">
            Reframe for buyer:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BUYER_OPTIONS.map((b) => (
              <button
                key={b}
                onClick={() => act("reframe", { buyer: b })}
                className="text-xs px-2.5 py-1 rounded border border-border hover:border-purple-500/50 hover:text-purple-400 transition-colors"
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Assign point exec */}
      {showAssign && (
        <div className="bg-secondary/50 rounded-md p-3 space-y-2 border border-border/50">
          <div className="text-xs text-muted-foreground font-medium">
            Assign Point Exec:
          </div>
          <div className="flex gap-2">
            {allUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => act("assign_point_exec", { userId: u.id })}
                className={cn(
                  "flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border transition-colors",
                  concept.point_exec === u.id
                    ? "border-primary text-primary bg-primary/10"
                    : "border-border hover:border-border/80"
                )}
              >
                <div
                  className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-medium text-white"
                  style={{ backgroundColor: u.avatar_color }}
                >
                  {u.display_name.charAt(0)}
                </div>
                {u.display_name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Note input */}
      {showNote && (
        <div className="space-y-2">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a note visible to the team..."
            rows={2}
            className="w-full text-xs bg-secondary/50 border border-border/50 rounded-md px-3 py-2 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => { setShowNote(false); setNoteText(""); }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (noteText.trim()) act("note", { body: noteText.trim(), userId: currentUser.id });
                setNoteText("");
              }}
              disabled={!noteText.trim() || loading === "note"}
              className="text-xs px-3 py-1 bg-primary text-primary-foreground rounded disabled:opacity-50"
            >
              Post note
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionBtn({
  icon: Icon,
  label,
  color,
  loading,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  color: "green" | "blue" | "purple" | "red" | "zinc" | "amber";
  loading: boolean;
  onClick: () => void;
}) {
  const colorMap = {
    green: "hover:bg-green-500/10 hover:text-green-400 hover:border-green-500/30",
    blue: "hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/30",
    purple: "hover:bg-purple-500/10 hover:text-purple-400 hover:border-purple-500/30",
    red: "hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30",
    zinc: "hover:bg-zinc-500/10 hover:text-zinc-300 hover:border-zinc-500/30",
    amber: "hover:bg-amber-500/10 hover:text-amber-400 hover:border-amber-500/30",
  };

  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-transparent",
        "text-muted-foreground transition-all duration-150",
        colorMap[color],
        loading && "opacity-50 pointer-events-none"
      )}
    >
      <Icon className="w-3 h-3" />
      {label}
    </button>
  );
}
