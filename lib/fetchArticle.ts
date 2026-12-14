import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["100.64.0.0", 10]] as const)
  blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10]] as const)
  blocked.addSubnet(net, bits, "ipv6");

// Blocca URL verso rete locale (SSRF). ponytail: niente pinning DNS, aggiungerlo se esposto a utenti ostili.
async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("URL non valido");
  const addrs = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  for (const { address, family } of addrs) {
    const v4mapped = address.startsWith("::ffff:") && isIP(address.slice(7)) === 4;
    if (v4mapped ? blocked.check(address.slice(7), "ipv4") : blocked.check(address, family === 6 ? "ipv6" : "ipv4"))
      throw new Error("URL non consentito");
  }
}

/** Scarica la pagina e restituisce il testo dei paragrafi. */
export async function fetchArticle(raw: string): Promise<string> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 Veritas" } });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { url = new URL(next, url); continue; }
    if (!res.ok) throw new Error(`Pagina non raggiungibile (${res.status})`);
    const html = (await res.text()).slice(0, 2_000_000);
    // ponytail: estrazione via regex sui <p>, passare a @mozilla/readability se i risultati sono scarsi
    return [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, " "))
      .join(" ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }
  throw new Error("Troppi redirect");
}
