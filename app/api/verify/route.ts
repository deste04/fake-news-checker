import { fetchArticle, fetchImage } from "@/lib/fetchArticle";
import { predictFake } from "@/lib/model";

const MIN_WORDS = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  let text = typeof body?.text === "string" ? body.text.trim() : "";
  let title = "";
  let image = "";
  if (!url && !text) return Response.json({ error: "A link or a text is required" }, { status: 400 });

  // Pasted text is scored as is: the link, if any, is only shown as the source.
  if (url && !text) {
    try {
      ({ title, text, image } = await fetchArticle(url));
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : "Link could not be read" }, { status: 422 });
    }
  }
  text = text.slice(0, 100_000);
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS) return Response.json({ error: "Text too short" }, { status: 422 });

  const [{ fake, lang }, thumbnail] = await Promise.all([predictFake(text), image ? fetchImage(image) : ""]);
  return Response.json({
    verdict: fake >= 0.5 ? "fake" : "real",
    fakeProbability: fake,
    confidence: Math.max(fake, 1 - fake),
    words,
    lang,
    excerpt: text.slice(0, 280),
    title,
    thumbnail,
  });
}
