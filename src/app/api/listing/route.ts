import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { writeListing } from "@/lib/ai";

export const maxDuration = 300;
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: NextRequest) {
  try {
    const { asin } = await req.json();
    const a = String(asin ?? "").trim().toUpperCase();
    const { data: p } = await supabase.from("products").select("raw").eq("asin", a).maybeSingle();
    const { data: ins } = await supabase.from("insights").select("kind,theme,mentions").eq("asin", a).order("mentions", { ascending: false }).limit(40);
    const { count } = await supabase.from("reviews").select("*", { count: "exact", head: true }).eq("asin", a);
    if (!p?.raw || !ins?.length || !count) {
      return NextResponse.json({ error: "Fetch the product and analyze reviews first" }, { status: 400 });
    }
    const prod = p.raw?.data?.amazonProduct ?? p.raw;
    const listing = await writeListing(
      {
        title: prod.title, brand: prod.brand, price: prod.price?.display,
        bullets: prod.featureBullets ?? [],
        specs: (prod.technicalSpecifications ?? []).slice(0, 15),
      },
      ins.map((i) => ({ kind: i.kind, theme: i.theme, mentions: i.mentions, percent: Math.round((i.mentions / count) * 100) })),
      count
    );
    return NextResponse.json({ ok: true, listing });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
}
