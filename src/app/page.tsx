"use client";
import { useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

const get = (o: Json, path: string) =>
  path.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);

const pick = (o: Json, paths: string[]) => {
  for (const p of paths) {
    const v = get(o, p);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
};

const text = (v: Json): string =>
  v == null
    ? ""
    : typeof v === "object"
    ? String(v.display ?? v.value ?? v.text ?? JSON.stringify(v))
    : String(v);

function findReviews(o: Json, depth = 0): Json[] | null {
  if (!o || typeof o !== "object" || depth > 5) return null;
  if (Array.isArray(o)) {
    const first = o[0];
    if (
      first &&
      typeof first === "object" &&
      Object.keys(first).some((k) => /body|text|content|review/i.test(k))
    )
      return o;
    for (const x of o) {
      const r = findReviews(x, depth + 1);
      if (r) return r;
    }
    return null;
  }
  for (const k of Object.keys(o)) {
    const r = findReviews(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function keyPaths(o: Json, prefix = "", depth = 0, out: string[] = []) {
  if (depth > 4 || o == null) return out;
  if (Array.isArray(o)) {
    out.push(`${prefix}[] (${o.length} items)`);
    if (o[0] && typeof o[0] === "object") keyPaths(o[0], prefix + "[]", depth + 1, out);
    return out;
  }
  if (typeof o === "object") {
    for (const k of Object.keys(o)) {
      const v = o[k];
      const p = prefix ? `${prefix}.${k}` : k;
      if (Array.isArray(v)) keyPaths(v, p, depth + 1, out);
      else if (v && typeof v === "object") {
        out.push(`${p} (object)`);
        keyPaths(v, p, depth + 1, out);
      } else out.push(`${p}: ${typeof v}`);
    }
  }
  return out;
}

export default function Home() {
  const [asin, setAsin] = useState("");
  const [result, setResult] = useState<Json>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(refresh = false) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/fetch-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: asin.trim(), refresh }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Request failed");
      setResult(json);
    } catch (e: any) {
      setError(e.message);
      setResult(null);
    }
    setLoading(false);
  }

  const root = result?.data;
  const product = root?.data?.amazonProduct ?? root?.data ?? root ?? {};

  const title = text(pick(product, ["title", "name"]));
  const brand = text(pick(product, ["brand", "brandName"]));
  const image = text(
    pick(product, ["mainImageUrl", "imageUrl", "image", "images.0", "imageUrls.0"])
  );
  const price = text(pick(product, ["price", "price.display", "currentPrice", "buyBoxPrice"]));
  const rating = text(pick(product, ["rating", "averageRating", "stars"]));
  const ratingsTotal = text(pick(product, ["ratingsTotal", "reviewCount", "ratingsCount", "numberOfRatings"]));

  const reviews: Json[] =
    pick(product, ["topReviews", "reviews", "customerReviews"]) ??
    findReviews(product) ??
    [];

  const paths = result ? keyPaths(product) : [];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <h1 className="text-xl font-bold">Review Intelligence</h1>
          <p className="text-sm text-gray-500">
            Turn competitor reviews into product briefs
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <div className="flex gap-2">
          <input
            className="flex-1 rounded-lg border bg-white p-3 outline-none focus:ring-2 focus:ring-black"
            placeholder="Enter an ASIN, e.g. B0XXXXXXXX"
            value={asin}
            onChange={(e) => setAsin(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && asin.trim() && run()}
          />
          <button
            className="rounded-lg bg-black px-5 py-3 font-medium text-white disabled:opacity-40"
            onClick={() => run()}
            disabled={loading || !asin.trim()}
          >
            {loading ? "Loading..." : "Fetch"}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {result && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <span
                className={`rounded-full px-3 py-1 ${
                  result.cached
                    ? "bg-blue-100 text-blue-800"
                    : "bg-green-100 text-green-800"
                }`}
              >
                {result.cached ? "From saved data (no request used)" : "Fresh from Canopy (1 request used)"}
              </span>
              <button
                className="text-gray-500 underline disabled:opacity-40"
                onClick={() => run(true)}
                disabled={loading}
              >
                Refresh (uses 1 request)
              </button>
            </div>

            <section className="flex gap-6 rounded-xl border bg-white p-6 shadow-sm">
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={title} className="h-40 w-40 rounded-lg object-contain" />
              )}
              <div className="space-y-2">
                <h2 className="text-lg font-semibold">{title || "Title not found"}</h2>
                {brand && <p className="text-sm text-gray-500">{brand}</p>}
                <div className="flex flex-wrap gap-4 text-sm">
                  {price && <span className="font-medium">Price: {price}</span>}
                  {rating && <span>★ {rating}</span>}
                  {ratingsTotal && <span>{ratingsTotal} ratings</span>}
                </div>
                <p className="text-xs text-gray-400">ASIN {result.asin}</p>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-semibold">
                Reviews found: {reviews.length}
              </h3>
              {reviews.length === 0 && (
                <p className="rounded-lg border border-dashed p-4 text-sm text-gray-500">
                  No reviews detected in this response. Open &quot;Data structure&quot; below and send it to me.
                </p>
              )}
              {reviews.map((r: Json, i: number) => (
                <article key={i} className="rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {text(pick(r, ["title", "headline"])) || `Review ${i + 1}`}
                    </span>
                    <span className="text-amber-600">
                      {text(pick(r, ["rating", "stars", "ratingValue"])) &&
                        `★ ${text(pick(r, ["rating", "stars", "ratingValue"]))}`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-gray-700">
                    {text(pick(r, ["body", "text", "content", "reviewText"]))}
                  </p>
                  <p className="mt-2 text-xs text-gray-400">
                    {text(pick(r, ["date", "reviewedAt", "createdAt"]))}
                  </p>
                </article>
              ))}
            </section>

            <details className="rounded-xl border bg-white p-4" open={reviews.length === 0}>
              <summary className="cursor-pointer font-medium">Data structure (send me this)</summary>
              <pre className="mt-3 max-h-96 overflow-auto rounded bg-gray-100 p-3 text-xs">
                {paths.join("\n")}
              </pre>
            </details>

            <details className="rounded-xl border bg-white p-4">
              <summary className="cursor-pointer font-medium">Raw JSON</summary>
              <pre className="mt-3 max-h-96 overflow-auto rounded bg-gray-100 p-3 text-xs">
                {JSON.stringify(root, null, 2)}
              </pre>
            </details>
          </>
        )}
      </main>
    </div>
  );
}
