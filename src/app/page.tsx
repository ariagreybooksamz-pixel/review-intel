"use client";
import { useState } from "react";

export default function Home() {
  const [asin, setAsin] = useState("");
  const [out, setOut] = useState("");
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    setOut("");
    try {
      const res = await fetch("/api/fetch-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: asin.trim() }),
      });
      setOut(JSON.stringify(await res.json(), null, 2));
    } catch (e) {
      setOut(String(e));
    }
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-2xl p-8 space-y-4">
      <h1 className="text-2xl font-bold">Review Intelligence</h1>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded border p-2 text-black"
          placeholder="Enter an ASIN, e.g. B0XXXXXXXX"
          value={asin}
          onChange={(e) => setAsin(e.target.value)}
        />
        <button
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          onClick={run}
          disabled={loading || !asin.trim()}
        >
          {loading ? "Loading..." : "Fetch"}
        </button>
      </div>
      <pre className="overflow-auto rounded bg-gray-100 p-4 text-sm text-black">
        {out || "Result will appear here"}
      </pre>
    </main>
  );
}
