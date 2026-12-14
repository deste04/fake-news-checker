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

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;/g, "'");

/** Downloads the page and returns its title and the text of its paragraphs. */
export async function fetchArticle(raw: string): Promise<{ title: string; text: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 Veritas" } });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { url = new URL(next, url); continue; }
    if (!res.ok) throw new Error(`Page not reachable (${res.status})`);
    // Scripts and styles can hold "<p>" inside strings, which would pull code into the text.
    const html = (await res.text()).slice(0, 2_000_000).replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "");
    const title =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    // ponytail: regex extraction on <p>, switch to @mozilla/readability if results are poor
    const text = [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, " "))
      .join(" ");
    return { title: decode(title).replace(/\s+/g, " ").trim(), text: decode(text).replace(/\s+/g, " ").trim() };
  }
  throw new Error("Too many redirects");
}
