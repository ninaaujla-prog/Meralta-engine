import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { StandingIdea } from "@/lib/supabase/database.types";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { title, description, format, target_buyers } = await request.json();

  const { data: idea, error } = (await (
    supabase.from("standing_ideas") as ReturnType<typeof supabase.from>
  )
    .insert({ title, description, format, target_buyers })
    .select()
    .single()) as { data: StandingIdea | null; error: unknown };

  if (error) return NextResponse.json({ error: "Failed to create idea" }, { status: 500 });

  return NextResponse.json({ idea });
}
