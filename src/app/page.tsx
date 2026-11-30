"use client";
import { useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Review = {
  source_id: string;
  title: string | null;
  body: string;
  rating: number | null;
  reviewed_at: string | null;
  verified: boolean | null;
};

const DOMAINS = [
  ["UK", "amazon.co.uk"],
  ["CA", "amazon.ca"],
  ["AU", "amazon.com.au"],
  ["IN", "amazon.in"],
  ["DE", "amazon.de"],
  ["FR", "amazon.fr"],
  ["IT", "amazon.it"],
  ["ES", "amazon.es"],
];

export default function Home() {
  const [asin, setAsin] = useState("");
  const [domain, setDomain] = useState("UK");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(refresh = false) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/fetch-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: asin.trim(), domain, refresh }),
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

  const p = result?.product;
  const reviews: Review[] = result?.reviews ?? [];
  const rb = p?.ratingsBreakdown;
  const names = ["", "one", "two", "three", "four", "five"];
  const bars = rb
    ? [5, 4, 3, 2, 1].map((n) => ({ n, count: rb[`${names[n]}StarRatingsCount`] ?? 0 }))
    : [];
  const barTotal = bars.reduce((s, b) => s + b.count, 0) || 1;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <h1 className="text-xl font-bold">Review Intelligence</h1>
          <p className="text-sm text-gray-500">Turn competitor reviews into product briefs</p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap gap-2">
          <select
            className="rounded-lg border bg-white p-3"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          >
            {DOMAINS.map(([code, site]) => (
              <option key={code} value={code}>{site}</option>
            ))}
          </select>
          <input
            className="min-w-64 flex-1 rounded-lg border bg-white p-3 outline-none focus:ring-2 focus:ring-black"
            placeholder="ASIN from that site, e.g. B0XXXXXXXX"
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
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>
        )}

        {result && p && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <span className={`rounded-full px-3 py-1 ${result.cached ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>
                {result.cached ? "Saved data (0 requests used)" : "Fresh from Canopy (2 requests used)"}
              </span>
              <button className="text-gray-500 underline disabled:opacity-40" onClick={() => run(true)} disabled={loading}>
                Refresh (2 requests)
              </button>
            </div>

            <section className="flex flex-col gap-6 rounded-xl border bg-white p-6 shadow-sm sm:flex-row">
              {p.mainImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.mainImageUrl} alt={p.title} className="h-44 w-44 rounded-lg object-contain" />
              )}
              <div className="flex-1 space-y-2">
                <h2 className="text-lg font-semibold">{p.title}</h2>
                <p className="text-sm text-gray-500">{p.brand}</p>
                <div className="flex flex-wrap gap-4 text-sm">
                  {p.price?.display && <span className="font-medium">{p.price.display}</span>}
                  {p.rating && <span className="text-amber-600">★ {p.rating}</span>}
                  {p.ratingsTotal != null && <span>{p.ratingsTotal} ratings</span>}
                </div>
                <p className="text-xs text-gray-400">ASIN {result.asin}</p>
              </div>
              {bars.length > 0 && (
                <div className="w-full space-y-1 sm:w-56">
                  {bars.map((b) => (
                    <div key={b.n} className="flex items-center gap-2 text-xs">
                      <span className="w-6">{b.n}★</span>
                      <div className="h-2 flex-1 rounded bg-gray-200">
                        <div className="h-2 rounded bg-amber-500" style={{ width: `${(b.count / barTotal) * 100}%` }} />
                      </div>
                      <span className="w-6 text-right">{b.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-semibold">Top reviews: {reviews.length}</h3>
              {result.reviewError && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  Reviews problem: {result.reviewError}
                </p>
              )}
              {result.reviewKeys && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  Reviews came back but I couldn&apos;t read the text. Send these field names: {result.reviewKeys.join(", ")}
                </p>
              )}
              {reviews.map((r) => (
                <article key={r.source_id} className="rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{r.title || "Review"}</span>
                    {r.rating != null && <span className="text-amber-600">★ {r.rating}</span>}
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{r.body}</p>
                  <p className="mt-2 text-xs text-gray-400">
                    {r.verified ? "Verified purchase · " : ""}{r.reviewed_at ?? ""}
                  </p>
                </article>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
