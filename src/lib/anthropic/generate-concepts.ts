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
  keywords: string | null;
  is_hot: boolean;
  sibling_group_id?: string;
  sibling_role?: "primary" | "angle_b" | "angle_c" | "angle_d";
};

export type SlateGenerationOptions = {
  type: "monday_drop" | "midweek_hot" | "manual";
  marketContext?: string;
  doNotRegenerateList: string[];
  passFeedback?: Array<{ title: string; stage: string; note: string }>;
  buyerIntel?: Array<{ content: string; source: string | null; created_at: string }>;
  targetCount?: number;
  onConceptGenerated?: (concept: GeneratedConcept, index: number) => Promise<void>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

async function betaCreate(params: {
  model: string;
  max_tokens: number;
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: Anthropic.Beta.BetaMessageParam[];
  useWebSearch?: boolean;
}): Promise<string> {
  const betas: string[] = ["prompt-caching-2024-07-31"];
  const tools: AnyRecord[] | undefined = params.useWebSearch
    ? [{ type: "web_search_20250305", name: "web_search" }]
    : undefined;

  let messages = [...params.messages];

  for (let turn = 0; turn < 8; turn++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const baseParams: any = {
      model: params.model,
      max_tokens: params.max_tokens,
      system: params.system,
      messages,
      betas,
    };
    if (tools) baseParams.tools = tools;

    const response = await anthropic.beta.messages.create(baseParams);

    const text = response.content
      .filter(b => b.type === "text")
      .map(b => (b as { type: "text"; text: string }).text)
      .join("");

    if (response.stop_reason === "max_tokens") {
      // Return whatever text we have — partial is better than throwing for non-critical calls
      if (text) {
        console.warn("[betaCreate] response truncated at max_tokens, returning partial text");
        return text.trim();
      }
      throw new Error("Claude response was truncated — max_tokens reached with no text");
    }

    if (response.stop_reason === "end_turn") {
      if (!text) throw new Error("Unexpected non-text response from Claude");
      return text.trim();
    }

    // Web search uses "server_tool_use" (server-side), not "tool_use" (client-side).
    // Results come back as "web_search_tool_result" blocks in the SAME response.
    // Just add the full assistant turn and continue — no client tool_result needed.
    if (response.stop_reason === "tool_use") {
      messages = [...messages, { role: "assistant" as const, content: response.content }];

      // Only handle client-side tool_use blocks (not server_tool_use)
      const clientToolUses = response.content.filter(b => b.type === "tool_use") as Array<{
        type: "tool_use"; id: string;
      }>;
      if (clientToolUses.length > 0) {
        messages = [
          ...messages,
          {
            role: "user" as const,
            content: clientToolUses.map(tu => ({
              type: "tool_result" as const,
              tool_use_id: tu.id,
              content: "",
            })),
          },
        ];
      }
      continue;
    }

    if (text) return text.trim();
    throw new Error(`Unexpected stop_reason: ${response.stop_reason}`);
  }

  throw new Error("betaCreate: exceeded max turns");
}

function parseJson<T>(raw: string): T {
  const jsonText = raw.startsWith("```")
    ? raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "").trim()
    : raw.trim();
  return JSON.parse(jsonText) as T;
}

