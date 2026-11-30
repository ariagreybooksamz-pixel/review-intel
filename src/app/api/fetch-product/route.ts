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

const DOMAINS = ["UK", "CA", "AU", "IN", "DE", "FR", "IT", "ES"];

export async function POST(req: NextRequest) {
  const body = await req.json();
  const asin = String(body.asin ?? "").trim().toUpperCase();
  const domain = String(body.domain ?? "UK").toUpperCase();
  const refresh = Boolean(body.refresh);

  if (!/^[A-Z0-9]{10}$/.test(asin)) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }
  if (!DOMAINS.includes(domain)) {
    return NextResponse.json(
      { error: "Choose a non-US marketplace (US reviews need a cookie)." },
      { status: 400 }
    );
  }

  const supabase = getSupabase();

  if (!refresh) {
    const { data: p } = await supabase
      .from("products").select("raw").eq("asin", asin).maybeSingle();
    const { data: rs } = await supabase
      .from("reviews")
      .select("source_id,title,body,rating,reviewed_at,verified")
      .eq("asin", asin);
    if (p?.raw && rs && rs.length > 0) {
      return NextResponse.json({
        ok: true, cached: true, asin, domain,
        product: p.raw?.data?.amazonProduct ?? p.raw,
        reviews: rs,
      });
    }
  }

  const [prodRes, revRes] = await Promise.allSettled([
    canopyGet("/api/amazon/product", { asin, domain }),
    canopyGet("/api/amazon/product/top-reviews", { asin, domain }),
  ]);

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

  let reviews: ReturnType<typeof mapReview>[] = [];
  let reviewError: string | undefined;
  let reviewKeys: string[] | undefined;

  if (revRes.status === "fulfilled") {
    const arr = findReviewArray(revRes.value) ?? [];
    reviews = arr.map(mapReview).filter((r) => r.body);
    if (arr.length > 0 && reviews.length === 0) reviewKeys = Object.keys(arr[0]);
    if (reviews.length > 0) {
      const { error } = await supabase
        .from("reviews")
        .upsert(reviews.map((r) => ({ asin, ...r })), { onConflict: "asin,source_id" });
      if (error) reviewError = error.message;
    }
  } else {
    reviewError = String(revRes.reason?.message ?? revRes.reason);
  }

  return NextResponse.json({
    ok: true, cached: false, asin, domain, product,
    reviews: reviews.map(({ raw, ...rest }) => { void raw; return rest; }),
    reviewError, reviewKeys,
  });
}
