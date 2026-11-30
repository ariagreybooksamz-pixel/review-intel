import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.OPENAI_MODEL!;
// Optional: set OPENAI_REASONING_EFFORT=minimal in env to make reasoning models faster
const EXTRA = process.env.OPENAI_REASONING_EFFORT ? { reasoning_effort: process.env.OPENAI_REASONING_EFFORT } : {};

const SYSTEM = `You analyze Amazon product reviews for a product-research tool.
For each numbered review extract tags in three lists: complaints (problems the buyer reports), missing_features (things the buyer wishes the product had), praise (things the buyer liked).
Each tag is {"theme": ..., "evidence": ...}.
- theme: a short lowercase English label for a product attribute a seller could act on, such as quality, durability, size, fit, price, packaging, battery life, brightness, ease of use, appearance, safety, instructions, missing parts. Do NOT tag general sentiment, purchase intent, who it was bought for, gift occasions or shipping speed.
- evidence: the exact phrase from that same review that supports the tag (max 15 words), translated to English if the review is in another language.
Reviews may be in any language. Only include what is explicitly stated. Use empty arrays if none. No personal information.
Return JSON: {"items":[{"review_index":0,"complaints":[{"theme":"","evidence":""}],"missing_features":[],"praise":[]}]}`;

const Tag = z.union([
  z.string().transform((t) => ({ theme: t, evidence: "" })),
  z.object({ theme: z.string(), evidence: z.string().default("") }),
]);

const TagSchema = z.object({
  items: z.array(
    z.object({
      review_index: z.number(),
      complaints: z.array(Tag),
      missing_features: z.array(Tag),
      praise: z.array(Tag),
    })
  ),
});

export async function tagReviews(reviews: { body: string; rating?: number | null }[]) {
  const numbered = reviews.map((r, i) => `[${i}] (${r.rating ?? "?"} stars) ${r.body}`).join("\n\n");
  const res = await client.chat.completions.create({
    model: MODEL,
    ...(EXTRA as object),
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: numbered },
    ],
  });
  return TagSchema.parse(JSON.parse(res.choices[0].message.content ?? "{}"));
}

const BRIEF_SYSTEM = `You write a one-page product improvement brief for an Amazon private-label seller.
You receive JSON with a product title, number of reviews analysed, and ranked themes (kind: complaint, missing_feature or praise, with mention counts).
Each theme has mentions (number of reviews) and percent of reviews. Themes mentioned in only one review are omitted on purpose, so do not speculate about them. If reviewCount is under 10, begin the Snapshot with "Low sample" and say the percentages are rough.
Write in English with these sections: Snapshot, What buyers love, Pain points (ranked, with percent), Opportunities (build this better), Suggested listing bullets (3 to 5, based on praise), Caveats.
Use only the data given. Do not invent numbers or quotes. In Caveats, mention the sample size and that the reviews were supplied by the user, so they may not represent all buyers.`;

export async function writeBrief(
  title: string,
  themes: { kind: string; theme: string; mentions: number; percent?: number }[],
  reviewCount: number
) {
  const res = await client.chat.completions.create({
    model: MODEL,
    ...(EXTRA as object),
    messages: [
      { role: "system", content: BRIEF_SYSTEM },
      { role: "user", content: JSON.stringify({ title, reviewCount, themes }) },
    ],
  });
  return res.choices[0].message.content ?? "";
}

const MergeSchema = z.object({ groups: z.array(z.object({ name: z.string(), members: z.array(z.string()) })) });

// Groups near-duplicate themes (e.g. "short battery life" and "batteries die fast")
export async function mergeThemes(themes: string[]): Promise<Record<string, string>> {
  if (themes.length < 2) return {};
  try {
    const res = await client.chat.completions.create({
      model: MODEL,
    ...(EXTRA as object),
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Group theme labels that mean the same thing. Never group different problems together.
Return JSON: {"groups":[{"name":"short canonical name","members":["exact input labels"]}]}.
Every input label must appear in exactly one group.`,
        },
        { role: "user", content: JSON.stringify(themes) },
      ],
    });
    const parsed = MergeSchema.parse(JSON.parse(res.choices[0].message.content ?? "{}"));
    const map: Record<string, string> = {};
    for (const g of parsed.groups) for (const m of g.members) map[m] = g.name.trim().toLowerCase();
    return map;
  } catch {
    return {};
  }
}

const ListingSchema = z.object({
  title: z.string(),
  bullets: z.array(z.string()),
  description: z.string(),
  improvements: z.array(z.object({ change: z.string(), reason: z.string(), impact: z.string(), effort: z.string() })),
});

const LISTING_SYSTEM = `You are an Amazon listing and product development expert.
Input JSON has the current product (title, brand, price, bullets, specs) and ranked review themes (kind: complaint, missing_feature, praise; mentions; percent of reviews).
Return JSON: {"title": string (max 180 chars), "bullets": [5 strings], "description": string (120-200 words), "improvements": [{"change": string, "reason": string, "impact": "high|medium|low", "effort": "low|medium|high"}]}.
Rules:
- Listing copy may only state facts found in the current product data or praised in reviews. Never invent specs, certifications, materials, safety or medical claims.
- Do not claim a problem is fixed in the copy. Put fixes under improvements.
- Bullets start with a short benefit phrase in capitals, then one sentence. No emojis, no superlatives like "best".
- Give 5 to 8 improvements ordered by impact; each reason must cite the matching theme and its percent.`;

export async function writeListing(
  product: { title?: string; brand?: string; price?: string; bullets: string[]; specs: { name: string; value: string }[] },
  themes: { kind: string; theme: string; mentions: number; percent: number }[],
  reviewCount: number
) {
  const res = await client.chat.completions.create({
    model: MODEL,
    ...(EXTRA as object),
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: LISTING_SYSTEM },
      { role: "user", content: JSON.stringify({ product, reviewCount, themes }) },
    ],
  });
  return ListingSchema.parse(JSON.parse(res.choices[0].message.content ?? "{}"));
}
