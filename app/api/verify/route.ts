import { fetchArticle } from "@/lib/fetchArticle";
import { predictFake } from "@/lib/model";

const MIN_WORDS = 30;

// Satire mimics wire-service style, so the style model calls it real. ponytail: a fixed list, add sites as they come up.
const SATIRE = new Set([
  "babylonbee.com", "theonion.com", "clickhole.com", "thebeaverton.com", "newsthump.com", "thedailymash.co.uk",
  "waterfordwhispersnews.com", "duffelblog.com", "reductress.com", "lercio.it", "ilfattoquotidaino.it",
  "legiornalismo.com", "theshovel.com.au", "elmundotoday.com", "legorafi.fr", "der-postillon.com",
]);
const isSatire = (url: string) => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return [...SATIRE].some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  let text = typeof body?.text === "string" ? body.text.trim() : "";
  let title = "";
  let sources: number | undefined;
  if (!url && !text) return Response.json({ error: "A link or a text is required" }, { status: 400 });

  // Pasted text is scored as is: the link, if any, is only shown as the source.
  if (url && !text) {
    try {
      ({ title, text, sources } = await fetchArticle(url));
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : "Link could not be read" }, { status: 422 });
    }
  }
  text = text.slice(0, 100_000);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS) return Response.json({ error: "Text too short" }, { status: 422 });

  const { fake, lang } = await predictFake(text);
  return Response.json({
    verdict: fake >= 0.5 ? "fake" : "real",
    satire: !!url && isSatire(url),
    fakeProbability: fake,
    confidence: Math.max(fake, 1 - fake),
    words,
    lang,
    title,
    sources,
  });
}
