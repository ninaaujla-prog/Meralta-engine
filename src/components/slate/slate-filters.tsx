"use client";

import { type Concept } from "@/lib/supabase/database.types";
import { FORMAT_LABELS } from "@/lib/utils";

interface SlateFiltersProps {
  concepts: Concept[];
  filters: {
    format: string;
    smritiOnly: boolean;
    genre: string;
    recommendation: string;
  };
  onChange: (filters: SlateFiltersProps["filters"]) => void;
}

export function SlateFilters({ concepts, filters, onChange }: SlateFiltersProps) {
  const formats = [...new Set(concepts.map((c) => c.format).filter(Boolean))];
  const genres = [
    ...new Set(concepts.map((c) => c.genre?.toLowerCase()).filter(Boolean)),
  ].sort();

  const hasActiveFilters =
    filters.format || filters.smritiOnly || filters.genre || filters.recommendation;

  return (
    <div className="flex items-center gap-2 flex-wrap text-sm">
      {/* Smriti toggle */}
      <button
        onClick={() => onChange({ ...filters, smritiOnly: !filters.smritiOnly })}
        className={`px-3 py-1 rounded-full border text-xs transition-colors ${
          filters.smritiOnly
            ? "bg-primary/15 border-primary/30 text-primary"
            : "border-border text-muted-foreground hover:text-foreground"
        }`}
      >
        Smriti only
      </button>

      {/* Format filter */}
      <select
        value={filters.format}
        onChange={(e) => onChange({ ...filters, format: e.target.value })}
        className="text-xs bg-card border border-border rounded px-2 py-1 text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <option value="">All formats</option>
        {formats.map((f) => (
          <option key={f} value={f!}>
            {FORMAT_LABELS[f!] ?? f}
          </option>
        ))}
      </select>

      {/* Recommendation filter */}
      <select
        value={filters.recommendation}
        onChange={(e) => onChange({ ...filters, recommendation: e.target.value })}
        className="text-xs bg-card border border-border rounded px-2 py-1 text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <option value="">All recommendations</option>
        <option value="advance">ADVANCE</option>
        <option value="shelve">SHELVE</option>
        <option value="kill">KILL</option>
      </select>

      {/* Genre filter */}
      {genres.length > 0 && (
        <select
          value={filters.genre}
          onChange={(e) => onChange({ ...filters, genre: e.target.value })}
          className="text-xs bg-card border border-border rounded px-2 py-1 text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g} value={g!}>
              {g}
            </option>
          ))}
        </select>
      )}

      {hasActiveFilters && (
        <button
          onClick={() =>
            onChange({ format: "", smritiOnly: false, genre: "", recommendation: "" })
          }
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Clear
        </button>
      )}
    </div>
  );
}
