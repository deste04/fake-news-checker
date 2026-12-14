export type FactCheck = { claim: string; rating: string; publisher: string; url: string };

type ApiClaim = {
  text?: string;
  claimReview?: { publisher?: { name?: string; site?: string }; url?: string; textualRating?: string }[];
};

/** "Headline | Site" or "Headline - Site" → "Headline". ponytail: drops anything after the first " - ", fine for most headlines. */
export function headline(title: string): string {
  return title.split(/\s[|–—-]\s/)[0].trim();
}

/**
 * Published fact checks (Google Fact Check Tools, ClaimReview) that match the query.
 * null when GOOGLE_FACT_CHECK_API_KEY is not set; [] when nothing matches or Google is unreachable,
 * so a Google outage never breaks the style check.
 */
export async function searchFactChecks(query: string): Promise<FactCheck[] | null> {
  const key = process.env.GOOGLE_FACT_CHECK_API_KEY;
  if (!key) return null;
  if (query.length < 10) return [];
  const api = new URL("https://factchecktools.googleapis.com/v1alpha1/claims:search");
  api.search = new URLSearchParams({ query: query.slice(0, 200), pageSize: "5", key }).toString();
  try {
    const res = await fetch(api, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Fact Check API ${res.status}`);
    const { claims = [] }: { claims?: ApiClaim[] } = await res.json();
    return claims.flatMap((c) => {
      const r = c.claimReview?.[0];
      if (!c.text || !r?.url || !r.textualRating) return [];
      return [{ claim: c.text, rating: r.textualRating, publisher: r.publisher?.name ?? r.publisher?.site ?? new URL(r.url).hostname, url: r.url }];
    }).slice(0, 3);
  } catch (e) {
    console.error(e);
    return [];
  }
}
