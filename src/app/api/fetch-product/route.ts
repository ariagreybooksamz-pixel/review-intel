import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(url, serviceRoleKey);
}

export async function POST(req: NextRequest) {
  const { asin: rawAsin, refresh } = await req.json();
  const asin = String(rawAsin ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(asin)) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }

  const supabase = getSupabase();

  if (!refresh) {
    const { data: cached } = await supabase
      .from("products")
      .select("raw")
      .eq("asin", asin)
      .maybeSingle();
    if (cached?.raw) {
      return NextResponse.json({ ok: true, cached: true, asin, data: cached.raw });
    }
  }

  const res = await fetch(
    `https://rest.canopyapi.co/api/amazon/product?asin=${asin}`,
    { headers: { "API-KEY": process.env.CANOPY_API_KEY! } }
  );
  if (!res.ok) {
    return NextResponse.json({ error: `Canopy ${res.status}` }, { status: 502 });
  }
  const data = await res.json();

  const { error } = await supabase
    .from("products")
    .upsert({ asin, raw: data }, { onConflict: "asin" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, cached: false, asin, data });
}
