/**
 * Builds a training CSV (url, date, source, label, text) from the outlets' sitemaps, for train.py.
 *
 * Usage (from the repo root):
 *   npx tsx ml/collect.ts ml/outlets-it.csv [--per 500] [--since 2025-01-01] [--out ml/data/own-it.csv]
 *   cd ml && python train.py it data/own-it.csv && ./convert.sh it
 *
 * Outlets file: one per line, "name,label,site[,sitemap]", label 0 = trustworthy, 1 = untrustworthy; # starts a comment.
 * The sitemap defaults to the Sitemap: lines of the site's robots.txt, then /sitemap.xml.
 *
 * Articles go through lib/fetchArticle, so sites and pages that reserve text and data mining are skipped, and so are
 * paywalls and bot filters. Each outlet's robots.txt is saved in ml/data/robots/ with the date, as a record that mining
 * was allowed when the text was collected. Rerunning resumes: URLs already in the output are skipped.
 * The output stays in ml/data/, which git ignores: art. 70-quater L. 633/1941 allows these copies for mining, not publishing them.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fetchArticle, robotsReserves, robotsTxt } from "../lib/fetchArticle";

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
if (!args[0] || args[0].startsWith("--")) {
  console.error("usage: npx tsx ml/collect.ts outlets.csv [--per 500] [--since YYYY-MM-DD] [--out ml/data/own.csv]");
  process.exit(1);
}
const PER = Number(opt("per", "500"));
const SINCE = opt("since", new Date(Date.now() - 2 * 365 * 864e5).toISOString().slice(0, 10));
const OUT = opt("out", "ml/data/own.csv");
const MIN_WORDS = 100;
const HEADERS = { "user-agent": "Mozilla/5.0 Veritas" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Outlet = { name: string; label: "0" | "1"; site: URL; sitemap?: string };
const outlets: Outlet[] = readFileSync(args[0], "utf8")
  .split("\n")
  .map((line) => line.replace(/#.*/, "").trim())
  .filter((line) => line && !line.startsWith("name,"))
  .map((line) => {
    const [name, label, site, sitemap] = line.split(",").map((s) => s.trim());
    if ((label !== "0" && label !== "1") || !URL.canParse(site)) throw new Error(`Bad outlet line: ${line}`);
    return { name, label, site: new URL(site), sitemap: sitemap || undefined };
  });

// A news article's path ends in a slug of 4+ words ("/2026/12/01/il-governo-approva-la-manovra/"); sections and tags don't.
const ARTICLE = /[a-z0-9à-ù]+(?:-[a-z0-9à-ù]+){3,}/i;
const NOT_ARTICLE = /\/(tag|tags|categoria|category|categorie|author|autore|autori|page|pagina|video|gallery|foto)\//i;
// Sentences that belong to the page, not the article: they would teach the model each outlet's furniture.
const BOILERPLATE = /leggi anche|iscriviti|newsletter|riproduzione riservata|diritti riservati|©|clicca qui|seguici su|read more|sign up|all rights reserved|issn|tribunale d|partita iva|p\. ?iva|testata giornalistica/i;

const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
const fingerprint = (text: string) => createHash("sha1").update(text.slice(0, 500)).digest("hex");

// Resume: every field is quoted and texts have no newlines, so each line is one row.
const done = new Set<string>();
const seen = new Set<string>();
const saved = new Map<string, number>();
if (existsSync(OUT)) {
  for (const line of readFileSync(OUT, "utf8").split("\n").slice(1)) {
    const fields = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));
    if (fields.length < 5) continue;
    done.add(fields[0]);
    seen.add(fingerprint(fields[4]));
    saved.set(fields[2], (saved.get(fields[2]) ?? 0) + 1);
  }
} else {
  mkdirSync(OUT.replace(/\/[^/]*$/, ""), { recursive: true });
  writeFileSync(OUT, "url,date,source,label,text\n");
}

