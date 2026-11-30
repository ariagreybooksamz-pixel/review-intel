import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { tagReviews, writeBrief, mergeThemes } from "@/lib/ai";

export const maxDuration = 300;
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
type Kind = "complaint" | "missing_feature" | "praise";
const KINDS: Kind[] = ["complaint", "missing_feature", "praise"];
type Seen = { idx: Set<number>; ev: string[] };

export async function POST(req: NextRequest) {
  try {
    const { asin } = await req.json();
    const a = String(asin ?? "").trim().toUpperCase();
    const { data: product } = await supabase.from("products").select("title").eq("asin", a).maybeSingle();
    const { data: reviews } = await supabase.from("reviews").select("body,rating").eq("asin", a);
    if (!reviews || reviews.length === 0) return NextResponse.json({ error: "Add reviews first" }, { status: 400 });

    const seen: Record<Kind, Map<string, Seen>> = { complaint: new Map(), missing_feature: new Map(), praise: new Map() };
    const add = (kind: Kind, list: { theme: string; evidence: string }[], idx: number) => {
      for (const tag of list) {
        const theme = tag.theme.trim().toLowerCase();
        if (!theme) continue;
        const cur = seen[kind].get(theme) ?? { idx: new Set<number>(), ev: [] };
        cur.idx.add(idx);
        if (tag.evidence.trim()) cur.ev.push(tag.evidence.trim());
        seen[kind].set(theme, cur);
      }
    };

    for (let i = 0; i < reviews.length; i += 20) {
      const tagged = await tagReviews(reviews.slice(i, i + 20));
      for (const it of tagged.items) {
        const idx = i + it.review_index;
        add("complaint", it.complaints, idx);
        add("missing_feature", it.missing_features, idx);
        add("praise", it.praise, idx);
      }
    }

    const themes: { kind: Kind; theme: string; mentions: number; percent: number; example: string }[] = [];
    await Promise.all(
      KINDS.map(async (kind) => {
        const labels = [...seen[kind].keys()].slice(0, 80);
        const map = labels.length >= 6 ? await mergeThemes(labels) : {};
        const groups = new Map<string, Seen>();
        for (const label of labels) {
          const name = map[label] ?? label;
          const g = groups.get(name) ?? { idx: new Set<number>(), ev: [] };
          const s = seen[kind].get(label)!;
          s.idx.forEach((n) => g.idx.add(n));
          g.ev.push(...s.ev);
          groups.set(name, g);
        }
        for (const [theme, g] of groups) {
          // example comes from evidence the model quoted for this theme, never from an unrelated review
          const ex = g.ev[0] ?? "";
          themes.push({
            kind, theme, mentions: g.idx.size,
            percent: Math.round((g.idx.size / reviews.length) * 100),
            example: ex.length > 140 ? ex.slice(0, 140) + "..." : ex,
          });
        }
      })
    );
    themes.sort((x, y) => y.mentions - x.mentions);

    await supabase.from("insights").delete().eq("asin", a);
    if (themes.length) {
      await supabase.from("insights").insert(themes.map(({ kind, theme, mentions, example }) => ({ asin: a, kind, theme, mentions, example })));
    }

    // Single-mention themes are left out of the brief unless the sample is tiny
    const forBrief = themes.filter((t) => t.mentions >= 2 || reviews.length < 5).slice(0, 40);
    const brief = await writeBrief(
      product?.title ?? a,
      forBrief.map(({ kind, theme, mentions, percent }) => ({ kind, theme, mentions, percent })),
      reviews.length
    );
    await supabase.from("briefs").insert({ category: product?.title ?? a, content: brief });
    return NextResponse.json({ ok: true, themes, brief, reviewCount: reviews.length });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
