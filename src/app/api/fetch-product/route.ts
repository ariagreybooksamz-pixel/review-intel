import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { canopyGet, findReviewArray, mapReview } from "@/lib/canopy";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(url, serviceRoleKey);
}

const DOMAINS = ["US", "UK", "CA", "AU", "IN", "DE", "FR", "IT", "ES"];
const COLS = "source_id,title,body,rating,reviewed_at,verified";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const asin = String(body.asin ?? "").trim().toUpperCase();
  const domain = String(body.domain ?? "UK").toUpperCase();
  const refresh = Boolean(body.refresh);

  if (!/^[A-Z0-9]{10}$/.test(asin)) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }
  if (!DOMAINS.includes(domain)) {
    return NextResponse.json({ error: "Unknown marketplace" }, { status: 400 });
  }

  const supabase = getSupabase();

  if (!refresh) {
    const { data: p } = await supabase
      .from("products").select("raw").eq("asin", asin).maybeSingle();
    const { data: rs } = await supabase
      .from("reviews").select(COLS).eq("asin", asin);
    if (p?.raw && (domain === "US" || (rs && rs.length > 0))) {
      return NextResponse.json({
        ok: true, cached: true, asin, domain,
        product: p.raw?.data?.amazonProduct ?? p.raw,
        reviews: rs ?? [],
      });
    }
  }

  const prodPromise = canopyGet("/api/amazon/product", { asin, domain });
  // US review text needs an Amazon cookie, so we skip that call for US
  const revPromise =
    domain === "US"
      ? Promise.resolve(null)
      : canopyGet("/api/amazon/product/top-reviews", { asin, domain });

  const [prodRes, revRes] = await Promise.allSettled([prodPromise, revPromise]);

  if (prodRes.status === "rejected") {
    return NextResponse.json(
      { error: String(prodRes.reason?.message ?? prodRes.reason) },
      { status: 502 }
    );
  }
  const product =
    prodRes.value?.data?.amazonProduct ?? prodRes.value?.data ?? prodRes.value;

  await supabase
    .from("products")
    .upsert({ asin, title: product?.title ?? null, raw: product }, { onConflict: "asin" });

  let reviewError: string | undefined;
  let reviewKeys: string[] | undefined;

  if (revRes.status === "fulfilled" && revRes.value) {
    const arr = findReviewArray(revRes.value) ?? [];
    const mapped = arr.map(mapReview).filter((r) => r.body);
    if (arr.length > 0 && mapped.length === 0) reviewKeys = Object.keys(arr[0]);
    if (mapped.length > 0) {
      const { error } = await supabase
        .from("reviews")
        .upsert(mapped.map((r) => ({ asin, ...r })), { onConflict: "asin,source_id" });
      if (error) reviewError = error.message;
    }
  } else if (revRes.status === "rejected") {
    reviewError = String(revRes.reason?.message ?? revRes.reason);
  }

  const { data: all } = await supabase.from("reviews").select(COLS).eq("asin", asin);

  return NextResponse.json({
    ok: true, cached: false, asin, domain, product,
    reviews: all ?? [], reviewError, reviewKeys,
  });
}
