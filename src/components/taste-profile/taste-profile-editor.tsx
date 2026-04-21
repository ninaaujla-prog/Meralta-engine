"use client";

import { useState } from "react";
import { type TasteProfile } from "@/lib/supabase/database.types";
import { Save } from "lucide-react";

interface TasteProfileEditorProps {
  profile: TasteProfile | null;
}

export function TasteProfileEditor({ profile }: TasteProfileEditorProps) {
  const [content, setContent] = useState(profile?.profile_content ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await fetch("/api/taste-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Taste Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What the agent understands about Smriti&apos;s creative sensibility. Edit directly to correct or expand it.
          </p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-border text-sm text-muted-foreground hover:text-foreground hover:border-border/80 transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : saved ? "Saved" : "Save changes"}
        </button>
      </div>

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={32}
        className="w-full bg-card border border-border rounded-lg px-4 py-3 text-sm text-foreground font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring resize-none"
      />

      {profile?.derived_from && (
        <p className="text-xs text-muted-foreground/50">
          Derived from: {profile.derived_from}
        </p>
      )}
    </div>
  );
}
