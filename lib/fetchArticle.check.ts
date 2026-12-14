// Run: npx tsx lib/fetchArticle.check.ts
import assert from "node:assert";
import { robotsReserves as r } from "./fetchArticle";

assert(r("User-agent: GPTBot\nDisallow: /", "/news/1"));
assert(r("User-agent: Googlebot\nUser-agent: CCBot\nDisallow: /articoli/", "/articoli/x"));
assert(!r("User-agent: CCBot\nDisallow: /articoli/", "/sport/x"));
assert(!r("User-agent: Googlebot\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /", "/x"));
assert(!r("User-agent: GPTBot\nDisallow:", "/x"));
assert(r("User-agent: *\nDisallow: /*.html$", "/a/b.html"));
assert(!r("User-agent: *\nDisallow: /*.html$", "/a/b.html?x"));
assert(!r("User-agent: Googlebot\nDisallow: /\nUser-agent: x\n", "/x"));
console.log("ok");