async function getXml(url: string) {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return "";
    const bytes = Buffer.from(await res.arrayBuffer());
    return (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8");
  } catch {
    return "";
  }
}

// <url> or <sitemap> entries of a sitemap file: address and last change date ("" when the file has none).
const entries = (xml: string, tag: "url" | "sitemap") =>
  [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))]
    .map((m) => ({
      loc: (m[1].match(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/)?.[1] ?? "").replace(/&amp;/g, "&"),
      date: m[1].match(/<lastmod>\s*([^<\s]+)/)?.[1].slice(0, 10) ?? "",
    }))
    .filter((e) => URL.canParse(e.loc) && (!e.date || e.date >= SINCE));

/** Article addresses from the outlet's sitemaps, nested ones included. ponytail: at most 60 sitemap files per outlet. */
async function articleUrls(outlet: Outlet, robots: string) {
  const queue = outlet.sitemap ? [outlet.sitemap] : [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (!queue.length) queue.push(new URL("/sitemap.xml", outlet.site).href);
  const found = new Map<string, string>();
  for (let files = 0; queue.length && files < 60; files++) {
    const xml = await getXml(queue.shift()!);
    queue.push(...entries(xml, "sitemap").map((e) => e.loc));
    for (const { loc, date } of entries(xml, "url")) {
      const { pathname } = new URL(loc);
      if (ARTICLE.test(pathname) && !NOT_ARTICLE.test(pathname)) found.set(loc, date);
    }
    await sleep(1000);
  }
  return [...found];
}

// Fisher-Yates with a fixed seed: a spread of dates and sections, the same one on every run.
function shuffle<T>(items: T[]) {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** The text without the outlet's name or address and without page furniture: they give the source away, not the style. */
function clean(text: string, outlet: Outlet) {
  const host = outlet.site.hostname.replace(/^www\./, "");
  const names = [outlet.name, host].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !BOILERPLATE.test(sentence))
    .join(" ")
    .replace(new RegExp(names.join("|"), "gi"), " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function collect(outlet: Outlet) {
  const log = (msg: string) => console.log(`[${outlet.name}] ${msg}`);
  const robots = await robotsTxt(outlet.site);
  if (robotsReserves(robots, outlet.site.pathname || "/")) return log("skipped: reserves text and data mining");
  mkdirSync("ml/data/robots", { recursive: true });
  writeFileSync(`ml/data/robots/${outlet.site.hostname}-${new Date().toISOString().slice(0, 10)}.txt`, robots);

  let count = saved.get(outlet.name) ?? 0;
  if (count >= PER) return log(`already has ${count}`);
  const urls = shuffle((await articleUrls(outlet, robots)).filter(([url]) => !done.has(url)));
  log(`${urls.length} article links since ${SINCE}, ${count} saved before`);
  let failed = 0;
  let misses = 0;
  for (const [url, date] of urls) {
    if (count >= PER) break;
    // 30 pages in a row with nothing kept: the site's pages don't fit (bot filter, short items), don't try thousands.
    if (misses >= 30) {
      log("stopped: 30 pages in a row with nothing to keep");
      break;
    }
    misses++;
    done.add(url);
    try {
      const { text } = await fetchArticle(url);
      const body = clean(text, outlet);
      const key = fingerprint(body);
      if (body.split(" ").length >= MIN_WORDS && !seen.has(key)) {
        seen.add(key);
        appendFileSync(OUT, [url, date, outlet.name, outlet.label, body].map(esc).join(",") + "\n");
        misses = 0;
        if (++count % 50 === 0) log(`${count}/${PER}`);
      }
    } catch {
      failed++;
    }
    await sleep(1000);
  }
  saved.set(outlet.name, count);
  log(`done: ${count} saved, ${failed} unreadable`);
}

// Outlets in parallel, each one's requests a second apart.
Promise.all(outlets.map(collect)).then(() => console.log(`\n${OUT}, articles per outlet:`, Object.fromEntries(outlets.map((o) => [o.name, saved.get(o.name) ?? 0]))));
