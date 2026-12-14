import { fetchArticle } from "@/lib/fetchArticle";
import { predictFake } from "@/lib/model";

const MIN_WORDS = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  let text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!url && !text) return Response.json({ error: "Serve un link o un testo" }, { status: 400 });

  if (url) {
    try {
      text = await fetchArticle(url);
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : "Link non leggibile" }, { status: 422 });
    }
  }
  text = text.slice(0, 100_000);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS) return Response.json({ error: "Testo troppo corto" }, { status: 422 });

  const fake = await predictFake(text);
  return Response.json({
    verdict: fake >= 0.5 ? "fake" : "real",
    fakeProbability: fake,
    confidence: Math.max(fake, 1 - fake),
    words,
    excerpt: text.slice(0, 280),
  });
}
