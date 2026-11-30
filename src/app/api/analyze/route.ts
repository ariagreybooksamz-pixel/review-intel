import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { tagReviews, writeBrief, mergeThemes } from "@/lib/ai";

export const maxDuration = 60;
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
type Kind = "complaint" | "missing_feature" | "praise";
const KINDS: Kind[] = ["complaint", "missing_feature", "praise"];

export async function POST(req: NextRequest) {
  try {
    const { asin } = await req.json();
    const a = String(asin ?? "").trim().toUpperCase();
    const { data: product } = await supabase.from("products").select("title").eq("asin", a).maybeSingle();
    const { data: reviews } = await supabase.from("reviews").select("body,rating").eq("asin", a);
    if (!reviews || reviews.length === 0) return NextResponse.json({ error: "Add reviews first" }, { status: 400 });

    // theme -> set of review indexes that mention it
    const seen: Record<Kind, Map<string, Set<number>>> = {
      complaint: new Map(), missing_feature: new Map(), praise: new Map(),
    };
    const add = (kind: Kind, list: string[], idx: number) => {
      for (const raw of list) {
        const theme = raw.trim().toLowerCase();
        if (!theme) continue;
        const set = seen[kind].get(theme) ?? new Set<number>();
        set.add(idx);
        seen[kind].set(theme, set);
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
        const map = await mergeThemes(labels);
        const groups = new Map<string, Set<number>>();
        for (const label of labels) {
          const name = map[label] ?? label;
          const g = groups.get(name) ?? new Set<number>();
          seen[kind].get(label)!.forEach((n) => g.add(n));
          groups.set(name, g);
        }
        for (const [theme, idxs] of groups) {
          const first = [...idxs].sort((x, y) => x - y)[0];
          const body = reviews[first]?.body ?? "";
          themes.push({
            kind, theme, mentions: idxs.size,
            percent: Math.round((idxs.size / reviews.length) * 100),
            example: body.length > 140 ? body.slice(0, 140) + "..." : body,
          });
        }
      })
    );
    themes.sort((x, y) => y.mentions - x.mentions);

    await supabase.from("insights").delete().eq("asin", a);
    if (themes.length) {
      await supabase.from("insights").insert(themes.map(({ kind, theme, mentions, example }) => ({ asin: a, kind, theme, mentions, example })));
    }

    const brief = await writeBrief(product?.title ?? a, themes.slice(0, 40).map(({ kind, theme, mentions, percent }) => ({ kind, theme, mentions, percent })), reviews.length);
    await supabase.from("briefs").insert({ category: product?.title ?? a, content: brief });
    return NextResponse.json({ ok: true, themes, brief, reviewCount: reviews.length });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