// Uses web search to find real, current stories before batch generation.
// Searches specific verified publications. Returns source brief or empty string if it fails.
async function scoutRealSources(): Promise<string> {
  const prompt = `You are scouting story sources for a documentary production company. Use web search to find 40 REAL recent stories (2023–2025) that would make compelling documentary or unscripted TV content.

## SOURCE CALIBER — What kinds of publications to look for
Use the following as reference examples for the level of journalism and sourcing we want. Don't limit yourself to only these — the goal is this CALIBER and TYPE of reporting:

Major editorial (national and regional):
- New York Times, New Yorker, Texas Monthly, LA Times, Wall Street Journal, The Atlantic, ProPublica, Washington Post, Rolling Stone, New York Magazine, GQ, Esquire, Chicago Tribune, Boston Globe, Miami Herald

Specialized and underrepresented voices:
- Capital B News (Black American stories), The Marshall Project (criminal justice), Texas Observer (border/justice), Mother Jones (labor/power), Documented (immigration), Grist (environment), The 19th (gender/politics)

Local and regional:
- Any reputable city newspaper, alt-weekly, or local TV investigative unit — these often have the best untold stories
- Court records, public filings, official reports that journalists have written about

Smaller verified outlets:
- Longreads, Atavist Magazine, Belt Magazine (Midwest), Scalawag (South), High Country News (West)

Industry trades (to understand what's already been optioned/selling):
- Hollywood Reporter, Deadline Hollywood, Variety, Realscreen, The Ankler

## WHAT TO SEARCH FOR
Run multiple targeted searches across these categories:
- True crime / legal / courtroom (unsolved, overturned, institutional failure)
- Sports (athlete stories, institutional corruption, human triumph)
- Business & fraud (Ponzi schemes, corporate malfeasance, startup collapses)
- Pop culture (celebrity downfall/redemption, cultural phenomena, music industry)
- Social / human behavior (social experiments, subcultures, obsessions, belief systems)
- Human interest (extraordinary ordinary people, unusual lives, unlikely friendships)
- Food / travel / lifestyle with a compelling narrative hook
- Environment / community (place-based stories with strong characters)

For EACH story, record in this exact format:
HEADLINE: [exact headline as published]
PUBLICATION: [publication name]
DATE: [publication date]
URL: [URL exactly as found — do not modify]
WHY: [2-3 sentences on documentary potential — name the key subjects, the stakes, the systemic angle]

ONLY include stories you actually found and verified via web search. No fabrications. No composite sources. If you are not certain a story exists at a given URL, omit the URL rather than guess.

Number each entry. Format ALL 40 entries this way.`;

  try {
    const result = await betaCreate({
      model: "claude-opus-4-7",
      max_tokens: 12000,
      useWebSearch: true,
      system: [CACHED_SYSTEM],
      messages: [{ role: "user", content: prompt }],
    });
    console.log("[scoutRealSources] found sources successfully");
    return result;
  } catch (err) {
    console.warn("[scoutRealSources] web search failed, proceeding without scouted sources:", (err as Error).message);
    return "";
  }
}

const BATCH_PROMPT = (
  opts: SlateGenerationOptions,
  batchNum: number,
  batchSize: number,
  alreadyGenerated: string[],
  realSources: string
) => `
Generate exactly ${batchSize} fresh documentary/unscripted concepts for Meralta Films. These will be reviewed by Smriti Mundhra (Emmy/Oscar-nominated director) and Nina Aujla. The bar is Sundance, Hot Docs, Netflix prestige, HBO. Do NOT generate TV filler.

DO NOT generate concepts about any of these (already in development, passed, or already generated this session):
${[...opts.doNotRegenerateList, ...alreadyGenerated].map((t) => `- ${t}`).join("\n")}

${opts.passFeedback && opts.passFeedback.length > 0 ? `## TEAM FEEDBACK — LEARN FROM THESE PASS/SHELVE DECISIONS
The team has passed or shelved the following concepts and left notes explaining why. Use this feedback to avoid generating similar concepts and to understand what does NOT work for Meralta:

${opts.passFeedback.map((f) => `- "${f.title}" [${f.stage.toUpperCase()}]: ${f.note}`).join("\n")}

Internalize this feedback. Do not regenerate stories with the same weaknesses (thin access, single source, topical without characters, etc.).

` : ""}
${opts.buyerIntel && opts.buyerIntel.length > 0 ? `## DIRECT BUYER INTEL — FROM THE TEAM
The following notes were logged directly by the Meralta team from buyer meetings, conferences, and industry conversations. This is live intelligence — weight it heavily when selecting formats, buyers, and angles:

${opts.buyerIntel.map((b) => `[${new Date(b.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}${b.source ? ` · ${b.source}` : ""}]\n${b.content}`).join("\n\n")}

Use this intel to: match formats to what buyers are actively seeking, avoid formats they've signaled they're not buying, and surface the story angles most relevant to current buyer appetite.

` : ""}${realSources ? `## YOUR VERIFIED SOURCE MATERIAL — READ CAREFULLY
The following ${realSources.split("\n").filter(l => l.match(/^HEADLINE:/)).length || "40"} stories were found and verified via live web search. These are your ONLY source material.

