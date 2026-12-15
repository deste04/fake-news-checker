import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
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

// Crawlers whose block in robots.txt reserves text and data mining (EU Directive 2019/790, art. 4), the signal ml/build_it.py checks by hand.
const TDM_AGENTS = /^(\*|veritas|gptbot|ccbot|google-extended|claudebot|anthropic-ai|applebot-extended|perplexitybot|bytespider|meta-externalagent|cohere-ai|ai2bot)$/i;
const TDM_ERROR = "This site reserves its articles from automated analysis, so Veritas did not read it";

/**
 * True when the site's robots.txt disallows this path to a TDM_AGENTS crawler. Unreachable robots.txt counts as no reservation.
 * ponytail: Allow lines don't override Disallow, which only errs on the side of not reading; no /.well-known/tdmrep.json, add it if Italian outlets adopt TDMRep.
 */
export function robotsReserves(robots: string, path: string) {
  let agents: string[] = [];
  let inRules = false;
  for (const line of robots.split(/\r?\n/)) {
    const [key, ...rest] = line.replace(/#.*/, "").split(":");
    const field = key.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (field === "user-agent") {
      if (inRules) {
        agents = [];
        inRules = false;
      }
      agents.push(value);
    } else if (field === "allow" || field === "disallow") {
      inRules = true;
      if (field !== "disallow" || !value || !agents.some((a) => TDM_AGENTS.test(a))) continue;
      // Robots patterns: * is any text, a trailing $ ends the path; the rest is literal.
      if (new RegExp("^" + value.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")).test(path)) return true;
    }
  }
  return false;
}

// robots.txt per site, kept 10 minutes: a batch of articles from one site asks for it once. "" when unreachable.
const robotsCache = new Map<string, { at: number; text: Promise<string> }>();
export function robotsTxt(url: URL): Promise<string> {
  const hit = robotsCache.get(url.origin);
  if (hit && Date.now() - hit.at < 600_000) return hit.text;
  const text = fetch(new URL("/robots.txt", url), { redirect: "manual", signal: AbortSignal.timeout(4000), headers: { "user-agent": "Mozilla/5.0 Veritas" } })
    .then(async (res) => (res.ok ? (await res.text()).slice(0, 500_000) : ""))
    .catch(() => "");
  robotsCache.set(url.origin, { at: Date.now(), text });
  return text;
}

async function tdmReserved(url: URL) {
  return robotsReserves(await robotsTxt(url), url.pathname + url.search);
}

// The text of every <p>, tags dropped.
const paragraphs = (html: string) =>
  [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, " "))
    .join(" ")
    .trim();

// Government, parliament and court sites, and documents (PDF): what a sourced report links to.
// shortcut: a fixed list of hosts, add national ones as articles from new countries come up.
const PRIMARY_HOST = /(^|\.)(gov|mil)(\.[a-z]{2})?$|\.gov\.[a-z]{2}$|(^|\.)(europa\.eu|governo\.it|camera\.it|senato\.it|gazzettaufficiale\.it|parliament\.uk|courtlistener\.com|documentcloud\.org)$|^comune\.[a-z.-]+\.it$/;

/** Distinct links in the article body that point to a primary source. */
export function primarySources(body: string, base: URL) {
  const found = new Set<string>();
  for (const [, href] of body.matchAll(/<a\b[^>]*?\shref\s*=\s*["']?([^"'\s>]+)/gi)) {
    try {
      const u = new URL(decode(href), base);
      if (/^https?:$/.test(u.protocol) && (PRIMARY_HOST.test(u.hostname) || /\.pdf$/i.test(u.pathname))) found.add(u.href.replace(/#.*$/, ""));
    } catch {}
  }
  return found.size;
}

/** Downloads the page and returns its title, the text of its paragraphs and how many primary sources the article links. Pages that reserve text and data mining are refused. */
export async function fetchArticle(raw: string): Promise<{ title: string; text: string; sources: number }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    if (await tdmReserved(url)) throw new Error(TDM_ERROR);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 Veritas" } });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { url = new URL(next, url); continue; }
    if (!res.ok) throw new Error(`Page not reachable (${res.status})`);
    // TDMRep reservation, as an HTTP header or a meta tag: the page is dropped unread.
    if (res.headers.get("tdm-reservation")?.trim() === "1") throw new Error(TDM_ERROR);
    // Scripts and styles can hold "<p>" inside strings, which would pull code into the text.
    const page = (await res.text()).slice(0, 2_000_000);
    const html = page.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "");
    const tdmMeta = html.match(/<meta[^>]+name=["']tdm-reservation["'][^>]*>/i)?.[0].match(/content=["']\s*1\s*["']/i);
    if (tdmMeta) throw new Error(TDM_ERROR);
    const title =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    // Readability (Firefox's reader view) keeps the article body and drops banners, menus and sidebars;
    // pages it can't make sense of fall back to every <p> on the page.
    const body = new Readability(parseHTML(html).document).parse()?.content ?? html;
    const text = paragraphs(body) || paragraphs(html);
    const result = { title: decode(title).replace(/\s+/g, " ").trim(), text: decode(text).replace(/\s+/g, " ").trim(), sources: primarySources(body, url) };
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
