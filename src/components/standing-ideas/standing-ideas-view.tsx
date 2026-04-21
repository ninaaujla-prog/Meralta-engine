"use client";

import { useState } from "react";
import { type StandingIdea, type UserProfile } from "@/lib/supabase/database.types";
import { Plus, Bookmark, ExternalLink } from "lucide-react";
import { FORMAT_LABELS } from "@/lib/utils";

interface StandingIdeasViewProps {
  ideas: StandingIdea[];
  allUsers: UserProfile[];
}

export function StandingIdeasView({ ideas: initialIdeas, allUsers }: StandingIdeasViewProps) {
  const [ideas, setIdeas] = useState<StandingIdea[]>(initialIdeas);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");

  async function addIdea() {
    if (!newTitle.trim()) return;

    const res = await fetch("/api/standing-ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle, description: newDescription }),
    });

    if (res.ok) {
      const { idea } = await res.json();
      setIdeas((prev) => [...prev, idea]);
      setNewTitle("");
      setNewDescription("");
      setAdding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Standing Ideas Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Plug-in-waiting formats. The agent watches these continuously and delivers a weekly brief on each.
          </p>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-border text-sm text-muted-foreground hover:text-foreground hover:border-border/80 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add format
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Format title..."
            className="w-full bg-transparent border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <textarea
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Description, what the agent is watching for..."
            rows={2}
            className="w-full bg-transparent border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => { setAdding(false); setNewTitle(""); setNewDescription(""); }}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={addIdea}
              disabled={!newTitle.trim()}
              className="px-3 py-1.5 bg-primary text-primary-foreground text-sm rounded disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* Ideas grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {ideas.map((idea) => {
          const brief = idea.last_brief_content as {
            talent_news?: string;
            anchor_stories?: string;
            competitive_activity?: string;
            refined_logline?: string;
          } | null;

          const pointExecUser = allUsers.find((u) => u.id === idea.point_exec);

          return (
            <div
              key={idea.id}
              className="rounded-lg border border-border bg-card p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-primary shrink-0" />
                  <h3 className="text-sm font-semibold text-foreground">{idea.title}</h3>
                </div>
                <span className="text-xs text-muted-foreground shrink-0 capitalize">
                  {idea.status.replace(/_/g, " ")}
                </span>
              </div>

              {idea.description && (
                <p className="text-xs text-muted-foreground">{idea.description}</p>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                {idea.format && (
                  <span className="text-xs bg-secondary px-2 py-0.5 rounded">
                    {FORMAT_LABELS[idea.format] ?? idea.format}
                  </span>
                )}
                {idea.target_buyers && (
                  <span className="text-xs text-muted-foreground">{idea.target_buyers}</span>
                )}
                {pointExecUser && (
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-medium text-white ml-auto"
                    style={{ backgroundColor: pointExecUser.avatar_color }}
                    title={pointExecUser.display_name}
                  >
                    {pointExecUser.display_name.charAt(0)}
                  </div>
                )}
              </div>

              {/* Latest brief */}
              {brief && (
                <div className="rounded-md bg-secondary/30 p-3 space-y-2 border border-border/50">
                  <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
                    Latest Brief
                    {idea.last_brief_at && (
                      <span className="ml-2 normal-case font-normal">
                        — {new Date(idea.last_brief_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {brief.refined_logline && (
                    <p className="text-xs text-foreground">{brief.refined_logline}</p>
                  )}
                  {brief.talent_news && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Talent: </span>
                      <span className="text-xs text-muted-foreground">{brief.talent_news}</span>
                    </div>
                  )}
                  {brief.anchor_stories && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Anchor: </span>
                      <span className="text-xs text-muted-foreground">{brief.anchor_stories}</span>
                    </div>
                  )}
                  {brief.competitive_activity && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Competition: </span>
                      <span className="text-xs text-muted-foreground">{brief.competitive_activity}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
