import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  generateWeeklySlate,
  generateMarketIntel,
  type GeneratedConcept,
} from "@/lib/anthropic/generate-concepts";
import type { GenerationBatch } from "@/lib/supabase/database.types";
import { after } from "next/server";

export const maxDuration = 60;

function serviceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { type, force } = (await request.json()) as {
    type: "monday_drop" | "midweek_hot" | "manual";
    force?: boolean;
  };

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  weekStart.setHours(0, 0, 0, 0);

  // Block full slate regeneration if one already ran this week (unless force=true)
  if (type !== "midweek_hot" && !force) {
    const { data: existing } = await supabase
      .from("generation_batches")
      .select("id")
      .in("type", ["monday_drop", "manual"])
      .in("status", ["complete", "running"])
      .gte("created_at", weekStart.toISOString())
      .limit(1)
      .single();
    if (existing) {
      return NextResponse.json(
        { error: "Slate already generated this week" },
        { status: 409 }
      );
    }
  }

  // force=true: wipe ALL triage-stage concepts (any week) so we start with a clean slate
  if (force && type !== "midweek_hot") {
    const db = serviceClient();
    await db.from("concepts").delete().eq("stage", "triage");
    // Also clean up all non-seed generation batches so the weekly guard resets cleanly
    await db
      .from("generation_batches")
      .delete()
      .in("type", ["monday_drop", "manual"])
      .in("status", ["complete", "running", "failed"]);
  }

  const { data: batch, error } = (await (
    supabase.from("generation_batches") as ReturnType<typeof supabase.from>
  )
    .insert({ type, triggered_by: user.id, status: "pending" })
    .select()
    .single()) as { data: GenerationBatch | null; error: unknown };

  if (error || !batch) {
    return NextResponse.json({ error: "Failed to create batch" }, { status: 500 });
  }

  // Run generation after the response is sent so the UI can start polling/streaming
  after(async () => {
    const db = serviceClient();
    const batchId = batch.id;

    await db.from("generation_batches").update({ status: "running" }).eq("id", batchId);

    const { data: doNotRegen } = await db.from("do_not_regenerate").select("title");
    const doNotRegenerateList = ((doNotRegen as { title: string }[]) ?? []).map(
      (r) => r.title
    );

    // Pull buyer intel logged by the team
    const { data: buyerIntelRows } = await db
      .from("buyer_intel")
      .select("content, source, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    const buyerIntel = (buyerIntelRows as { content: string; source: string | null; created_at: string }[]) ?? [];

    // Pull recent pass/shelve notes so Claude can learn from team feedback
    const { data: passedWithNotes } = await db
      .from("concepts")
      .select("title, stage, pass_note")
      .in("stage", ["pass", "shelved"])
      .not("pass_note", "is", null)
      .order("updated_at", { ascending: false })
      .limit(40);
    const passFeedback = ((passedWithNotes as { title: string; stage: string; pass_note: string }[]) ?? [])
      .filter((r) => r.pass_note)
      .map((r) => ({ title: r.title, stage: r.stage, note: r.pass_note }));

    const weekOf = new Date().toISOString().split("T")[0];

    let marketIntelSummary: string | undefined;
    try {
      const intel = await generateMarketIntel(weekOf);
      marketIntelSummary = intel.summary;
      await db.from("market_intel").insert({
        week_of: weekOf,
        summary: intel.summary,
        items: intel.items,
        generation_batch_id: batchId,
      });
    } catch {
      // market intel failure is non-fatal
    }

    let conceptsGenerated = 0;
    const targetCount = type === "midweek_hot" ? 5 : 20;

    try {
      const concepts = await generateWeeklySlate({
        type,
        marketContext: marketIntelSummary,
        doNotRegenerateList,
        passFeedback,
        buyerIntel,
        targetCount,
        onConceptGenerated: async (concept: GeneratedConcept, index: number) => {
          await insertConcept(db, concept, batchId);
          conceptsGenerated++;
          await db
            .from("generation_batches")
            .update({ concepts_generated: conceptsGenerated })
            .eq("id", batchId);
          console.log(`[generate] inserted concept ${index + 1}: ${concept.title}`);
        },
      });

      await db
        .from("generation_batches")
        .update({
          status: "complete",
          concepts_generated: concepts.length,
          market_intel_summary: marketIntelSummary ?? null,
          completed_at: new Date().toISOString(),
        })
        .eq("id", batchId);
    } catch (err) {
      console.error("[generate] generation failed:", err);
      await db
        .from("generation_batches")
        .update({ status: "failed" })
        .eq("id", batchId);
    }
  });

  return NextResponse.json({ batchId: batch.id });
}

async function insertConcept(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: ReturnType<typeof createServiceClient<any>>,
  concept: GeneratedConcept,
  batchId: string
) {
  const { error } = await db.from("concepts").insert({
    generation_batch_id: batchId,
    stage: "triage",
    title: concept.title,
    logline: concept.logline,
    seed_text: concept.seed_text,
    seed_url: concept.seed_url,
    why_now: concept.why_now,
    theme: concept.theme,
    format: concept.format,
    episode_count: concept.episode_count,
    runtime: concept.runtime,
    tone: concept.tone,
    access_required: concept.access_required,
    access_difficulty: concept.access_difficulty,
    visual_approach: concept.visual_approach,
    potential_buyers: concept.potential_buyers,
    comparables: concept.comparables,
    competitive_flag: concept.competitive_flag,
    smriti_flag: concept.smriti_flag,
    smriti_flag_reason: concept.smriti_flag_reason,
    confidence_score: concept.confidence_score,
    triage_recommendation: concept.triage_recommendation,
    triage_top_confirms: concept.triage_top_confirms,
    next_steps: concept.next_steps,
    genre: concept.genre,
    keywords: concept.keywords ?? null,
    is_hot: concept.is_hot ?? false,
    sibling_group_id: concept.sibling_group_id ?? null,
    sibling_role: concept.sibling_role ?? "primary",
  });
  if (error) {
    console.error("[generate] insert concept error:", error.message, concept.title);
    throw error;
  }
}
