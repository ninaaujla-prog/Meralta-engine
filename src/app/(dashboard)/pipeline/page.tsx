import { createClient } from "@/lib/supabase/server";
import { PipelineBoard } from "@/components/pipeline-board/pipeline-board";
import type { Concept, UserProfile } from "@/lib/supabase/database.types";

export default async function PipelinePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: concepts } = (await supabase
    .from("concepts")
    .select("*")
    .not("stage", "in", '("triage")')
    .order("updated_at", { ascending: false })) as { data: Concept[] | null };

  const { data: triageConcepts } = (await supabase
    .from("concepts")
    .select("*")
    .eq("stage", "triage")
    .order("is_hot", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10)) as { data: Concept[] | null };

  const { data: allUsers } = (await supabase
    .from("user_profiles")
    .select("*")) as { data: UserProfile[] | null };

  const { data: currentUser } = (await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user!.id)
    .single()) as { data: UserProfile | null };

  const allConcepts = [...(triageConcepts ?? []), ...(concepts ?? [])];

  return (
    <PipelineBoard
      concepts={allConcepts}
      currentUser={currentUser!}
      allUsers={allUsers ?? []}
    />
  );
}
