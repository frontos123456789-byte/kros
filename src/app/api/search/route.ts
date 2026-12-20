import { fits, norm, type Answer } from "../../search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CLUE_LENGTH = 240;
const MAX_MASK_LENGTH = 23;
const SOURCES = ["wikipedia", "wiktionary"] as const;

function cleanSnippet(value: unknown): string {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code) || 32),
    )
    .replace(/&#x([\da-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16) || 32),
    )
    .replace(/[\u0301\u200b]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

async function searchSource(site: (typeof SOURCES)[number], clue: string, mask: string) {
  const base = `https://${site === "wikipedia" ? "ru.wikipedia.org" : "ru.wiktionary.org"}`;
  const query = clue || `intitle:/^${norm(mask).replaceAll("е", "[её]")}$/i`;
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    format: "json",
    origin: "*",
    srsearch: query,
    srlimit: "40",
    srprop: "snippet",
  });

  const response = await fetch(`${base}/w/api.php?${params}`, {
    signal: AbortSignal.timeout(6500),
    headers: { "User-Agent": "Crossik/2.0 (crossword solver; contact: support@example.invalid)" },
    next: { revalidate: 1800 },
  });
  if (!response.ok) throw new Error(`${site} returned ${response.status}`);

  const payload: unknown = await response.json();
  const items = (payload as { query?: { search?: Array<{ title?: string; snippet?: string; pageid?: number }> } })
    ?.query?.search;
  if (!Array.isArray(items)) throw new Error(`Invalid ${site} response`);

  const results: Array<Answer & { rank: number }> = [];
  for (const [index, item] of items.entries()) {
    const title = cleanSnippet(item.title).split(", ")[0].replace(/ \(.+\)$/, "");
    const snippet = cleanSnippet(item.snippet);
    const candidates = [{ word: title, rankOffset: 0 }];

    if (/^столица\s+/i.test(clue)) {
      const city = snippet.match(/(?:столица[^.]{0,40}?[—–-]\s*|столица\s+)([А-ЯЁ][а-яё]+)/i)?.[1];
      if (city) candidates.push({ word: city, rankOffset: -4 });
    }

    for (const candidate of candidates) {
      if (!/^[а-яё]{1,23}$/i.test(candidate.word) || !fits(candidate.word, mask)) continue;
      results.push({
        word: candidate.word,
        text: snippet || `Результат из ${site === "wikipedia" ? "Википедии" : "Викисловаря"}.`,
        rank: index + candidate.rankOffset,
        url: `${base}/?curid=${Number(item.pageid)}`,
        source: site === "wikipedia" ? "Википедия" : "Викисловарь",
      });
    }
  }
  return results;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawMask = (params.get("mask") ?? "").toLowerCase();
  const clue = (params.get("clue") ?? "").replace(/[^а-яёa-z0-9]+/gi, " ").trim();

  if (
    rawMask.length > MAX_MASK_LENGTH ||
    !/^[а-яё.]*$/i.test(rawMask) ||
    clue.length > MAX_CLUE_LENGTH ||
    (!clue && !/[а-яё]/i.test(rawMask))
  ) {
    return Response.json({ error: "Некорректное определение или маска.", answers: [] }, { status: 400 });
  }

  const mask = rawMask;
  const settled = await Promise.allSettled(SOURCES.map((source) => searchSource(source, clue, mask)));
  const fulfilled = settled.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  const unique = new Map<string, Answer>();
  for (const result of fulfilled.sort((a, b) => a.rank - b.rank)) {
    const key = norm(result.word);
    if (!unique.has(key)) unique.set(key, result);
  }

  const partial = settled.some((result) => result.status === "rejected");
  if (settled.every((result) => result.status === "rejected")) {
    return Response.json(
      { error: "Внешние источники временно недоступны.", answers: [], partial: true },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(
    { answers: [...unique.values()], partial },
    { headers: { "Cache-Control": "private, max-age=300, stale-while-revalidate=900" } },
  );
}
