import { createClient } from "@/lib/supabase/server";
import { SlateView } from "@/components/slate/slate-view";
import type { Concept, GenerationBatch, UserProfile } from "@/lib/supabase/database.types";

export default async function HomePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: latestBatch } = (await supabase
    .from("generation_batches")
    .select("id, created_at, type, status, concepts_generated, market_intel_summary")
    .eq("status", "complete")
    .order("created_at", { ascending: false })
    .limit(1)
    .single()) as {
    data: Pick<
      GenerationBatch,
      "id" | "created_at" | "type" | "status" | "concepts_generated" | "market_intel_summary"
    > | null;
  };

  // Check if a full slate (monday_drop or manual) has already run this week
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)); // back to Monday
  weekStart.setHours(0, 0, 0, 0);
  const { data: weekBatch } = await supabase
    .from("generation_batches")
    .select("id")
    .in("type", ["monday_drop", "manual"])
    .in("status", ["complete", "running"])
    .gte("created_at", weekStart.toISOString())
    .limit(1)
    .single();
  const generatedThisWeek = !!weekBatch;

  const { data: concepts } = (await supabase
    .from("concepts")
    .select("*")
    .eq("stage", "triage")
    .order("is_hot", { ascending: false })
    .order("created_at", { ascending: false })) as { data: Concept[] | null };

  const { data: allUsers } = (await supabase
    .from("user_profiles")
    .select("*")) as { data: UserProfile[] | null };

  const { data: currentUser } = (await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user!.id)
    .single()) as { data: UserProfile | null };

  return (
    <SlateView
      concepts={concepts ?? []}
      latestBatch={latestBatch ?? null}
      currentUser={currentUser!}
      allUsers={allUsers ?? []}
      generatedThisWeek={generatedThisWeek}
    />
  );
}
