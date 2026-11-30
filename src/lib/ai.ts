import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.OPENAI_MODEL!;

const SYSTEM = `You analyze Amazon product reviews for a product-research tool.
For each numbered review extract:
- complaints: problems the buyer reports (short lowercase English noun phrases, e.g. "lid leaks")
- missing_features: things the buyer wishes the product had
- praise: things the buyer liked
Reviews may be in any language; always answer in English.
Only include what is explicitly stated. Use empty arrays if none.
Do not quote reviews or include personal information.
Return JSON: {"items":[{"review_index":0,"complaints":[],"missing_features":[],"praise":[]}]}`;

const TagSchema = z.object({
  items: z.array(
    z.object({
      review_index: z.number(),
      complaints: z.array(z.string()),
      missing_features: z.array(z.string()),
      praise: z.array(z.string()),
    })
  ),
});

export async function tagReviews(reviews: { body: string; rating?: number | null }[]) {
  const numbered = reviews.map((r, i) => `[${i}] (${r.rating ?? "?"} stars) ${r.body}`).join("\n\n");
  const res = await client.chat.completions.create({
    model: MODEL,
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
Write in English with these sections: Snapshot, What buyers love (use in the listing), Pain points (ranked), Opportunities (build this better), Caveats.
Use only the data given. Do not invent numbers or quotes. In Caveats, mention the sample size and that top reviews skew positive.`;

export async function writeBrief(
  title: string,
  themes: { kind: string; theme: string; mentions: number }[],
  reviewCount: number
) {
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: BRIEF_SYSTEM },
      { role: "user", content: JSON.stringify({ title, reviewCount, themes }) },
    ],
  });
  return res.choices[0].message.content ?? "";
}
