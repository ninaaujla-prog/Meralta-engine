import { createClient } from "@/lib/supabase/server";
import { StandingIdeasView } from "@/components/standing-ideas/standing-ideas-view";
import type { StandingIdea, UserProfile } from "@/lib/supabase/database.types";

export default async function StandingIdeasPage() {
  const supabase = await createClient();

  const { data: ideas } = (await supabase
    .from("standing_ideas")
    .select("*")
    .order("created_at", { ascending: true })) as { data: StandingIdea[] | null };

  const { data: allUsers } = (await supabase
    .from("user_profiles")
    .select("*")) as { data: UserProfile[] | null };

  return <StandingIdeasView ideas={ideas ?? []} allUsers={allUsers ?? []} />;
}
