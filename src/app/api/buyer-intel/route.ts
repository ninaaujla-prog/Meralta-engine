import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { BuyerIntel } from "@/lib/supabase/database.types";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data } = await supabase
    .from("buyer_intel")
    .select("*, user_profiles(display_name, avatar_color)")
    .order("created_at", { ascending: false })
    .limit(50) as { data: (BuyerIntel & { user_profiles: { display_name: string; avatar_color: string } | null })[] | null };

  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { content, source } = (await request.json()) as { content: string; source?: string };
  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });

  const { data, error } = await supabase
    .from("buyer_intel")
    .insert({ content: content.trim(), source: source?.trim() || null, added_by: user.id })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, content, source } = (await request.json()) as { id: string; content: string; source?: string };
  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });

  const { data, error } = await supabase
    .from("buyer_intel")
    .update({ content: content.trim(), source: source?.trim() || null })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = (await request.json()) as { id: string };
  await supabase.from("buyer_intel").delete().eq("id", id).eq("added_by", user.id);
  return NextResponse.json({ ok: true });
}
