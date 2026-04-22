import { task, logger } from "@trigger.dev/sdk/v3";
import { createClient } from "@supabase/supabase-js";
import {
  generateWeeklySlate,
  generateMarketIntel,
  type GeneratedConcept,
} from "@/lib/anthropic/generate-concepts";
import type { Seed, GenerationBatch } from "@/lib/supabase/database.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = ReturnType<typeof createClient<any>>;

function db(): AnySupabase {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export const weeklySlateJob = task({
  id: "weekly-slate-generation",
  maxDuration: 600,
  retry: { maxAttempts: 2 },
  run: async (payload: {
    batchId: string;
    type: "monday_drop" | "midweek_hot" | "manual";
    triggeredBy?: string;
  }) => {
    const supabase = db();
    logger.info("Starting slate generation", { batchId: payload.batchId });

    await supabase
      .from("generation_batches")
      .update({ status: "running" })
      .eq("id", payload.batchId);

    const { data: doNotRegen } = await supabase
      .from("do_not_regenerate")
      .select("title");
    const doNotRegenerateList = ((doNotRegen as { title: string }[]) ?? []).map((r) => r.title);

    const weekOf = new Date().toISOString().split("T")[0];

    let marketIntelSummary: string | undefined;
    try {
      const intel = await generateMarketIntel(weekOf);
      marketIntelSummary = intel.summary;

      await supabase.from("market_intel").insert({
        week_of: weekOf,
        summary: intel.summary,
        items: intel.items,
        generation_batch_id: payload.batchId,
      });

      logger.info("Market intel generated", { itemCount: intel.items.length });
    } catch (err) {
      logger.warn("Market intel generation failed, continuing with slate", { err });
    }

    let conceptsGenerated = 0;

    const concepts = await generateWeeklySlate({
      type: payload.type,
      marketContext: marketIntelSummary,
      doNotRegenerateList,
      targetCount: payload.type === "midweek_hot" ? 5 : 20,
      onConceptGenerated: async (concept: GeneratedConcept, index: number) => {
        logger.info(`Inserting concept ${index + 1}`, { title: concept.title });
        await insertConcept(supabase, concept, payload.batchId);
        conceptsGenerated++;
        await supabase
          .from("generation_batches")
          .update({ concepts_generated: conceptsGenerated })
          .eq("id", payload.batchId);
      },
    });

    await supabase
      .from("generation_batches")
      .update({
        status: "complete",
        concepts_generated: concepts.length,
        market_intel_summary: marketIntelSummary ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", payload.batchId);

    logger.info("Slate generation complete", {
      batchId: payload.batchId,
      conceptCount: concepts.length,
    });

    return { success: true, conceptCount: concepts.length };
  },
});

export const seedProcessingJob = task({
  id: "seed-processing",
  maxDuration: 300,
  retry: { maxAttempts: 2 },
  run: async (payload: { seedId: string }) => {
    const supabase = db();
    logger.info("Processing seed", { seedId: payload.seedId });

    const { data: seed } = (await supabase
      .from("seeds")
      .select("*")
      .eq("id", payload.seedId)
      .single()) as { data: Seed | null };

    if (!seed) throw new Error(`Seed ${payload.seedId} not found`);

    await supabase.from("seeds").update({ status: "processing" }).eq("id", payload.seedId);

    const { data: doNotRegen } = await supabase.from("do_not_regenerate").select("title");
    const doNotRegenerateList = ((doNotRegen as { title: string }[]) ?? []).map((r) => r.title);

    const { data: batch } = (await supabase
      .from("generation_batches")
      .insert({
        type: "seed_processing",
        triggered_by: seed.submitted_by,
        status: "running",
      })
      .select()
      .single()) as { data: GenerationBatch | null };

    if (!batch) throw new Error("Failed to create batch record");

    const { processSeed } = await import("@/lib/anthropic/generate-concepts");
    const { concepts } = await processSeed(
      seed.raw_text ?? seed.url ?? "",
      seed.url,
      doNotRegenerateList
    );

    for (const concept of concepts) {
      await insertConcept(supabase, concept, batch.id, payload.seedId);
    }

    await supabase
      .from("seeds")
      .update({ status: "processed", processed_at: new Date().toISOString() })
      .eq("id", payload.seedId);

    await supabase
      .from("generation_batches")
      .update({
        status: "complete",
        concepts_generated: concepts.length,
        completed_at: new Date().toISOString(),
      })
      .eq("id", batch.id);

    return { success: true, conceptCount: concepts.length };
  },
});

export const viabilityResearchJob = task({
  id: "viability-research",
  maxDuration: 300,
  retry: { maxAttempts: 2 },
  run: async (payload: { conceptId: string; userId: string }) => {
    const supabase = db();
    logger.info("Running viability research", { conceptId: payload.conceptId });

    const { data: concept } = await supabase
      .from("concepts")
      .select("*")
      .eq("id", payload.conceptId)
      .single();

    if (!concept) throw new Error(`Concept ${payload.conceptId} not found`);

    const { runViabilityResearch } = await import("@/lib/anthropic/generate-concepts");
    const result = await runViabilityResearch(
      concept as {
        title: string;
        logline: string | null;
        seed_text: string | null;
        seed_url: string | null;
        format: string | null;
        genre: string | null;
      }
    );

    await supabase
      .from("concepts")
      .update({
        viability_access_rating: result.access_rating,
        viability_archival_assets: result.archival_assets,
        viability_ip_rights: result.ip_rights,
        viability_competitive_intel: result.competitive_intel,
        viability_buyer_landscape: result.buyer_landscape,
        viability_budget_considerations: result.budget_considerations,
        viability_recommendation: result.recommendation,
        viability_researched_at: new Date().toISOString(),
      })
      .eq("id", payload.conceptId);

    await supabase.from("concept_actions").insert({
      concept_id: payload.conceptId,
      user_id: payload.userId,
      action: "viability_complete",
      payload: { recommendation: result.recommendation },
    });

    logger.info("Viability research complete", {
      conceptId: payload.conceptId,
      recommendation: result.recommendation,
    });

    return { success: true, recommendation: result.recommendation };
  },
});

async function insertConcept(
  supabase: AnySupabase,
  concept: GeneratedConcept,
  batchId: string,
  seedId?: string
) {
  const { error } = await supabase.from("concepts").insert({
    generation_batch_id: batchId,
    source_seed_id: seedId ?? null,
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
    logger.error("Failed to insert concept", { error, title: concept.title });
    throw error;
  }
}
