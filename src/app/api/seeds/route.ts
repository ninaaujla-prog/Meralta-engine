import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { tasks } from "@trigger.dev/sdk/v3";
import { seedProcessingJob } from "@/trigger/jobs/weekly-slate";
import type { Seed } from "@/lib/supabase/database.types";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { url, rawText } = (await request.json()) as {
    url?: string;
    rawText?: string;
  };

  if (!url && !rawText) {
    return NextResponse.json({ error: "url or rawText required" }, { status: 400 });
  }

  const { data: seed, error } = (await (
    supabase.from("seeds") as ReturnType<typeof supabase.from>
  )
    .insert({
      url: url ?? null,
      raw_text: rawText ?? null,
      submitted_by: user.id,
      status: "pending",
    })
    .select()
    .single()) as { data: Seed | null; error: unknown };

  if (error || !seed) {
    return NextResponse.json({ error: "Failed to save seed" }, { status: 500 });
  }

  const handle = await tasks.trigger<typeof seedProcessingJob>("seed-processing", {
    seedId: seed.id,
  });

  return NextResponse.json({ seedId: seed.id, jobId: handle.id });
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: seeds } = (await supabase
    .from("seeds")
    .select("*")
    .order("submitted_at", { ascending: false })
    .limit(50)) as { data: Seed[] | null };

  return NextResponse.json({ seeds: seeds ?? [] });
}
