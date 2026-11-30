import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { tagReviews, writeBrief } from "@/lib/ai";

export const maxDuration = 60;
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
type Kind = "complaint" | "missing_feature" | "praise";

export async function POST(req: NextRequest) {
  try {
    const { asin } = await req.json();
    const a = String(asin ?? "").trim().toUpperCase();
    const { data: product } = await supabase.from("products").select("title").eq("asin", a).maybeSingle();
    const { data: reviews } = await supabase.from("reviews").select("body,rating").eq("asin", a);
    if (!reviews || reviews.length === 0) return NextResponse.json({ error: "Add reviews first" }, { status: 400 });

    const counts = new Map<string, { kind: Kind; theme: string; mentions: number }>();
    const add = (kind: Kind, list: string[]) => {
      for (const raw of list) {
        const theme = raw.trim().toLowerCase();
        if (!theme) continue;
        const key = `${kind}|${theme}`;
        const cur = counts.get(key) ?? { kind, theme, mentions: 0 };
        cur.mentions++;
        counts.set(key, cur);
      }
    };

    for (let i = 0; i < reviews.length; i += 20) {
      const tagged = await tagReviews(reviews.slice(i, i + 20));
      for (const it of tagged.items) {
        add("complaint", it.complaints);
        add("missing_feature", it.missing_features);
        add("praise", it.praise);
      }
    }

    const themes = [...counts.values()].sort((x, y) => y.mentions - x.mentions);
    await supabase.from("insights").delete().eq("asin", a);
    if (themes.length) await supabase.from("insights").insert(themes.map((t) => ({ asin: a, ...t })));

    const brief = await writeBrief(product?.title ?? a, themes.slice(0, 40), reviews.length);
    await supabase.from("briefs").insert({ category: product?.title ?? a, content: brief });
    return NextResponse.json({ ok: true, themes, brief, reviewCount: reviews.length });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
