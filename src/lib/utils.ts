import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatRelativeDate(date: string | Date) {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

export const FORMAT_LABELS: Record<string, string> = {
  feature_doc: "Feature Doc",
  limited_series: "Limited Series",
  ongoing_series: "Ongoing Series",
  anthology: "Anthology",
  reality: "Formatted Reality",
  hybrid: "Hybrid",
};

export const STAGE_LABELS: Record<string, string> = {
  triage: "Triage",
  viability: "Viability",
  development: "Development",
  pitching: "Pitching",
  in_prep: "In Prep",
  delivered: "Delivered",
  shelved: "Shelved",
  pass: "Pass",
};

export const STAGE_COLORS: Record<string, string> = {
  triage: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  viability: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  development: "bg-green-500/10 text-green-400 border-green-500/20",
  pitching: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  in_prep: "bg-pink-500/10 text-pink-400 border-pink-500/20",
  delivered: "bg-teal-500/10 text-teal-400 border-teal-500/20",
  shelved: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
  pass: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

export const RECOMMENDATION_COLORS: Record<string, string> = {
  advance: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:text-teal-400",
  shelve: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400",
  kill: "bg-slate-500/10 text-slate-500 border-slate-500/20 dark:text-slate-400",
  green_light: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:text-teal-400",
  conditional: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400",
  pass: "bg-slate-500/10 text-slate-500 border-slate-500/20 dark:text-slate-400",
};
