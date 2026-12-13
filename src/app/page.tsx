"use client";

import { useState } from "react";
import Image from "next/image";
import { SAMPLE_ASIN, sampleAnalysis, sampleProduct, sampleReviews } from "@/lib/sampleReviews";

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
  ["US", "amazon.com"], ["UK", "amazon.co.uk"], ["CA", "amazon.ca"], ["AU", "amazon.com.au"],
  ["IN", "amazon.in"], ["DE", "amazon.de"], ["FR", "amazon.fr"], ["IT", "amazon.it"], ["ES", "amazon.es"],
];
const STAR = ["", "one", "two", "three", "four", "five"];

async function post(url: string, body: object) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  let json: any;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("The service is temporarily unavailable. Please try again.");
  }
  if (!res.ok) throw new Error(json.error ?? "We could not complete that request.");
  return json;
}

function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/api key|unauthorized|401|429|quota|billing/i.test(message)) {
    return "The AI service is temporarily unavailable. The sample result is still available with no account or API key.";
  }
  if (/fetch|network|failed to fetch/i.test(message)) {
    return "We could not reach the service. Check your connection and try again.";
  }
  return message.length > 160 ? "Something went wrong. Please try again." : message;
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
  const [showAllReviews, setShowAllReviews] = useState(false);

  async function guard(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy("");
    }
  }

  const load = async (refresh = false, a = asin) => {
    setAnalysis(null);
    setListing(null);
    setShowAllReviews(false);
    setResult(await post("/api/fetch-product", {
      asin: a.trim(), domain, refresh, cookie: domain === "US" ? cookie.trim() : "",
    }));
  };

  const addReviews = () => guard("add", async () => {
    if (!result?.asin) throw new Error("Fetch a product or try the sample first.");
    const j = await post("/api/add-reviews", { asin: result.asin, text: pasteText });
    setPasteText("");
    setNotice(`${j.added} reviews added successfully.`);
    await load(false, result.asin);
  });

  const makeListing = () => guard("listing", async () => {
    setListing((await post("/api/listing", { asin: result.asin })).listing);
  });

  const analyze = () => guard("analyze", async () => {
    setAnalysis(await post("/api/analyze", { asin: result.asin }));
  });

  const trySample = () => guard("sample", async () => {
    setAsin(SAMPLE_ASIN);
    setListing(null);
    setShowAllReviews(false);
    setNotice("Running the 25-review sample…");

    const mapped = sampleReviews.map((r) => ({
      source_id: r.source_id,
      title: r.title,
      body: r.body,
      rating: r.rating,
      reviewed_at: null,
      verified: r.verified,
    }));

    setResult({
      ok: true,
      cached: true,
      asin: SAMPLE_ASIN,
      domain: "US",
      product: sampleProduct,
      reviews: mapped,
    });

    try {
      const text = sampleReviews
        .map((r) => `${r.rating} stars\n${r.body}`)
        .join("\n---\n");
      await post("/api/add-reviews", { asin: SAMPLE_ASIN, text });
      const liveAnalysis = await post("/api/analyze", { asin: SAMPLE_ASIN });
      setAnalysis(liveAnalysis);
      setNotice("Sample analysis complete.");
    } catch {
      setAnalysis(sampleAnalysis);
      setNotice("Showing the precomputed sample brief. No API key or account is required.");
    }
  });

  const p = result?.product;
  const reviews: Review[] = result?.reviews ?? [];
  const bars = p?.ratingsBreakdown
    ? [5, 4, 3, 2, 1].map((n) => ({ n, c: p.ratingsBreakdown[`${STAR[n]}StarRatingsCount`] ?? 0 }))
    : [];
  const total = bars.reduce((s, b) => s + b.c, 0) || 1;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-bold sm:text-xl">Review Intelligence</h1>
            <p className="text-xs text-slate-500 sm:text-sm">Turn competitor reviews into product briefs</p>
          </div>
          <a
            href="https://area71bd.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visit Area71"
            className="shrink-0"
          >
            <Image
              src="/area71-logo.png"
              alt="Area71"
              width={246}
              height={102}
              className="h-7 w-auto"
              priority
            />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="hidden" aria-hidden="true">Review Intelligence demo</p>
              <h2 className="text-xl font-bold sm:text-2xl">See a complete product brief in one click</h2>
              <p className="mt-1 text-sm text-slate-600">Try 25 realistic water-bottle reviews. No account or API key needed.</p>
            </div>
            <button
              onClick={trySample}
              disabled={!!busy}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
            >
              {busy === "sample" ? "Preparing sample…" : "Try a sample"}
            </button>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border bg-white p-4 sm:p-5">
          <h2 className="font-semibold">Fetch or paste competitor data</h2>
          <p className="text-xs text-slate-500">Live Amazon data via official API coming soon.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="rounded-lg border bg-white p-3 text-sm" value={domain} onChange={(e) => setDomain(e.target.value)}>
              {DOMAINS.map(([code, site]) => <option key={code} value={code}>{site}</option>)}
            </select>
            <input
              className="min-w-0 flex-1 rounded-lg border p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="ASIN, e.g. B0XXXXXXXX"
              value={asin}
              onChange={(e) => setAsin(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && asin.trim() && guard("fetch", () => load())}
            />
            <button
              className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
              onClick={() => guard("fetch", () => load())}
              disabled={!!busy || !asin.trim()}
            >
              {busy === "fetch" ? "Loading…" : "Fetch"}
            </button>
          </div>
        </section>

        {domain === "US" && (
          <details className="rounded-xl border bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-slate-700">Advanced (developer only)</summary>
            <p className="mt-2 text-sm text-slate-500">Optional amazon.com review cookie. This is not needed for the sample or pasted reviews and is sent only with the request.</p>
            <input type="password" autoComplete="off" className="mt-3 w-full rounded-lg border p-3 text-sm" placeholder="Amazon cookie (optional)" value={cookie} onChange={(e) => setCookie(e.target.value)} />
          </details>
        )}

        {busy && (
          <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-800" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            <span>{busy === "sample" || busy === "analyze" ? "Analyzing reviews…" : busy === "listing" ? "Creating listing suggestions…" : "Loading…"}</span>
          </div>
        )}

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

        {result && p && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className={`rounded-full px-3 py-1 ${result.cached ? "bg-blue-100 text-blue-800" : "bg-emerald-100 text-emerald-800"}`}>
                {result.cached ? "Saved or sample data (no live request)" : "Fresh from Canopy"}
              </span>
              {result.asin !== SAMPLE_ASIN && (
                <button className="text-slate-500 underline disabled:opacity-40" onClick={() => guard("fetch", () => load(true))} disabled={!!busy}>Refresh data</button>
              )}
            </div>

            <section className="flex flex-col gap-5 rounded-2xl border bg-white p-5 shadow-sm sm:flex-row sm:p-6">
              {p.mainImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.mainImageUrl} alt={p.title} className="h-40 w-40 self-center object-contain sm:self-start" />
              )}
              <div className="flex-1 space-y-2">
                <h2 className="text-lg font-bold">{p.title}</h2>
                {p.brand && <p className="text-sm text-slate-500">{p.brand}</p>}
                <div className="flex flex-wrap gap-4 text-sm">
                  {p.price?.display && <span className="font-semibold">{p.price.display}</span>}
                  {p.rating && <span className="text-amber-600">★ {p.rating}</span>}
                  {p.ratingsTotal != null && <span>{p.ratingsTotal} ratings</span>}
                </div>
                <p className="text-xs text-slate-400">ASIN {result.asin}</p>
              </div>
              {bars.length > 0 && (
                <div className="w-full space-y-1 sm:w-56">
                  {bars.map((b) => (
                    <div key={b.n} className="flex items-center gap-2 text-xs">
                      <span className="w-6">{b.n}★</span>
                      <div className="h-2 flex-1 rounded bg-slate-200"><div className="h-2 rounded bg-amber-500" style={{ width: `${(b.c / total) * 100}%` }} /></div>
                      <span className="w-8 text-right">{b.c}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {result.asin !== SAMPLE_ASIN && (
              <details className="rounded-xl border bg-white p-4" open={reviews.length === 0}>
                <summary className="cursor-pointer font-semibold">Paste reviews</summary>
                <p className="mt-2 text-sm text-slate-500">Separate reviews with a line containing only <code>---</code>. Start a review with its rating, like <code>2 stars</code>. Leave out reviewer names.</p>
                <textarea
                  className="mt-3 h-40 w-full rounded-lg border p-3 text-sm"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"1 star\nThe lid cracked after a week...\n---\n4 stars\nGreat size but the lid feels flimsy..."}
                />
                <button
                  className="mt-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                  onClick={addReviews}
                  disabled={!!busy || !pasteText.trim()}
                >
                  {busy === "add" ? "Adding…" : "Add reviews"}
                </button>
              </details>
            )}

            {result.asin !== SAMPLE_ASIN && (
              <button
                className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-40"
                onClick={analyze}
                disabled={!!busy || reviews.length === 0}
              >
                {busy === "analyze" ? "Analyzing…" : "Analyze reviews"}
              </button>
            )}

            {analysis && (
              <section className="space-y-4">
                {analysis.reviewCount < 10 && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Low sample: only {analysis.reviewCount} reviews analysed. Treat percentages as directional.
                  </p>
                )}

                <div className="grid gap-4 lg:grid-cols-3">
                  {[
                    ["complaint", "Top complaints", "border-red-200 bg-red-50"],
                    ["missing_feature", "Missing features", "border-amber-200 bg-amber-50"],
                    ["praise", "What customers love", "border-emerald-200 bg-emerald-50"],
                  ].map(([kind, label, styles]) => (
                    <div key={kind} className={`rounded-xl border p-4 ${styles}`}>
                      <h4 className="mb-3 font-semibold">{label}</h4>
                      <ul className="space-y-3 text-sm">
                        {analysis.themes.filter((t: any) => t.kind === kind).slice(0, 8).map((t: any) => (
                          <li key={t.theme}>
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium">{t.theme}</span>
                              <span className="shrink-0 rounded-full bg-white px-2 py-1 text-xs font-semibold">{t.mentions} · {t.percent}%</span>
                            </div>
                            {t.example && <p className="mt-1 line-clamp-2 text-xs text-slate-500">“{t.example}”</p>}
                          </li>
                        ))}
                        {analysis.themes.filter((t: any) => t.kind === kind).length === 0 && <li className="text-slate-500">None found in this sample</li>}
                      </ul>
                    </div>
                  ))}
                </div>

                <article className="rounded-2xl border bg-white p-5 sm:p-6">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">Product brief</h3>
                    <button className="text-sm text-indigo-700 underline" onClick={() => navigator.clipboard.writeText(analysis.brief)}>Copy brief</button>
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{analysis.brief}</div>
                </article>

                {result.asin !== SAMPLE_ASIN && (
                  <button className="rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-40" onClick={makeListing} disabled={!!busy}>
                    {busy === "listing" ? "Creating…" : "Generate listing and improvements"}
                  </button>
                )}

                {listing && (
                  <article className="space-y-4 rounded-2xl border bg-white p-5 sm:p-6">
                    <h3 className="text-lg font-semibold">Suggested listing</h3>
                    <p className="text-sm font-medium">{listing.title}</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm">{listing.bullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>
                    <p className="whitespace-pre-wrap text-sm text-slate-700">{listing.description}</p>
                  </article>
                )}
              </section>
            )}

            {reviews.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-lg font-semibold">Reviews: {reviews.length}</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {(showAllReviews ? reviews : reviews.slice(0, 6)).map((r) => (
                    <article key={r.source_id} className="rounded-xl border bg-white p-4">
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="font-medium">{r.title || "Review"}</span>
                        {r.rating != null && <span className="shrink-0 text-amber-600">★ {r.rating}</span>}
                      </div>
                      <p className="mt-2 text-sm text-slate-700">{r.body}</p>
                    </article>
                  ))}
                </div>
                {reviews.length > 6 && (
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => setShowAllReviews((current) => !current)}
                  >
                    {showAllReviews ? "Show fewer reviews" : `Show all ${reviews.length} reviews`}
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white px-4 py-5">
        <div className="flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-500 sm:flex-row">
          <a
            href="https://area71bd.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visit Area71"
            className="shrink-0"
          >
            <Image
              src="/area71-logo.png"
              alt="Area71"
              width={246}
              height={102}
              className="h-[18px] w-auto"
            />
          </a>
          <span>Built by Area71 · Amazon Solution Provider Network partner since 2019</span>
        </div>
      </footer>
    </div>
  );
}
