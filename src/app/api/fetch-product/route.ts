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
  const { asin } = await req.json();
  if (!/^[A-Z0-9]{10}$/i.test(asin ?? "")) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }

  const res = await fetch(
    `https://rest.canopyapi.co/api/amazon/product?asin=${asin}`,
    { headers: { "API-KEY": process.env.CANOPY_API_KEY! } }
  );
  if (!res.ok) {
    return NextResponse.json({ error: `Canopy ${res.status}` }, { status: 502 });
  }
  const data = await res.json();

  // Save the raw response first so a re-run never costs another request
  const { error } = await getSupabase()
    .from("products")
    .upsert({ asin: asin.toUpperCase(), raw: data }, { onConflict: "asin" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, topLevelKeys: Object.keys(data) });
}
