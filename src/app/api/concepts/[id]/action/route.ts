import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { tasks } from "@trigger.dev/sdk/v3";
import { viabilityResearchJob, seedProcessingJob } from "@/trigger/jobs/weekly-slate";
import type { Concept, Seed } from "@/lib/supabase/database.types";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: conceptId } = await params;
  const { action, payload } = (await request.json()) as {
    action: string;
    payload?: Record<string, unknown>;
  };

  const { data: concept } = (await supabase
    .from("concepts")
    .select("*")
    .eq("id", conceptId)
    .single()) as { data: Concept | null };

  if (!concept) {
    return NextResponse.json({ error: "Concept not found" }, { status: 404 });
  }

  await (supabase.from("concept_actions") as ReturnType<typeof supabase.from>).insert({
    concept_id: conceptId,
    user_id: user.id,
    action,
    payload: payload ?? {},
  });

  switch (action) {
    case "advance": {
      await (supabase.from("concepts") as ReturnType<typeof supabase.from>)
        .update({ stage: "viability" })
        .eq("id", conceptId);

      await tasks.trigger<typeof viabilityResearchJob>("viability-research", {
        conceptId,
        userId: user.id,
      });
      break;
    }

    case "shelve": {
      const shelveNote = payload?.note as string | undefined;
      await (supabase.from("concepts") as ReturnType<typeof supabase.from>)
        .update({ stage: "shelved", ...(shelveNote ? { pass_note: shelveNote } : {}) })
        .eq("id", conceptId);
      break;
    }

    case "kill": {
      const passNote = payload?.note as string | undefined;
      await (supabase.from("concepts") as ReturnType<typeof supabase.from>)
        .update({ stage: "pass", ...(passNote ? { pass_note: passNote } : {}) })
        .eq("id", conceptId);

      await (supabase.from("do_not_regenerate") as ReturnType<typeof supabase.from>).insert({
        title: concept.title,
        reason: "killed",
        original_concept_id: conceptId,
      });
      break;
    }

    case "need_more_info": {
      const seedRes = await (
        supabase.from("seeds") as ReturnType<typeof supabase.from>
      )
        .insert({
          raw_text: `DIG DEEPER on: ${concept.title}\n\nLogline: ${concept.logline}\n\nSource: ${concept.seed_text}`,
          submitted_by: user.id,
          status: "pending",
        })
        .select()
        .single() as { data: Seed | null };

      if (seedRes.data) {
        await tasks.trigger<typeof seedProcessingJob>("seed-processing", {
          seedId: seedRes.data.id,
        });
      }
      break;
    }

    case "reframe": {
      const reframeInstruction = payload?.format
        ? `REFRAME as ${payload.format}: ${concept.title}\n\n${concept.logline}\n\nSource: ${concept.seed_text}`
        : payload?.buyer
        ? `REFRAME for ${payload.buyer}: ${concept.title}\n\n${concept.logline}\n\nSource: ${concept.seed_text}`
        : `REFRAME all angles: ${concept.title}`;

      const seedRes = await (
        supabase.from("seeds") as ReturnType<typeof supabase.from>
      )
        .insert({
          raw_text: reframeInstruction,
          submitted_by: user.id,
          status: "pending",
        })
        .select()
        .single() as { data: Seed | null };

      if (seedRes.data) {
        await tasks.trigger<typeof seedProcessingJob>("seed-processing", {
          seedId: seedRes.data.id,
        });
      }
      break;
    }

    case "assign_point_exec": {
      const userId = payload?.userId as string | undefined;
      if (userId) {
        await (supabase.from("concepts") as ReturnType<typeof supabase.from>)
          .update({ point_exec: userId })
          .eq("id", conceptId);
      }
      break;
    }

    case "note": {
      const body = payload?.body as string | undefined;
      if (body) {
        await (supabase.from("concept_notes") as ReturnType<typeof supabase.from>).insert({
          concept_id: conceptId,
          user_id: user.id,
          body,
        });
      }
      break;
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
