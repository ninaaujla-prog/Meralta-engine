import { NextResponse } from "next/server";
import { tasks } from "@trigger.dev/sdk/v3";
import { weeklySlateJob } from "@/trigger/jobs/weekly-slate";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export const runtime = "edge";

export async function GET(request: Request) {
  // Verify this is Vercel's cron (in production, Vercel sends Authorization header)
  const authHeader = request.headers.get("authorization");
  if (
    process.env.NODE_ENV === "production" &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: batch } = await supabase
    .from("generation_batches")
    .insert({ type: "monday_drop", status: "pending" })
    .select()
    .single();

  if (!batch) {
    return NextResponse.json({ error: "Failed to create batch" }, { status: 500 });
  }

  const handle = await tasks.trigger<typeof weeklySlateJob>("weekly-slate-generation", {
    batchId: batch.id,
    type: "monday_drop",
  });

  await supabase
    .from("generation_batches")
    .update({ trigger_job_id: handle.id })
    .eq("id", batch.id);

  return NextResponse.json({ ok: true, batchId: batch.id, jobId: handle.id });
}
