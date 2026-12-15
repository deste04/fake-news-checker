// Run: npx tsx lib/fetchArticle.check.ts
import assert from "node:assert";
import { primarySources, robotsReserves as r } from "./fetchArticle";

const base = new URL("https://news.example/a/b");
assert.equal(primarySources(`<a href=/docs/x.pdf>a</a> <a href="https://www.redmond.gov/1301/x">b</a> <a href='https://www.redmond.gov/1301/x#top'>c</a>`, base), 2);
assert.equal(primarySources(`<a href="https://www.governo.it/x">a</a> <a href="https://comune.milano.it/y">b</a> <a href="https://ec.europa.eu/z">c</a>`, base), 3);
assert.equal(primarySources(`<a href="https://en.wikipedia.org/x">a</a> <a href="https://govtrack.us.example.com/">b</a> <a href="mailto:x@y.gov">c</a>`, base), 0);

assert(r("User-agent: GPTBot\nDisallow: /", "/news/1"));
assert(r("User-agent: Googlebot\nUser-agent: CCBot\nDisallow: /articoli/", "/articoli/x"));
assert(!r("User-agent: CCBot\nDisallow: /articoli/", "/sport/x"));
assert(!r("User-agent: Googlebot\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /", "/x"));
assert(!r("User-agent: GPTBot\nDisallow:", "/x"));
assert(r("User-agent: *\nDisallow: /*.html$", "/a/b.html"));
assert(!r("User-agent: *\nDisallow: /*.html$", "/a/b.html?x"));
assert(!r("User-agent: Googlebot\nDisallow: /\nUser-agent: x\n", "/x"));
console.log("ok");
