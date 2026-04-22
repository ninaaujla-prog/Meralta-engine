"use client";

import { useEffect, useState, useRef } from "react";
import { Trash2, Plus, Loader2, Pencil, Check, X } from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";

type IntelItem = {
  id: string;
  content: string;
  source: string | null;
  added_by: string | null;
  created_at: string;
  user_profiles: { display_name: string; avatar_color: string } | null;
};

export default function BuyerIntelPage() {
  const [items, setItems] = useState<IntelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [content, setContent] = useState("");
  const [source, setSource] = useState("");
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editSource, setEditSource] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/buyer-intel");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    const res = await fetch("/api/buyer-intel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, source }),
    });
    if (res.ok) {
      setContent("");
      setSource("");
      await load();
      contentRef.current?.focus();
    }
    setSubmitting(false);
  }

  async function remove(id: string) {
    await fetch("/api/buyer-intel", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function startEdit(item: IntelItem) {
    setEditingId(item.id);
    setEditContent(item.content);
    setEditSource(item.source ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditContent("");
    setEditSource("");
  }

  async function saveEdit(id: string) {
    if (!editContent.trim()) return;
    setSaving(true);
    const res = await fetch("/api/buyer-intel", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, content: editContent, source: editSource }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((i) => i.id === id ? { ...i, ...data.item } : i));
      cancelEdit();
    }
    setSaving(false);
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Buyer Intel</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Log meeting notes, buyer briefs, and market signals. This feeds directly into every slate generation.
        </p>
      </div>

      {/* Add intel form */}
      <form onSubmit={submit} className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Add Intel
        </div>
        <textarea
          ref={contentRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste meeting notes, buyer briefs, conference intel, or anything you heard that should shape what we develop…

Example: Matt Rosen at ABC/Hulu is looking for a Love Island-style show — female-skewing, glossy, simple premise. He's open to relationships further along, not just singles. Mentioned $1M Secret as the kind of simple hook he wants."
          rows={5}
          className="w-full text-sm rounded-md border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground/40 resize-none focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Source — e.g. Matt Rosen, ABC/Hulu · Sundance meeting · Realscreen Summit"
            className="flex-1 text-sm rounded-md border border-border bg-background px-3 py-1.5 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Save
          </button>
        </div>
      </form>

      {/* Intel log */}
      {loading && (
        <div className="text-sm text-muted-foreground text-center py-8">Loading…</div>
      )}

      {!loading && items.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <div className="text-sm">No intel logged yet</div>
          <div className="text-xs mt-1">Add your first entry above — buyer meetings, conference notes, market signals</div>
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">
            {items.length} {items.length === 1 ? "entry" : "entries"} — all fed into generation
          </div>
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-border bg-card p-4 space-y-2 group">
              {editingId === item.id ? (
                /* Edit mode */
                <div className="space-y-2">
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={5}
                    autoFocus
                    className="w-full text-sm rounded-md border border-ring bg-background px-3 py-2 text-foreground resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editSource}
                      onChange={(e) => setEditSource(e.target.value)}
                      placeholder="Source"
                      className="flex-1 text-sm rounded-md border border-border bg-background px-3 py-1.5 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      onClick={() => saveEdit(item.id)}
                      disabled={saving || !editContent.trim()}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                      Save
                    </button>
                    <button
                      onClick={cancelEdit}
                      className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-border text-muted-foreground hover:bg-secondary transition-colors"
                    >
                      <X className="w-3 h-3" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                /* View mode */
                <>
                  <div className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                    {item.content}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      {item.source && (
                        <span className="text-xs px-2 py-0.5 rounded border border-border/60 text-muted-foreground bg-secondary/50">
                          {item.source}
                        </span>
                      )}
                      {item.user_profiles && (
                        <div className="flex items-center gap-1">
                          <div
                            className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                            style={{ backgroundColor: item.user_profiles.avatar_color }}
                          >
                            {item.user_profiles.display_name.charAt(0)}
                          </div>
                          <span className="text-xs text-muted-foreground/60">{item.user_profiles.display_name}</span>
                        </div>
                      )}
                      <span className="text-xs text-muted-foreground/40">{formatRelativeDate(item.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => startEdit(item)}
                        className="text-muted-foreground/40 hover:text-foreground transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => remove(item.id)}
                        className="text-muted-foreground/40 hover:text-destructive transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
