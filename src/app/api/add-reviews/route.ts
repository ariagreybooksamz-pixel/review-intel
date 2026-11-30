import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(url, serviceRoleKey);
}

export async function POST(req: NextRequest) {
  const { asin: rawAsin, text } = await req.json();
  const asin = String(rawAsin ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(asin)) {
    return NextResponse.json({ error: "Invalid ASIN" }, { status: 400 });
  }

  const blocks = String(text ?? "")
    .split(/^\s*---\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 200);

  const rows = blocks
    .map((b) => {
      const m = b.match(/^\s*([1-5])(?:\.0)?\s*(?:stars?|\/\s*5|★)\s*[:\-–]?\s*/i);
      const rating = m ? Number(m[1]) : null;
      const body = (m ? b.slice(m[0].length) : b).trim();
      return {
        asin,
        source_id:
          "paste-" + createHash("sha1").update(body).digest("hex").slice(0, 16),
        title: null,
        body,
        rating,
        reviewed_at: null,
        verified: null,
        raw: { source: "pasted" },
      };
    })
    .filter((r) => r.body.length > 0);

  if (rows.length === 0) {
    return NextResponse.json({ error: "No reviews found in the text" }, { status: 400 });
  }

  const supabase = getSupabase();

  await supabase
    .from("products")
    .upsert({ asin }, { onConflict: "asin", ignoreDuplicates: true });

  const { error } = await supabase
    .from("reviews")
    .upsert(rows, { onConflict: "asin,source_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, added: rows.length });
}
