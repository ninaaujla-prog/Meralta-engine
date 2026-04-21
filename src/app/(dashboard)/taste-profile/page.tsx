import { createClient } from "@/lib/supabase/server";
import { TasteProfileEditor } from "@/components/taste-profile/taste-profile-editor";
import type { TasteProfile } from "@/lib/supabase/database.types";

export default async function TasteProfilePage() {
  const supabase = await createClient();

  const { data: profile } = (await supabase
    .from("taste_profile")
    .select("*")
    .eq("is_active", true)
    .single()) as { data: TasteProfile | null };

  return <TasteProfileEditor profile={profile} />;
}
