// Trigger.dev v3: no webhook route needed.
// Tasks are triggered directly via tasks.trigger() from @trigger.dev/sdk/v3.
// This file exists only as a placeholder to document that fact.
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ ok: true, note: "Trigger.dev v3 — no webhook route required" });
}