STRICT RULE: Every concept you generate MUST trace directly to one story in this list. No exceptions.
- Do NOT use your training data to add, substitute, or invent sources.
- Do NOT composite two stories into one.
- For seed_url: copy the URL from the MATCHING entry in this list, exactly as written. If no URL is listed for that entry → null.
- For seed_text: use the publication, headline, and date from the entry. Do not invent details not in the WHY field.

${realSources}

` : `## SOURCE MODE: WEB SEARCH REQUIRED
No pre-scouted sources are available. You MUST use web search to find and verify EVERY story before generating a concept from it.
- Search first, then write the concept.
- Only include a concept if you found the actual article/report via web search in this session.
- seed_url: only include if you retrieved the page in this session and it loaded. Otherwise null.
- seed_text: use exact headline, publication, and date as found. No paraphrasing from memory.

`}
${opts.marketContext ? `## Recent Market Context\n${opts.marketContext}\n` : ""}

${opts.type === "midweek_hot" ? "These should be especially timely and irresistible. Set is_hot: true on all." : ""}
${batchNum === 0 ? "Include at least 1 concept flagged for Smriti (smriti_flag: true). Include at least 1 formatted reality concept (dating, relationship, travel, competition, or social experiment format)." : ""}
${batchNum === 1 ? "Include at least 1 formatted reality concept (dating, relationship, travel, or social experiment). Mix genres widely." : ""}
${batchNum === 2 ? "Focus on true crime, sports, or business/fraud stories with multiple confirmed subjects." : ""}
${batchNum === 3 ? "Focus on pop culture, music, food, subculture, or human interest. Include at least 1 Smriti flag candidate if not already at quota." : ""}

---

## THE ACCESS STANDARD — FILTER EVERY CONCEPT THROUGH THIS FIRST
This is Meralta's single biggest filter. A concept without real access path does not get developed.

**A concept PASSES access review only if:**
1. Central subjects have ALREADY spoken publicly — in journalism, court records, depositions, published memoirs, prior interviews, or social media. "We'd need to approach them" is NOT access.
2. OR the story is built on journalism where the reporter is a realistic co-producer candidate (the *I Am Ready, Warden* model — Keri Blakinger's Pulitzer-finalist NYT reporting was the access pathway).
3. OR an institution/archive already exists and is documentable without subject consent — public record, footage, official filings.

**access_difficulty:**
- "low" = subjects are on record and would likely welcome a documentary
- "medium" = subjects have spoken but may need relationship-building; institution access is probable
- "high" = subjects are guarded or unlikely to participate — ONLY flag if there is a clear creative workaround (observational, archival, legal-record-based) AND the story is extraordinary

**In access_required field:** Name WHO specifically needs to say yes. If it's a journalist's IP, name the journalist.

---

## QUALITY STANDARD — MEAT ON THE BONE
Every concept must have enough material to sustain the format. Thin single-character profiles or topical essays fail this standard.

A concept has "meat on the bone" when it has:
- **At least 3–5 developed characters/subjects** with documented, distinct stories
- **A real narrative arc** with genuine tension, stakes, and at minimum one significant reversal or reveal
- **Multiple journalism/IP sources** — not one article, but the ecosystem of reporting: court records, multiple profiles, a book, prior docs, a social media trail
- **A systemic dimension** — the individual story illuminates something larger about a broken or transforming institution, culture, or power structure
- **Format sustainability** — enough material for 4–6 episodes OR a very strong 90-minute feature with clear three-act structure

**Examples of what this looks like:**
- FAIL: "A look at food insecurity in Los Angeles" (topic, not story)
- PASS: "Three families in South LA who rely on the same food bank — a single mother rationing meals, a formerly middle-class family who lost everything in 2023, and the food bank director who herself grew up hungry — as the city debates cutting the program"

---

## SMRITI FLAG STANDARD — APPLY RIGOROUSLY
Flag a concept for Smriti to direct ONLY when it meets at least one of these:
- Access to a famously private or guarded person/institution who has not spoken (the *Romantics* model — Aditya Chopra, 30 years of silence)
- A story requiring her specific cultural fluency or moral framework
- A portrait of a woman navigating systems built without her in mind
- A story where the film's ethical stance IS the directorial challenge (the *I Am Ready, Warden* model — no easy moral landing, both inmate and victim's son)
- Celebrity/public figure reclamation where the subject's interiority is the film

