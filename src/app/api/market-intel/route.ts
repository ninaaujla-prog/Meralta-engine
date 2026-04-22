import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { generateMarketIntel } from "@/lib/anthropic/generate-concepts";
import { after } from "next/server";

export const maxDuration = 60;

function serviceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const weekOf = new Date().toISOString().split("T")[0];

  after(async () => {
    const db = serviceClient();
    try {
      const intel = await generateMarketIntel(weekOf);
      // Wipe all prior market intel entries so nothing stale can surface
      await db.from("market_intel").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      await db.from("market_intel").insert({
        week_of: weekOf,
        summary: intel.summary,
        items: intel.items,
      });
      console.log("[market-intel] regenerated for", weekOf);
    } catch (err) {
      console.error("[market-intel] generation failed:", err);
    }
  });

  return NextResponse.json({ ok: true });
}
