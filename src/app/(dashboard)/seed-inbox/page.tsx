import { createClient } from "@/lib/supabase/server";
import { SeedInboxView } from "@/components/seed-inbox/seed-inbox-view";
import type { Seed } from "@/lib/supabase/database.types";

export default async function SeedInboxPage() {
  const supabase = await createClient();

  const { data: seeds } = (await supabase
    .from("seeds")
    .select("*")
    .order("submitted_at", { ascending: false })
    .limit(50)) as { data: Seed[] | null };

  return <SeedInboxView seeds={seeds ?? []} />;
}