Do NOT flag for Smriti: format-driven packaging, journalist-access-only stories, stories thin on personal interiority.
Target: ~1 out of every 5 concepts. Do NOT flag everything.

---

## SOURCE RULES — NON-NEGOTIABLE
- seed_text format: "Publication: [name], '[Exact Headline as published]', [Date]. [2-sentence summary using the real people's names and specific details from the story.]"
- seed_url: Copy from the source list above exactly as written. If not in the source list → null. A 404 is worse than no link.
- DO NOT invent sources. DO NOT composite. DO NOT rely on training data memory.
- NO South Asian or diaspora stories as primary concepts.

---

## LOGLINE STANDARD — MUST BE SPECIFIC, NOT GENERIC
A logline must name real people, real places, and a concrete story detail. It is NOT a topic description.

BAD: "A look at how the opioid crisis destroyed a small town." (topic, no people, no stakes)
BAD: "A former athlete confronts the corruption in his sport." (no names, no specifics)

GOOD: "Houston death-row inmate John Henry Ramirez and the son of his victim, Aaron Castro, are brought together by a Texas execution — forcing both men to confront whether forgiveness can coexist with justice."
GOOD: "Matchmaker Sima Taparia and her six clients in Mumbai and New Jersey navigate a system built to marry them off fast, revealing how global South Asian identity fractures under the weight of tradition and modernity."

Every logline must:
- Name the actual subjects (real people or real institution)
- Specify where this is happening
- State what is concretely at stake
- Capture the tension, not just the topic

keywords: 4–6 comma-separated tags (e.g. "obsession, Silicon Valley, tech, aging, loneliness").

---

Return ONLY a valid JSON array of exactly ${batchSize} objects. No markdown, no commentary — raw JSON array only.

