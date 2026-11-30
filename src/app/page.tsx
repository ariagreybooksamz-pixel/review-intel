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
  const raw = await res.text();
  let json: any;
  try { json = JSON.parse(raw); } catch { throw new Error(`Server error (${res.status}): ${raw.slice(0, 200)}`); }
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json;
}

export default function Home() {
  const [asin, setAsin] = useState("");
  const [domain, setDomain] = useState("US");
  const [result, setResult] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [pasteText, setPasteText] = useState("");
  const [cookie, setCookie] = useState("");
  const [listing, setListing] = useState<any>(null);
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
    setListing(null);
    setResult(await post("/api/fetch-product", { asin: a.trim(), domain, refresh, cookie: domain === "US" ? cookie.trim() : "" }));
  };
  const addReviews = () => guard("add", async () => {
    const j = await post("/api/add-reviews", { asin: result.asin, text: pasteText });
    setPasteText(""); setNotice(`${j.added} reviews added`);
    await load(false, result.asin);
  });
  const makeListing = () => guard("listing", async () => setListing((await post("/api/listing", { asin: result.asin })).listing));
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

        {domain === "US" && (
          <details className="rounded-xl border bg-white p-4">
            <summary className="cursor-pointer font-medium">Amazon.com review text (optional)</summary>
            <p className="mt-2 text-sm text-gray-500">Product details load without this. To fetch top reviews for amazon.com, paste your signed-in Amazon cookie. It stays in this page, is sent only with the request and is never saved. Use a personal account, not a seller or partner account. It expires, so paste a fresh one if you get an error. You can also add reviews by pasting text below the product.</p>
            <input type="password" autoComplete="off" className="mt-3 w-full rounded-lg border p-3 text-sm" placeholder="Amazon cookie (optional)" value={cookie} onChange={(e) => setCookie(e.target.value)} />
          </details>
        )}
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>}
        {notice && <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</div>}

        {result && p && (
          <>
            <div className="flex items-center gap-3 text-sm">
              <span className={`rounded-full px-3 py-1 ${result.cached ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>
                {result.cached ? "Saved data (0 requests used)" : "Fresh from Canopy"}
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
                {analysis.reviewCount < 10 && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Low sample: only {analysis.reviewCount} reviews analysed. Treat percentages as rough, and add more reviews for reliable results.
                  </p>
                )}
                <div className="grid gap-4 md:grid-cols-3">
                  {[["complaint", "Complaints", "bg-red-50 border-red-200"], ["missing_feature", "Missing features", "bg-amber-50 border-amber-200"], ["praise", "What buyers love", "bg-green-50 border-green-200"]].map(([k, label, cls]) => (
                    <div key={k} className={`rounded-xl border p-4 ${cls}`}>
                      <h4 className="mb-2 font-semibold">{label}</h4>
                      {analysis.themes.filter((t: any) => t.kind === k).length === 0 && <p className="text-sm text-gray-500">None found in these reviews</p>}
                      <ul className="space-y-1 text-sm">
                        {analysis.themes.filter((t: any) => t.kind === k).slice(0, 8).map((t: any) => (
                          <li key={t.theme} className={t.mentions === 1 ? "opacity-60" : ""}>
                            <div className="flex justify-between gap-2"><span>{t.theme}</span><span className="font-medium">{t.mentions} · {t.percent}%</span></div>
                            {t.example && <p className="mt-0.5 truncate text-xs italic text-gray-500">“{t.example}”</p>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <article className="rounded-xl border bg-white p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Product brief</h3>
                    <button className="text-sm text-gray-500 underline" onClick={() => navigator.clipboard.writeText(analysis.brief)}>Copy brief</button>
                  </div>
                  <div className="whitespace-pre-wrap text-sm text-gray-800">{analysis.brief}</div>
                </article>

                <button className="rounded-lg bg-emerald-600 px-5 py-3 font-medium text-white disabled:opacity-40" onClick={makeListing} disabled={!!busy}>
                  {busy === "listing" ? "Writing..." : "Generate listing and improvements"}
                </button>

                {listing && (
                  <>
                    <article className="space-y-4 rounded-xl border bg-white p-6">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Suggested listing</h3>
                        <button className="text-sm text-gray-500 underline" onClick={() => navigator.clipboard.writeText(`${listing.title}\n\n${listing.bullets.map((b: string) => "• " + b).join("\n")}\n\n${listing.description}`)}>Copy all</button>
                      </div>
                      <div><p className="text-xs text-gray-500">Title</p><p className="text-sm font-medium">{listing.title}</p></div>
                      <div>
                        <p className="text-xs text-gray-500">Bullets</p>
                        <ul className="list-disc space-y-1 pl-5 text-sm">{listing.bullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>
                      </div>
                      <div><p className="text-xs text-gray-500">Description</p><p className="whitespace-pre-wrap text-sm">{listing.description}</p></div>
                      {p?.featureBullets?.length > 0 && (
                        <details>
                          <summary className="cursor-pointer text-sm text-gray-500">Current listing bullets</summary>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-gray-600">{p.featureBullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>
                        </details>
                      )}
                      <p className="text-xs text-gray-400">Review before publishing: confirm every claim is true for your product and follows Amazon listing rules.</p>
                    </article>

                    <article className="space-y-3 rounded-xl border bg-white p-6">
                      <h3 className="text-lg font-semibold">Product improvements</h3>
                      {listing.improvements.map((x: any, i: number) => (
                        <div key={i} className="rounded-lg border p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{x.change}</span>
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-800">Impact: {x.impact}</span>
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">Effort: {x.effort}</span>
                          </div>
                          <p className="mt-1 text-sm text-gray-600">{x.reason}</p>
                        </div>
                      ))}
                    </article>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
