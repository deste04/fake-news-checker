import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["100.64.0.0", 10]] as const)
  blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10]] as const)
  blocked.addSubnet(net, bits, "ipv6");

// Blocks URLs pointing to the local network (SSRF). ponytail: no DNS pinning, add it if exposed to hostile users.
async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Invalid URL");
  const addrs = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  for (const { address, family } of addrs) {
    const v4mapped = address.startsWith("::ffff:") && isIP(address.slice(7)) === 4;
    if (v4mapped ? blocked.check(address.slice(7), "ipv4") : blocked.check(address, family === 6 ? "ipv6" : "ipv4"))
      throw new Error("URL not allowed");
  }
}

// HTML's Latin-1 entities name U+00A0 to U+00FF in order (&egrave; is U+00E8), plus the usual punctuation.
const LATIN1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";
const ENTITIES: Record<string, string> = {
  ...Object.fromEntries(LATIN1.split(" ").map((name, i) => [name, String.fromCharCode(0xa0 + i)])),
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", lsquo: "'", rsquo: "'", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", euro: "€",
};
const codePoint = (n: number, fallback: string) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : fallback);
export const decode = (s: string) =>
  s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z0-9]+));/gi, (all, dec, hex, name) =>
    dec || hex ? codePoint(parseInt(dec ?? hex, dec ? 10 : 16), all) : (ENTITIES[name] ?? all),
  ).replace(/ /g, " ");

const BOT_WALL =
  /enable (cookies|javascript)|security service to protect|checking your browser|verify (you are|that you are) (a )?human|just a moment|attention required|access denied|are you a robot|captcha/i;

/** Downloads the page and returns its title and the text of its paragraphs. */
export async function fetchArticle(raw: string): Promise<{ title: string; text: string; image: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 Veritas" } });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { url = new URL(next, url); continue; }
    if (!res.ok) throw new Error(`Page not reachable (${res.status})`);
    // Scripts and styles can hold "<p>" inside strings, which would pull code into the text.
    const page = (await res.text()).slice(0, 2_000_000);
    const html = page.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "");
    const title =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    // ponytail: regex extraction on <p>, switch to @mozilla/readability if results are poor
    const text = [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, " "))
      .join(" ");
    // og:image, with its attributes in either order; resolved against the page so relative paths work.
    const ogImage = html.match(/<meta[^>]+(?:property|name)=["']og:image["'][^>]*>/i)?.[0].match(/content=["']([^"']+)["']/i)?.[1];
    const image = ogImage ? URL.parse(decode(ogImage), url)?.href ?? "" : "";
    const result = { title: decode(title).replace(/\s+/g, " ").trim(), text: decode(text).replace(/\s+/g, " ").trim(), image };
    // Bot filters (Cloudflare, Gcore, ...) answer with a short challenge page instead of the article: don't score it.
    if (result.text.length < 1500 && BOT_WALL.test(`${result.title} ${result.text}`))
      throw new Error("This site blocks automated downloads, so the article could not be read");
    // Paywalled articles say so in their structured data (a JSON-LD script, so read before scripts are dropped) and send only the standfirst and the menus.
    if (result.text.length < 1500 && /"isAccessibleForFree"\s*:\s*(false|"false")/i.test(page))
      throw new Error("This article is behind a paywall, so its text could not be read");
    return result;
  }
  throw new Error("Too many redirects");
}

/**
 * The article's preview image as a data URI, so the reader's browser never contacts the news site.
 * "" when missing, too big (300 KB), not an image or slow. ponytail: no redirects followed, most og:image links are direct.
 */
export async function fetchImage(src: string): Promise<string> {
  try {
    const url = new URL(src);
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(4000), headers: { "user-agent": "Mozilla/5.0 Veritas" } });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return "";
    const bytes = Buffer.from(await res.arrayBuffer());
    return bytes.length > 300_000 ? "" : `data:${type.split(";")[0]};base64,${bytes.toString("base64")}`;
  } catch {
    return "";
  }
}
