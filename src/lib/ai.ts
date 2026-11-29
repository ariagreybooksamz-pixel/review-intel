import OpenAI from "openai";
import { z } from "zod";

function getOpenAI() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is missing");
  }

  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const MODEL = process.env.OPENAI_MODEL!;

const SYSTEM = `You analyze Amazon product reviews for a product-research tool.
For each numbered review extract:
- complaints: problems the buyer reports (short lowercase noun phrases, e.g. "lid leaks")
- missing_features: things the buyer wishes the product had
- praise: things the buyer liked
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

export async function tagReviews(
  reviews: { body: string; rating?: number | null }[]
) {
  const numbered = reviews
    .map((r, i) => `[${i}] (${r.rating ?? "?"} stars) ${r.body}`)
    .join("\n\n");

  const res = await getOpenAI().chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: numbered },
    ],
  });

  const text = res.choices[0].message.content ?? "{}";
  return TagSchema.parse(JSON.parse(text));
}
