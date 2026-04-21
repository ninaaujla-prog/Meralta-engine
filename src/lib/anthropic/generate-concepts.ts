import Anthropic from "@anthropic-ai/sdk";
import { MERALTA_SYSTEM_PROMPT } from "./system-prompt";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

// Prompt caching: system prompt marked ephemeral — cached across calls within 5-min TTL
const CACHED_SYSTEM: Anthropic.Beta.BetaTextBlockParam = {
  type: "text",
  text: MERALTA_SYSTEM_PROMPT,
  cache_control: { type: "ephemeral" },
};

export type GeneratedConcept = {
  title: string;
  logline: string;
  seed_text: string;
  seed_url: string | null;
  why_now: string;
  theme: string;
  format: "feature_doc" | "limited_series" | "ongoing_series" | "anthology" | "reality" | "hybrid";
  episode_count: string | null;
  runtime: string | null;
  tone: string;
  access_required: string;
  access_difficulty: "low" | "medium" | "high";
  visual_approach: string;
  potential_buyers: Array<{ buyer: string; reason: string }>;
  comparables: string;
  competitive_flag: string;
  smriti_flag: boolean;
  smriti_flag_reason: string;
  confidence_score: number;
  triage_recommendation: "advance" | "shelve" | "kill";
  triage_top_confirms: string;
  next_steps: string;
  genre: string;
  is_hot: boolean;
  sibling_group_id?: string;
  sibling_role?: "primary" | "angle_b" | "angle_c" | "angle_d";
};

export type SlateGenerationOptions = {
  type: "monday_drop" | "midweek_hot" | "manual";
  marketContext?: string;
  doNotRegenerateList: string[];
  targetCount?: number;
  onConceptGenerated?: (concept: GeneratedConcept, index: number) => Promise<void>;
};

const GENERATION_PROMPT = (opts: SlateGenerationOptions) => `
Generate ${opts.targetCount ?? 20} fresh documentary/unscripted concepts for Meralta Films' weekly slate.

DO NOT GENERATE concepts about any of these (already in development or passed):
${opts.doNotRegenerateList.map((t) => `- ${t}`).join("\n")}

${opts.marketContext ? `## Recent Market Context\n${opts.marketContext}\n` : ""}

${opts.type === "midweek_hot" ? "This is a mid-week HOT drop — these concepts should be especially timely and irresistible. Set is_hot: true on all of them." : ""}

Requirements:
- ${Math.round((opts.targetCount ?? 20) * 0.25)} concepts flagged for Smriti to direct (smriti_flag: true)
- At least 2 anthology concepts
- At least 2 reality/unscripted concepts
- No more than 4 feature_doc format
- At least 3 limited_series (3–6 eps) — the current sweet spot
- Sources must include a mix: high-brow publications (NYT Mag, Atlantic, New Yorker, n+1, LRB), AND low-radar (local papers, obits, court filings, academic press, niche substacks)
- Genres: mix across true crime, sports, pop culture, politics/society, business, tech, music, food, faith, family, subculture
- When a seed has multiple viable formats, generate SIBLING concepts with the same sibling_group_id but different sibling_role values. These count toward the total.

Run a competitive scan for each concept. Set competitive_flag to "CLEAR — no known competing projects" only if you are confident. Otherwise name who is working on adjacent material.

Return a JSON array. Each concept must have ALL required fields. Use null for unknowns. No markdown wrapping — raw JSON only.

Schema for each concept:
{
  "title": "string",
  "logline": "string — one sentence",
  "seed_text": "string — the article/event/IP that sparked this, with enough detail to find it",
  "seed_url": "string or null",
  "why_now": "string",
  "theme": "string — what the show is REALLY about",
  "format": "feature_doc | limited_series | ongoing_series | anthology | reality | hybrid",
  "episode_count": "string or null (e.g. '4-part series')",
  "runtime": "string or null (e.g. '90 minutes' or '45 min/ep')",
  "tone": "string",
  "access_required": "string — who needs to say yes",
  "access_difficulty": "low | medium | high",
  "visual_approach": "string — one line",
  "potential_buyers": [{"buyer": "string", "reason": "string — grounded in recent sales"}],
  "comparables": "string — 1-2 recent comps",
  "competitive_flag": "string",
  "smriti_flag": true | false,
  "smriti_flag_reason": "string — specific reason yes or no",
  "confidence_score": number 1-10,
  "triage_recommendation": "advance | shelve | kill",
  "triage_top_confirms": "string — top 3 things to confirm if advancing",
  "next_steps": "string — concrete list",
  "genre": "string",
  "is_hot": false,
  "sibling_group_id": "uuid-string or null — shared by sibling angle cards",
  "sibling_role": "primary | angle_b | angle_c | angle_d or null"
}
`;

async function betaCreate(params: {
  model: string;
  max_tokens: number;
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: Anthropic.Beta.BetaMessageParam[];
}): Promise<string> {
  const response = await anthropic.beta.messages.create({
    ...params,
    betas: ["prompt-caching-2024-07-31"],
  });
  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Claude");
  if (response.stop_reason === "max_tokens") {
    throw new Error("Claude response was truncated — max_tokens reached");
  }
  return content.text.trim();
}

function parseJson<T>(raw: string): T {
  // Strip markdown code fences if present
  const jsonText = raw.startsWith("```")
    ? raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "").trim()
    : raw.trim();
  return JSON.parse(jsonText) as T;
}