Each object must have ALL these fields:
{
  "title": "string",
  "logline": "string — specific: who does what in what situation, and why it matters",
  "seed_text": "string — format: 'Publication: [name], \\'[Headline]\\', [Date]. [2-sentence summary.]'",
  "seed_url": "string or null — REAL verified URL only, otherwise null",
  "why_now": "string — why make and watch this in 2025/2026 specifically",
  "theme": "string — what the show is REALLY about at the deepest human level",
  "format": "feature_doc | limited_series | ongoing_series | anthology | reality | hybrid",
  "episode_count": "string or null",
  "runtime": "string or null",
  "tone": "string",
  "access_required": "string — name WHO specifically, and why they would say yes",
  "access_difficulty": "low | medium | high",
  "visual_approach": "string — how you would shoot it, what gives it a distinct look",
  "potential_buyers": [{"buyer": "string", "reason": "string — grounded in recent comparable sales at that buyer"}],
  "comparables": "string — real titles with brief explanation of the parallel",
  "competitive_flag": "string — who else is developing this; be honest",
  "smriti_flag": true | false,
  "smriti_flag_reason": "string — cite which of the Smriti flag criteria this meets, or 'N/A'",
  "confidence_score": 1-10,
  "triage_recommendation": "advance | shelve | kill",
  "triage_top_confirms": "string — the 2-3 things that would most validate this concept",
  "next_steps": "string — specific first actions",
  "genre": "string",
  "keywords": "string — 4-6 comma-separated tags",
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

  // Scout real sources via web search before generating
  console.log("[generateWeeklySlate] scouting real sources...");
  const realSources = await scoutRealSources();

  while (allConcepts.length < targetCount) {
    const remaining = targetCount - allConcepts.length;
    const thisBatch = Math.min(batchSize, remaining);
    const alreadyGenerated = allConcepts.map((c) => c.title);
    const batchNum = Math.floor(allConcepts.length / batchSize);

    // When scout succeeded, Claude uses the verified source list (no web search needed).
    // When scout failed (empty realSources), enable web search so Claude verifies before including.
    const raw = await betaCreate({
      model: "claude-opus-4-7",
      max_tokens: 10000,
      useWebSearch: !realSources,
      system: [CACHED_SYSTEM],
      messages: [
        {
          role: "user",
          content: BATCH_PROMPT(opts, batchNum, thisBatch, alreadyGenerated, realSources),
        },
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

This seed is a REAL source provided by the team. Build ALL viable format angles as sibling concepts (same sibling_group_id, different sibling_role).

Loglines must be specific (who does what in what situation). Keywords: 4–6 comma-separated tags.
seed_url: use the provided URL if given, otherwise null. Never fabricate a URL.

Run a competitive scan.

Return a JSON array of concept objects (same schema as weekly slate generation). Raw JSON only, no markdown.`;

  const raw = await betaCreate({
    model: "claude-sonnet-4-6",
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
    model: "claude-sonnet-4-6",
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
    model: "claude-opus-4-7",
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
Keywords: 4–6 comma-separated tags per concept.

Return a JSON array of concept objects (same schema). Raw JSON only.`;

  const raw = await betaCreate({
    model: "claude-sonnet-4-6",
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
  const sevenDaysAgo = new Date(weekOf);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split("T")[0];

  const prompt = `You are generating a market intelligence report for Meralta Films. Today is ${weekOf}. Report only news published in the past 7 days (${sevenDaysAgoStr} to ${weekOf}). Do not report anything older.

EVERYTHING must come from live web search results performed right now. Do not use training data. Do not report anything you cannot verify with a real, working URL.

## THE ONLY SOURCES TO SEARCH — these seven outlets, no others

Run each of these searches now:

**1. The Hollywood Reporter — hollywoodreporter.com**
- site:hollywoodreporter.com documentary OR unscripted OR factual after:${sevenDaysAgoStr}
- hollywoodreporter.com "documentary" deal OR greenlight OR acquisition April 2026

**2. Realscreen — realscreen.com**
- site:realscreen.com after:${sevenDaysAgoStr}
- realscreen.com documentary OR unscripted commission OR greenlight April 2026

**3. The Ankler — theankler.com**
- site:theankler.com after:${sevenDaysAgoStr}
- "the ankler" documentary OR unscripted OR streaming OR factual 2026

**4. Variety — variety.com**
- site:variety.com documentary OR unscripted OR factual after:${sevenDaysAgoStr}
- variety.com documentary deal OR greenlight OR acquisition April 2026

**5. Vanity Fair — vanityfair.com**
- site:vanityfair.com documentary OR film OR streaming after:${sevenDaysAgoStr}
- vanityfair.com documentary OR unscripted April 2026

**6. NPR The Business — KCRW**
- site:kcrw.com "the business" after:${sevenDaysAgoStr}
- kcrw.com "the business" Kim Masters 2026
- "NPR the business" documentary OR Hollywood OR streaming April 2026

**7. Deadline Hollywood — deadline.com**
- site:deadline.com documentary OR unscripted OR factual after:${sevenDaysAgoStr}
- deadline.com documentary deal OR greenlight OR acquisition April 2026

Do NOT search any other outlet. If you find a relevant item on a different site, do not include it.

## WHAT TO REPORT
From what you find across these seven outlets:
1. Deals and commissions — what got greenlit or acquired, at which buyer, what it signals
2. Buyer appetite signals — what streamers are buying or passing on
3. Format trends — docuseries, limited, reality, hybrid — what's moving
4. Any significant talent or first-look deals in documentary/unscripted
5. South Asian / Indian content activity — mandatory paragraph, note if quiet this week

## URL RULE — NON-NEGOTIABLE
- Every item MUST have a url
- The url must be copied exactly from the web search result — do not type it from memory
- If you found the article but the search result did not return a URL, do not include that item
- Zero items with null or constructed URLs — if you can't confirm the URL, drop the item
- 6–10 strong items with real URLs is better than 12 items with broken links

Return JSON:
{
  "summary": "string — 4-5 paragraph synthesis written as a senior development exec briefing the team. Specific, opinionated, actionable. Final paragraph: South Asian/Indian market activity.",
  "items": [
    {
      "headline": "string — exact headline as it appeared",
      "source": "string — Hollywood Reporter, Realscreen, The Ankler, Variety, Vanity Fair, NPR The Business, or Deadline",
      "url": "string — exact URL from search result, no exceptions",
      "relevance": "string — one sentence on why this matters for Meralta specifically",
      "buyer": "string — the network/streamer involved",
      "genre": "string",
      "date": "string — publication date"
    }
  ]
}`;

  const raw = await betaCreate({
    model: "claude-sonnet-4-6",
    max_tokens: 12000,
    useWebSearch: true,
    system: [CACHED_SYSTEM],
    messages: [{ role: "user", content: prompt }],
  });

  return parseJson(raw);
}
