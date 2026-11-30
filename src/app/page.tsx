"use client";
import { useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Review = { source_id: string; title: string | null; body: string; rating: number | null; reviewed_at: string | null; verified: boolean | null };

const DOMAINS = [
  ["US", "amazon.com"], ["UK", "amazon.co.uk"], ["CA", "amazon.ca"], ["AU", "amazon.com.au"],
  ["IN", "amazon.in"], ["DE", "amazon.de"], ["FR", "amazon.fr"], ["IT", "amazon.it"], ["ES", "amazon.es"],
];
const STAR = ["", "one", "two", "three", "four", "five"];

async function post(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json;
}

export default function Home() {
  const [asin, setAsin] = useState("");
  const [domain, setDomain] = useState("US");
  const [result, setResult] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [pasteText, setPasteText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function guard(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(""); setNotice("");
    try { await fn(); } catch (e: any) { setError(e.message); }
    setBusy("");
  }

  const load = async (refresh = false, a = asin) => {
    setAnalysis(null);
    setResult(await post("/api/fetch-product", { asin: a.trim(), domain, refresh }));
  };
  const addReviews = () => guard("add", async () => {
    const j = await post("/api/add-reviews", { asin: result.asin, text: pasteText });
    setPasteText(""); setNotice(`${j.added} reviews added`);
    await load(false, result.asin);
  });
  const analyze = () => guard("analyze", async () => setAnalysis(await post("/api/analyze", { asin: result.asin })));

  const p = result?.product;
  const reviews: Review[] = result?.reviews ?? [];
  const bars = p?.ratingsBreakdown ? [5, 4, 3, 2, 1].map((n) => ({ n, c: p.ratingsBreakdown[`${STAR[n]}StarRatingsCount`] ?? 0 })) : [];
  const total = bars.reduce((s, b) => s + b.c, 0) || 1;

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
          <select className="rounded-lg border bg-white p-3" value={domain} onChange={(e) => setDomain(e.target.value)}>
            {DOMAINS.map(([c, s]) => <option key={c} value={c}>{s}</option>)}
          </select>
          <input className="min-w-64 flex-1 rounded-lg border bg-white p-3" placeholder="ASIN, e.g. B0XXXXXXXX" value={asin}
            onChange={(e) => setAsin(e.target.value)} onKeyDown={(e) => e.key === "Enter" && asin.trim() && guard("fetch", () => load())} />
          <button className="rounded-lg bg-black px-5 py-3 font-medium text-white disabled:opacity-40"
            onClick={() => guard("fetch", () => load())} disabled={!!busy || !asin.trim()}>
            {busy === "fetch" ? "Loading..." : "Fetch"}
          </button>
        </div>

        {domain === "US" && <p className="text-sm text-gray-500">For amazon.com, product details load automatically. Add review text by pasting it below the product.</p>}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>}
        {notice && <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</div>}

        {result && p && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <span className={`rounded-full px-3 py-1 ${result.cached ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>
                {result.cached ? "Saved data (0 requests used)" : `Fresh from Canopy (${result.domain === "US" ? 1 : 2} used)`}
              </span>
              <button className="text-gray-500 underline disabled:opacity-40" onClick={() => guard("fetch", () => load(true))} disabled={!!busy}>Refresh</button>
            </div>

            <section className="flex flex-col gap-6 rounded-xl border bg-white p-6 sm:flex-row">
              {p.mainImageUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.mainImageUrl} alt={p.title} className="h-44 w-44 object-contain" />}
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
                      <div className="h-2 flex-1 rounded bg-gray-200"><div className="h-2 rounded bg-amber-500" style={{ width: `${(b.c / total) * 100}%` }} /></div>
                      <span className="w-8 text-right">{b.c}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <details className="rounded-xl border bg-white p-4" open={reviews.length === 0}>
              <summary className="cursor-pointer font-medium">Add reviews by pasting</summary>
              <p className="mt-2 text-sm text-gray-500">Separate reviews with a line containing only <code>---</code>. Start a review with its rating, like <code>2 stars</code>. Leave out reviewer names.</p>
              <textarea className="mt-3 h-40 w-full rounded-lg border p-3 text-sm" value={pasteText} onChange={(e) => setPasteText(e.target.value)}
                placeholder={"1 star\nThe lid cracked after a week...\n---\n4 stars\nGreat size but the light is dim..."} />
              <button className="mt-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40" onClick={addReviews} disabled={!!busy || !pasteText.trim()}>
                {busy === "add" ? "Adding..." : "Add reviews"}
              </button>
            </details>

            <section className="space-y-3">
              <h3 className="text-lg font-semibold">Reviews: {reviews.length}</h3>
              {result.reviewError && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Reviews problem: {result.reviewError}</p>}
              {result.reviewKeys && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Could not read the review text. Send me these field names: {result.reviewKeys.join(", ")}</p>}
              {reviews.map((r) => (
                <article key={r.source_id} className="rounded-xl border bg-white p-4">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{r.title || "Review"}</span>
                    {r.rating != null && <span className="text-amber-600">★ {r.rating}</span>}
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{r.body}</p>
                  <p className="mt-2 text-xs text-gray-400">{r.verified ? "Verified purchase " : ""}{r.reviewed_at ?? ""}</p>
                </article>
              ))}
            </section>

            <button className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white disabled:opacity-40" onClick={analyze} disabled={!!busy || reviews.length === 0}>
              {busy === "analyze" ? "Analyzing..." : "Analyze reviews"}
            </button>

            {analysis && (
              <section className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  {[["complaint", "Complaints", "bg-red-50 border-red-200"], ["missing_feature", "Missing features", "bg-amber-50 border-amber-200"], ["praise", "What buyers love", "bg-green-50 border-green-200"]].map(([k, label, cls]) => (
                    <div key={k} className={`rounded-xl border p-4 ${cls}`}>
                      <h4 className="mb-2 font-semibold">{label}</h4>
                      <ul className="space-y-1 text-sm">
                        {analysis.themes.filter((t: any) => t.kind === k).slice(0, 8).map((t: any) => (
                          <li key={t.theme} className="flex justify-between gap-2"><span>{t.theme}</span><span className="font-medium">{t.mentions}</span></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <article className="rounded-xl border bg-white p-6">
                  <h3 className="mb-3 text-lg font-semibold">Product brief</h3>
                  <div className="whitespace-pre-wrap text-sm text-gray-800">{analysis.brief}</div>
                </article>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
