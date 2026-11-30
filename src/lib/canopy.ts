import { createHash } from "crypto";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Json = any;

export async function canopyGet(path: string, params: Record<string, string>) {
  const url = new URL(`https://rest.canopyapi.co${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { "API-KEY": process.env.CANOPY_API_KEY! },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Canopy ${res.status} on ${path}`);
  return res.json();
}

const pick = (o: Json, keys: string[]) => {
  for (const k of keys) {
    const v = o?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
};

export function findReviewArray(o: Json, depth = 0): Json[] | null {
  if (!o || typeof o !== "object" || depth > 5) return null;
  if (Array.isArray(o)) {
    const first = o[0];
    if (
      first &&
      typeof first === "object" &&
      Object.keys(first).some((k) => /body|text|content/i.test(k))
    )
      return o;
    for (const x of o) {
      const r = findReviewArray(x, depth + 1);
      if (r) return r;
    }
    return null;
  }
  for (const k of Object.keys(o)) {
    const r = findReviewArray(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}

const PERSONAL = /author|reviewer|profile|user|name|avatar/i;

export function mapReview(r: Json) {
  const body = String(pick(r, ["body", "text", "content", "reviewText"]) ?? "");
  const title = String(pick(r, ["title", "headline"]) ?? "");
  const rating = Number(pick(r, ["rating", "stars", "ratingValue"]));
  const date = pick(r, ["date", "reviewedAt", "createdAt"]);
  const verifiedRaw = pick(r, [
    "isVerified",
    "verifiedPurchase",
    "verified",
    "isVerifiedPurchase",
  ]);
  const id = pick(r, ["id", "reviewId"]);
  const clean = Object.fromEntries(
    Object.entries(r).filter(([k]) => !PERSONAL.test(k))
  );
  return {
    source_id: String(
      id ??
        createHash("sha1").update(title + body).digest("hex").slice(0, 16)
    ),
    title,
    body,
    rating: Number.isFinite(rating) ? rating : null,
    reviewed_at: date ? String(date) : null,
    verified: typeof verifiedRaw === "boolean" ? verifiedRaw : null,
    raw: clean,
  };
}