const BATCH_PROMPT = (opts: SlateGenerationOptions, batchNum: number, batchSize: number, alreadyGenerated: string[]) => `
Generate exactly ${batchSize} fresh documentary/unscripted concepts for Meralta Films.

DO NOT generate concepts about any of these (already in development, passed, or already generated this session):
${[...opts.doNotRegenerateList, ...alreadyGenerated].map((t) => `- ${t}`).join("\n")}

${opts.marketContext ? `## Recent Market Context\n${opts.marketContext}\n` : ""}

${opts.type === "midweek_hot" ? "These should be especially timely and irresistible. Set is_hot: true on all." : ""}
${batchNum === 0 ? "Include at least 1 concept flagged for Smriti (smriti_flag: true). Mix genres and formats." : ""}

Sources must include high-brow publications (NYT Mag, Atlantic, New Yorker) AND low-radar sources (local papers, obits, court filings, niche substacks).

Return ONLY a valid JSON array of exactly ${batchSize} objects. No markdown, no commentary — raw JSON array only.

Each object must have ALL these fields:
{
  "title": "string",
  "logline": "string — one sentence",
  "seed_text": "string — the article/event/IP that sparked this",
  "seed_url": "string or null",
  "why_now": "string",
  "theme": "string — what the show is REALLY about",
  "format": "feature_doc | limited_series | ongoing_series | anthology | reality | hybrid",
  "episode_count": "string or null",
  "runtime": "string or null",
  "tone": "string",
  "access_required": "string — who needs to say yes",
  "access_difficulty": "low | medium | high",
  "visual_approach": "string",
  "potential_buyers": [{"buyer": "string", "reason": "string"}],
  "comparables": "string",
  "competitive_flag": "string",
  "smriti_flag": true | false,
  "smriti_flag_reason": "string",
  "confidence_score": 1-10,
  "triage_recommendation": "advance | shelve | kill",
  "triage_top_confirms": "string",
  "next_steps": "string",
  "genre": "string",
  "is_hot": false,
  "sibling_group_id": null,
  "sibling_role": "primary"
}
`;

export async function generateWeeklySlate(
  opts: SlateGenerationOptions
): Promise<GeneratedConcept[]> {
  const targetCount = opts.targetCount ?? 20;
  const batchSize = 5;
  const allConcepts: GeneratedConcept[] = [];
  let conceptIndex = 0;

  while (allConcepts.length < targetCount) {
    const remaining = targetCount - allConcepts.length;
    const thisBatch = Math.min(batchSize, remaining);
    const alreadyGenerated = allConcepts.map((c) => c.title);
    const batchNum = Math.floor(allConcepts.length / batchSize);

    const raw = await betaCreate({
      model: "claude-opus-4-7",
      max_tokens: 8000,
      system: [CACHED_SYSTEM],
      messages: [
        { role: "user", content: BATCH_PROMPT(opts, batchNum, thisBatch, alreadyGenerated) },
      ],
    });

    let batch: GeneratedConcept[];
    try {
      batch = parseJson<GeneratedConcept[]>(raw);
    } catch (err) {
      console.error(`[generateWeeklySlate] batch ${batchNum} parse failed:`, (err as Error).message);
      console.error("Raw response (first 500 chars):", raw.substring(0, 500));
      throw err;
    }

    if (!Array.isArray(batch)) throw new Error("Expected JSON array from Claude");

    for (const concept of batch) {
      if (opts.onConceptGenerated) {
        await opts.onConceptGenerated(concept, conceptIndex);
      }
      allConcepts.push(concept);
      conceptIndex++;
    }
  }

  return allConcepts;
}

export type SeedProcessingResult = { concepts: GeneratedConcept[] };

export async function processSeed(
  seedContent: string,
  seedUrl: string | null,
  doNotRegenerateList: string[]
): Promise<SeedProcessingResult> {
  const prompt = `A team member has submitted a seed to the development inbox. Process it into Stage 1 concept cards.

Seed: ${seedContent}
${seedUrl ? `URL: ${seedUrl}` : ""}

DO NOT generate concepts about: ${doNotRegenerateList.join(", ")}

Generate ALL viable format angles as sibling concepts (same sibling_group_id, different sibling_role).
Run a competitive scan.

Return a JSON array of concept objects (same schema as weekly slate generation). Raw JSON only, no markdown.`;

  const raw = await betaCreate({
    model: "claude-opus-4-7",
    max_tokens: 8000,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return { concepts: parseJson<GeneratedConcept[]>(raw) };
}

export async function runViabilityResearch(concept: {
  title: string;
  logline: string | null;
  seed_text: string | null;
  seed_url: string | null;
  format: string | null;
  genre: string | null;
}): Promise<{
  access_rating: "low" | "medium" | "high";
  archival_assets: string;
  ip_rights: string;
  competitive_intel: string;
  buyer_landscape: Array<{ buyer: string; rank: number; reason: string }>;
  budget_considerations: string;
  recommendation: "green_light" | "conditional" | "pass";
}> {
  const prompt = `Run a full Stage 2 Viability Assessment for this concept:

Title: ${concept.title}
Logline: ${concept.logline}
Format: ${concept.format}
Genre: ${concept.genre}
Seed: ${concept.seed_text}
${concept.seed_url ? `Source: ${concept.seed_url}` : ""}

Evaluate each viability factor thoroughly:
1. Access & Key Participants — who needs to say yes, their likelihood, risk rating
2. Archival & Visual Assets — what exists, what needs to be created
3. IP & Rights Landscape — any books, articles, or other IP involved; rights status
4. Competitive Intelligence — deep scan of trade announcements, recent options, who else is developing this
5. Buyer Landscape — rank top 5 buyers with specific reasoning grounded in recent comparable sales
6. Budget & Financing — rough range, financing complexity, co-pro potential

Return JSON:
{
  "access_rating": "low | medium | high",
  "archival_assets": "string",
  "ip_rights": "string",
  "competitive_intel": "string",
  "buyer_landscape": [{"buyer": "string", "rank": 1-5, "reason": "string"}],
  "budget_considerations": "string",
  "recommendation": "green_light | conditional | pass"
}`;

  const raw = await betaCreate({
    model: "claude-opus-4-7",
    max_tokens: 4000,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return parseJson(raw);
}

export async function digDeeper(concept: {
  title: string;
  logline: string | null;
  seed_text: string | null;
  competitive_flag: string | null;
  triage_recommendation: string | null;
}): Promise<{
  sharpened_angle: string;
  additional_research: string;
  updated_competitive_flag: string;
  updated_confidence_score: number;
  updated_triage_recommendation: "advance" | "shelve" | "kill";
}> {
  const prompt = `A concept has been marked "Need More Info." Run a deeper research pass and return a sharpened angle.

Title: ${concept.title}
Current logline: ${concept.logline}
Source: ${concept.seed_text}
Current competitive flag: ${concept.competitive_flag}
Current recommendation: ${concept.triage_recommendation}

Dig deeper:
1. Sharpen the angle — find the specific story hook, the compelling entry point
2. Update competitive intelligence — fresh scan of trades and announcements
3. Find additional supporting material (related articles, similar cases, expert sources)

Return JSON:
{
  "sharpened_angle": "string — refined pitch angle",
  "additional_research": "string — new findings that strengthen or weaken the concept",
  "updated_competitive_flag": "string",
  "updated_confidence_score": number 1-10,
  "updated_triage_recommendation": "advance | shelve | kill"
}`;

  const raw = await betaCreate({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return parseJson(raw);
}

export async function reframeConcept(
  concept: {
    title: string;
    logline: string | null;
    seed_text: string | null;
    format: string | null;
    genre: string | null;
  },
  reframeTarget: { format?: string; buyer?: string }
): Promise<GeneratedConcept[]> {
  const target = reframeTarget.format
    ? `as a ${reframeTarget.format}`
    : reframeTarget.buyer
    ? `optimized for ${reframeTarget.buyer}`
    : "across multiple formats";

  const prompt = `Reframe this concept ${target}.

Title: ${concept.title}
Current logline: ${concept.logline}
Current format: ${concept.format}
Source: ${concept.seed_text}

Generate sibling concept cards for each viable angle. Set sibling_group_id to a consistent UUID across siblings.

Return a JSON array of concept objects (same schema). Raw JSON only.`;

  const raw = await betaCreate({
    model: "claude-opus-4-7",
    max_tokens: 6000,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return parseJson<GeneratedConcept[]>(raw);
}

export async function generateMarketIntel(weekOf: string): Promise<{
  summary: string;
  items: Array<{
    headline: string;
    source: string;
    url: string | null;
    relevance: string;
    buyer: string;
    genre: string;
    date: string;
  }>;
}> {
  const prompt = `Generate a market intelligence synthesis for Meralta Films for the week of ${weekOf}.

Synthesize:
1. What sold in documentary/unscripted last week, to whom, and what it signals about buyer appetite
2. Notable pick-ups, first-look deals, and greenlit projects in our space
3. Any relevant talent attachments or package moves
4. Buyer mood signals — what's on their wish lists, what categories are cold

Focus on buyers: Netflix, Amazon, Hulu, Max, Apple TV+, Disney+/NatGeo, Peacock, Paramount+.
Also note: Sundance acquisitions if recent, festival circuit buzz, podcast-to-screen adaptations.

Return JSON:
{
  "summary": "string — 3-4 paragraph synthesis in the voice of a senior development exec",
  "items": [
    {
      "headline": "string",
      "source": "string",
      "url": "string or null",
      "relevance": "string — why this matters for Meralta",
      "buyer": "string",
      "genre": "string",
      "date": "string"
    }
  ]
}`;

  const raw = await betaCreate({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return parseJson(raw);
}
