import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { canopyGet, findReviewArray, mapReview } from "@/lib/canopy";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const DOMAINS = ["US", "UK", "CA", "AU", "IN", "DE", "FR", "IT", "ES"];
const COLS = "source_id,title,body,rating,reviewed_at,verified";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const asin = String(body.asin ?? "").trim().toUpperCase();
  const domain = String(body.domain ?? "UK").toUpperCase();
  const refresh = Boolean(body.refresh);
  // Optional Amazon cookie for US reviews: used for this request only, never stored or logged
  const cookie = String(body.cookie ?? "").trim();
  if (cookie && (cookie.length > 8000 || /[\r\n]/.test(cookie))) {
    return NextResponse.json({ error: "Cookie looks invalid. Paste it as a single line." }, { status: 400 });
  }

  if (!/^[A-Z0-9]{10}$/.test(asin)) return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  if (!DOMAINS.includes(domain)) return NextResponse.json({ error: "Unknown marketplace" }, { status: 400 });

  if (!refresh) {
    const { data: p } = await supabase.from("products").select("raw").eq("asin", asin).maybeSingle();
    const { data: rs } = await supabase.from("reviews").select(COLS).eq("asin", asin);
    if (p?.raw && ((domain === "US" && !cookie) || (rs && rs.length > 0))) {
      return NextResponse.json({ ok: true, cached: true, asin, domain, product: p.raw?.data?.amazonProduct ?? p.raw, reviews: rs ?? [] });
    }
  }

  // US review text needs an Amazon cookie; without one the reviews call is skipped
  const [prodRes, revRes] = await Promise.allSettled([
    canopyGet("/api/amazon/product", { asin, domain }),
    domain === "US" && !cookie ? Promise.resolve(null) : canopyGet("/api/amazon/product/top-reviews", { asin, domain }, cookie ? { AMAZON_COOKIE: cookie } : {}),
  ]);

  if (prodRes.status === "rejected") {
    return NextResponse.json({ error: String(prodRes.reason?.message ?? prodRes.reason) }, { status: 502 });
  }
  const product = prodRes.value?.data?.amazonProduct ?? prodRes.value?.data ?? prodRes.value;
  await supabase.from("products").upsert({ asin, title: product?.title ?? null, raw: product }, { onConflict: "asin" });

  let reviewError: string | undefined;
  let reviewKeys: string[] | undefined;
  if (revRes.status === "fulfilled" && revRes.value) {
    const arr = findReviewArray(revRes.value) ?? [];
    const mapped = arr.map(mapReview).filter((r) => r.body);
    if (arr.length > 0 && mapped.length === 0) reviewKeys = Object.keys(arr[0]);
    if (mapped.length > 0) {
      const { error } = await supabase.from("reviews").upsert(mapped.map((r) => ({ asin, ...r })), { onConflict: "asin,source_id" });
      if (error) reviewError = error.message;
    }
  } else if (revRes.status === "rejected") {
    reviewError = String(revRes.reason?.message ?? revRes.reason);
  }

  const { data: all } = await supabase.from("reviews").select(COLS).eq("asin", asin);
  return NextResponse.json({ ok: true, cached: false, asin, domain, product, reviews: all ?? [], reviewError, reviewKeys });
}
