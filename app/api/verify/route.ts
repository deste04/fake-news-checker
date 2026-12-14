import { headline, searchFactChecks } from "@/lib/factCheck";
import { fetchArticle } from "@/lib/fetchArticle";
import { predictFake } from "@/lib/model";

const MIN_WORDS = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  let text = typeof body?.text === "string" ? body.text.trim() : "";
  let title = "";
  if (!url && !text) return Response.json({ error: "A link or a text is required" }, { status: 400 });

  if (url) {
    try {
      ({ title, text } = await fetchArticle(url));
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : "Link could not be read" }, { status: 422 });
    }
  }
  text = text.slice(0, 100_000);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS) return Response.json({ error: "Text too short" }, { status: 422 });

  // Pasted text has no title: its first sentence stands in for the headline.
  const query = title ? headline(title) : text.split(/(?<=[.!?])\s/)[0];
  const [{ fake, lang }, factChecks] = await Promise.all([predictFake(text), searchFactChecks(query)]);
  return Response.json({
    verdict: fake >= 0.5 ? "fake" : "real",
    fakeProbability: fake,
    confidence: Math.max(fake, 1 - fake),
    words,
    lang,
    excerpt: text.slice(0, 280),
    title,
    factChecks,
  });
}
