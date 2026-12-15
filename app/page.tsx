"use client";

import { startTransition, useEffect, useState, ViewTransition, type CSSProperties } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Center } from "@astryxdesign/core/Center";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Field } from "@astryxdesign/core/Field";
import { InputGroup } from "@astryxdesign/core/InputGroup";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Section } from "@astryxdesign/core/Section";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { VStack } from "@astryxdesign/core/VStack";
import { FileText, Flag, Landmark, Info, Link2, RotateCcw, ScanSearch, ShieldAlert, ShieldCheck, SignalHigh, SquareArrowOutUpRight, SignalLow, SignalMedium } from "lucide-react";
import { Scan } from "loading-dev";
import { TextMorph } from "torph/react";
import { countup } from "torph/plugins/countup";

type Result = { verdict: "fake" | "real"; satire: boolean; fakeProbability: number; confidence: number; words: number; url: string; title: string; sources?: number };

/** "Headline | Site" or "Headline - Site" → "Headline". ponytail: drops anything after the first " - ", fine for most headlines. */
const headline = (title: string) => title.split(/\s[|–—-]\s/)[0].trim();

// Checked on 2026-12-15: style scores Obama 3% fake, the Natural News piece 98%. Both sites allow text and data mining (Snopes reserves it).
// Satire would now show as "Satire site", so the fake one is a real misinformation outlet. Swap them if the pages go away.
const EXAMPLES = [
  { label: "Obama succeeds Bush", url: "https://en.wikinews.org/wiki/Obama_succeeds_Bush_as_44th_president_of_the_United_States" },
  { label: "AI exposes corruption", url: "https://www.naturalnews.com/2026-12-14-open-source-ai-is-revealing-govt-corruption.html" },
];
const countupPlugins = [countup()];

const STEPS = [
  ["Read the article", "Veritas downloads the page and keeps the article body, without menus, banners or sidebars."],
  ["Split it into words", "Lowercase words and numbers, plus exclamation and question marks, quote marks and a marker for words in CAPITALS. First 300 only. Words outside the 20,000 it knows count as unknown."],
  ["Score the style", "A small neural network turns those words into one number: how much the text resembles the fake articles it was trained on."],
  ["Give a verdict", "Above 50% the text reads like fake news, below it reads like real reporting. Confidence is how far the score sits from 50%."],
];
const LIMITS = [
  ["Style, not facts", "The score never checks whether a claim is true. A sober, well written fake story can pass as real, and a clumsy true one can look fake."],
  ["English and Italian only", "English articles are scored against US politics from 2015 to 2018, Italian ones against news from 2025 and 2026, where untrustworthy political sites are the hardest to spot. Other languages and topics get unreliable scores."],
  ["Links can include page clutter", "On some sites menus and captions end up in the text and skew the score."],
  ["Some sites block it", "Pages behind a paywall or a bot filter cannot be downloaded, and sites that reserve their articles from automated analysis are not read: paste their text instead."],
];

// Signal bars show how far the score sits from the 50% line.
function signal(confidence: number) {
  if (confidence >= 0.85) return { label: "Strong", Icon: SignalHigh };
  if (confidence >= 0.65) return { label: "Moderate", Icon: SignalMedium };
  return { label: "Weak, close call", Icon: SignalLow };
}

// Headline wording follows how far the score sits from 50%, in the verdict's direction.
function verdictText(fake: boolean, score: number) {
  const lean = fake ? score : 100 - score;
  if (lean >= 90) return fake ? "Reads like fake news" : "Reads like real reporting";
  if (lean >= 70) return fake ? "Mostly reads fake" : "Mostly reads real";
  return fake ? "Leans fake" : "Leans real";
}

// Puts the overlay where the link input's text starts, in the input's font. Re-measured on resize (the padding uses vw).
function alignToInput(el: HTMLElement | null) {
  if (!el) return;
  function place() {
    const input = document.getElementById("article-link-input");
    if (!input || !el?.parentElement) return;
    const cs = getComputedStyle(input);
    el.style.left = `${input.getBoundingClientRect().left - el.parentElement.getBoundingClientRect().left}px`;
    el.style.font = cs.font;
  }
  place();
  addEventListener("resize", place);
  return () => removeEventListener("resize", place);
}

// Focusable so keyboard users get the tooltip too; tap opens it on touch.
function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip content={text}>
      <span tabIndex={0} role="img" aria-label="More info" style={{ display: "flex", cursor: "help", color: "var(--color-text-secondary)" }}>
        <Info size={13} />
      </span>
    </Tooltip>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // Article text pasted by hand when the link could not be downloaded.
  const [pasted, setPasted] = useState("");
  // The paste accordion under the link bar, opened by hand before any error.
  const [pasteOpen, setPasteOpen] = useState(false);

  const urlOk = /^https?:\/\/\S+\.\S+/.test(url.trim());

  // example: a link from EXAMPLES, checked right away without waiting for state to update.
  async function verify(example?: string) {
    if (busy) return;
    if (!example && !urlOk) return document.getElementById("article-link-input")?.focus();
    const link = example ?? url.trim();
    startTransition(() => {
      setBusy(true);
      setError(undefined);
    });
    await run(link);
  }

  // Scores the pasted text; a valid link next to it is kept only to show the source.
  async function verifyText() {
    if (busy || !pasted.trim()) return;
    startTransition(() => {
      setBusy(true);
      setError(undefined);
    });
    await run(urlOk ? url.trim() : "", pasted.trim());
  }

  async function run(link: string, text?: string) {
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: link, text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      startTransition(() => {
        setResult({ ...data, url: link });
        setBusy(false);
      });
      // Each link check gets its own history entry, so Back returns to the empty form and the result can be shared.
      // Pasted text is not in the address, so a shared link would not reproduce it: leave the address alone.
      if (text) return;
      const search = `?url=${encodeURIComponent(link)}`;
      if (location.search !== search) history.pushState(null, "", search);
    } catch (e) {
      startTransition(() => {
        setResult(undefined);
        setError(e instanceof Error ? e.message : "Unexpected error");
        setBusy(false);
      });
    }
  }

  function clear() {
    startTransition(() => {
      setResult(undefined);
      setError(undefined);
      setUrl("");
      setPasted("");
      setPasteOpen(false);
    });
    window.scrollTo({ top: 0 });
  }

  function reset() {
    clear();
    history.pushState(null, "", location.pathname);
  }

  // /?url=<link> checks that link right away, on load and on Back/Forward. Read on the client so the page stays prerendered.
  useEffect(() => {
    function fromUrl() {
      const link = new URLSearchParams(location.search).get("url");
      if (!link) return clear();
      setUrl(link);
      setBusy(true);
      run(link);
    }
    // A client-side link to plain "/" (the Veritas logo) keeps this page mounted, so drop the result here.
    // Navigation API: not in this TypeScript's DOM types yet.
    const navigation = (window as unknown as { navigation?: EventTarget }).navigation;
    function onNavigate(e: Event) {
      const to = new URL((e as Event & { destination: { url: string } }).destination.url);
      // Next fires this from inside useInsertionEffect, where state updates aren't allowed: clear once it returns.
      if (to.pathname === "/" && !to.search && !to.hash) queueMicrotask(clear);
    }
    fromUrl();
    addEventListener("popstate", fromUrl);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      removeEventListener("popstate", fromUrl);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, []);

  // Desktop shortcuts: F focuses the link field, R starts over from a result. Skipped while typing or with modifiers.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === "f" && !result && !busy) {
        e.preventDefault();
        document.getElementById("article-link-input")?.focus();
      } else if (key === "r" && result && !busy) {
        reset();
      }
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  // A known satire site is made up on purpose, whatever its style scores: shown as fake, with the score kept.
  const satire = !!result?.satire;
  const fake = result?.verdict === "fake" || satire;
  const score = busy || !result ? 0 : Math.round(result.fakeProbability * 100);
  const status = busy
    ? "Downloading the page"
    : satire ? "Satire site" : verdictText(fake, score);
  const strength = result && signal(result.confidence);

  // The server needs 30 words: count them here so the button says so before a round trip.
  const pastedWords = pasted.split(/\s+/).filter(Boolean).length;
  // Shared by the error banner and the box opened from "Paste the text instead".
  const checkTextButton = (
    <Button
      label="Check text"
      icon={<ScanSearch size={16} />}
      endContent={<span className="kbd-hint"><Kbd keys="mod+enter" /></span>}
      isDisabled={busy || pastedWords < 30}
      onClick={verifyText}
    />
  );
  // Cmd/Ctrl+Enter checks the text, as the badge on the button says.
  const wordCount = (
    <Text type="supporting" color="secondary" hasTabularNumbers aria-live="polite">
      {pastedWords < 30 ? `${pastedWords} of 30 words needed` : `${pastedWords.toLocaleString("en-US")} words`}
    </Text>
  );
  const pasteArea = (
    <div onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && verifyText()}>
      <TextArea
        label="Article text"
        isLabelHidden
        value={pasted}
        onChange={setPasted}
        rows={6}
        placeholder="Paste the article text here"
        hasAutoFocus
        containerClassName="paste-box"
        // Bare text area: no frame or fill of its own, the surrounding box is the frame. Text lines up with the box's.
        controlStyle={{ border: "none", background: "transparent", boxShadow: "none", outline: "none", paddingInline: 0, "--_textarea-inline-padding": "0px" } as CSSProperties}
      />
    </div>
  );

  return (
    <>

      <Center axis="horizontal" padding={6}>
        <VStack gap={10} width="100%" maxWidth={1040}>
          <VStack gap={4}>
            {!busy && !result && (
            <VStack gap={2} className="rise" style={{ "--i": 0 } as CSSProperties}>
              <Text as="h1" type="display-2" textWrap="balance">
                Does this article read like fake news?
              </Text>
              <Text color="secondary" textWrap="pretty">
                Paste a news link. Veritas scores its writing style against 72,000 labelled news articles.
              </Text>
            </VStack>
            )}

            {/* The result takes the input card's place; "Check another article" brings the input back.
                State changes run in startTransition, so ViewTransition crossfades the swap and grows the card instead of jumping. */}
            <div className="rise" style={{ "--i": 1 } as CSSProperties}>
            <ViewTransition default="hero-card">
            {busy || result ? (
              <Card variant={busy ? "default" : fake ? "red" : "green"} elevation="med" padding={6} aria-live="polite" className="result-card">
                <VStack gap={6}>
                  {/* Verdict left, score right; the score drops below when the card is too narrow. */}
                  <HStack gap={4} vAlign="center" wrap="wrap">
                    <StackItem size="fill" style={{ minWidth: 260 }}>
                      <VStack gap={2}>
                        {/* Icon takes the verdict colour so the answer reads before the words do. */}
                        <HStack gap={3} vAlign="center">
                          <span style={{ display: "flex", color: busy ? undefined : `var(--color-text-${fake ? "red" : "green"})` }}>
                            {busy ? <Scan size={32} /> : fake ? <ShieldAlert size={32} strokeWidth={2.25} /> : <ShieldCheck size={32} strokeWidth={2.25} />}
                          </span>
                          <ViewTransition key={status} enter="status-in" exit="status-out">
                            <span style={{ color: busy ? undefined : `var(--color-text-${fake ? "red" : "green"})` }}>
                              <Text as="h2" type="display-3" weight="semibold" display="block" style={{ lineHeight: 1.15 }} color={busy ? undefined : "inherit"}>{status}</Text>
                            </span>
                          </ViewTransition>
                        </HStack>
                        <Text color="secondary" textWrap="pretty" maxLines={2}>
                          {busy
                            ? "Usually takes a few seconds"
                            : satire
                              ? "This site publishes made-up stories as satire. The score below is its writing style only."
                              : fake
                              ? "The writing style matches the fake news it was trained on. Not a fact check."
                              : "The writing style matches real reporting. Not a fact check."}
                        </Text>
                      </VStack>
                    </StackItem>
                    <VStack gap={0} hAlign="end" className="result-score">
                      <span style={{ color: busy ? "var(--color-text-secondary)" : `var(--color-text-${fake ? "red" : "green"})` }}>
                        <Text type="display-1" weight="semibold" display="block" hasTabularNumbers color="inherit">
                          <TextMorph plugins={countupPlugins}>{`${score}%`}</TextMorph>
                        </Text>
                      </span>
                      <HStack gap={1} vAlign="center">
                        <Text hasCapsize type="supporting" color="secondary">Fake score</Text>
                        <InfoTip text="How closely the writing resembles the fake articles in the training set. Above 50% reads fake, below reads real. It measures style, not truth." />
                      </HStack>
                    </VStack>
                  </HStack>

                  <VStack gap={2}>
                    <ProgressBar
                      label="Fake score"
                      isLabelHidden
                      isIndeterminate={busy}
                      value={score}
                      marks={[{ value: 50, label: "50%" }]}
                      variant={busy ? "neutral" : fake ? "error" : "success"}
                    />
                    <HStack hAlign="between">
                      <Text type="supporting" color="secondary">Reads real</Text>
                      <Text type="supporting" color="secondary">Reads fake</Text>
                    </HStack>
                  </VStack>

                  {result && strength && !busy && (
                    <>
                      {/* The article as a link: site and headline only, no image or text from the page (publishers' rights). Only for downloaded pages, which have a title. */}
                      {result.title && (
                        <a href={result.url} target="_blank" rel="noreferrer" className="article-preview">
                          <VStack gap={2} style={{ minWidth: 0, flex: 1 }}>
                            {/* The external-link glyph replaces the old "Open on" button: it says where a click goes. */}
                            <HStack gap={2} vAlign="center" hAlign="between">
                              <Text hasCapsize type="supporting" color="secondary">{new URL(result.url).hostname.replace(/^www\./, "")}</Text>
                              <SquareArrowOutUpRight size={14} color="var(--color-text-secondary)" aria-label="Opens in a new tab" />
                            </HStack>
                            <span className="article-preview-title">
                              <Text weight="semibold" textWrap="pretty" maxLines={2}>{headline(result.title)}</Text>
                            </span>
                          </VStack>
                        </a>
                      )}
                      <Divider />
                      <Grid columns={{ minWidth: 150, max: 4 }} gap={4}>
                        {[
                          { label: "Signal", value: strength.label, icon: <strength.Icon size={14} />, info: "How far the score sits from 50%. Strong means the style clearly leans one way, weak means it is a close call." },
                          { label: "Words read", value: result.words.toLocaleString("en-US"), icon: <FileText size={14} />, info: "Words found in the article's paragraphs. The model scores the first 300." },
                          { label: "Source", value: result.url ? new URL(result.url).hostname.replace(/^www\./, "") : "Pasted text", icon: <Link2 size={14} />, info: "The site the article was downloaded from. Its reputation is not part of the score." },
                          { label: "Primary sources", value: result.sources === undefined ? "Not checked" : `${result.sources} linked`, icon: <Landmark size={14} />, info: "Links in the article to government, parliament or court sites and to documents (PDF). A sourced report can read like fake news when its tone is angry. Sources are counted, not checked, and don't change the score." },
                        ].map(({ label, value, icon, info }) => (
                          <VStack key={label} gap={1}>
                            <HStack gap={1} vAlign="center">
                              {icon}
                              <Text hasCapsize type="supporting" color="secondary">{label}</Text>
                              <InfoTip text={info} />
                            </HStack>
                            <Text weight="medium" maxLines={1}>{value}</Text>
                          </VStack>
                        ))}
                      </Grid>
                      <Divider />
                      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap" className="result-actions">
                        <HStack gap={2} vAlign="center">
                          <Button label="Check another article" variant="secondary" icon={<RotateCcw size={16} />} onClick={reset} />
                          <span className="kbd-hint"><Kbd keys="r" /></span>
                        </HStack>
                        {/* Authors and outlets can contest a score in public: a prefilled GitHub issue. */}
                        <Button
                          label="Contest this result"
                          variant="ghost"
                          icon={<Flag size={16} />}
                          href={`https://github.com/deste04/fake-news-checker/issues/new?${new URLSearchParams({
                            title: `Contested result: ${result.url || "pasted text"}`,
                            body: `Link: ${result.url || "(pasted text)"}\nScore: ${score}% fake\n\nWhy the result is wrong:\n`,
                          })}`}
                          target="_blank"
                          rel="noreferrer"
                        />
                      </HStack>
                    </>
                  )}
                </VStack>
              </Card>
            ) : (
              <VStack gap={4}>
                  <VStack gap={3}>
                    {/* Field gives the joined bar the attached warning box (InputGroup only does detached). */}
                    <Field
                      label="Article link"
                      isLabelHidden
                      isGroupLabel
                      inputID="article-link"
                      statusVariant="attached"
                      status={url.trim() && !urlOk ? { type: "warning", message: "Enter a full link, starting with https://" } : undefined}
                    >
                    <div className="input-hint">
                    <span className="input-hint-ring" aria-hidden><span /></span>
                    {/* Placeholder only takes text: an invisible copy of it, placed and styled like the input's own text, pushes the key badge right after the words. */}
                    {!url && (
                      <span className="kbd-hint placeholder-kbd" aria-hidden ref={alignToInput}>
                        <span style={{ visibility: "hidden" }}>Paste an article link</span> <Kbd keys="f" />
                      </span>
                    )}
                    <InputGroup label="Article link" isLabelHidden size="lg" style={{ height: 56, fontSize: 17, "--radius-element": "var(--radius-container)" } as CSSProperties}>
                      <TextInput
                        type="url"
                        label="Article link"
                        isLabelHidden
                        startIcon={<Link2 size={20} />}
                        placeholder="Paste an article link"
                        value={url}
                        onChange={setUrl}
                        onEnter={() => verify()}
                        hasClear
                        id="article-link-input"
                        controlStyle={{ paddingInline: "clamp(12px, 2vw, 20px)" }}
                      />
                      <Button label="Check" variant="primary" icon={<ScanSearch size={18} />} onClick={() => verify()} style={{ paddingInline: "clamp(14px, 2.5vw, 28px)" }} />
                    </InputGroup>
                    </div>
                    </Field>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <Text type="supporting" color="secondary">Try</Text>
                      {EXAMPLES.map((ex) => (
                        <Button
                          key={ex.url}
                          label={ex.label}
                          variant="secondary"
                          size="sm"
                          icon={<ScanSearch size={14} />}
                          isDisabled={busy}
                          onClick={() => {
                            setUrl(ex.url);
                            verify(ex.url);
                          }}
                        />
                      ))}
                      <StackItem size="fill" />
                      <span className="kbd-hint">
                        <Text type="supporting" color="secondary">
                          or press <Kbd keys="enter" />
                        </Text>
                      </span>
                    </HStack>
                    {/* For paywalls, blocked sites or text with no link. After an error the banner holds the box instead. */}
                    {!error && (
                      <Collapsible
                        isOpen={pasteOpen}
                        onOpenChange={(open) => {
                          // In a transition, like the result card: the box fades in and the sections below slide.
                          startTransition(() => setPasteOpen(open));
                          // The content may already be mounted, so autofocus alone would miss the reopen.
                          if (open) requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(".paste-card textarea")?.focus());
                        }}
                        // Arrow ahead of the label, turning down when open: reads as a disclosure at a glance.
                        chevronPosition="start"
                        trigger={
                          <HStack gap={2} vAlign="center" wrap="wrap" className="paste-trigger">
                            <Text weight="medium">Paste the text instead</Text>
                            <Text type="supporting" color="secondary">for paywalls and sites that block downloads</Text>
                          </HStack>
                        }
                      >
                        {pasteOpen && (
                          <div className="paste-card">
                            <VStack gap={3}>
                              {pasteArea}
                              <HStack hAlign="between" vAlign="center" gap={3}>{wordCount}{checkTextButton}</HStack>
                            </VStack>
                          </div>
                        )}
                      </Collapsible>
                    )}
                  </VStack>

              {/* The paste box sits inside the error, open and focused, so the copied text goes in without a click. */}
              {error && (
                <div className="paste-banner">
                <Banner
                  status="error"
                  title={error}
                  description="Some sites block downloads. Copy the article's text from your browser and paste it below."
                  collapsible={false}
                >
                  <VStack gap={3}>
                    {pasteArea}
                    <HStack hAlign="between" vAlign="center" gap={3}>{wordCount}{checkTextButton}</HStack>
                  </VStack>
                </Banner>
                </div>
              )}
              </VStack>
            )}
            </ViewTransition>
            </div>
          </VStack>

          {/* Own transition group, so the sections below slide when the card resizes instead of ghosting in the page crossfade. */}
          <ViewTransition>
          <VStack gap={10} className="rise" style={{ "--i": 2 } as CSSProperties}>
          <Section id="how-it-works" variant="transparent" padding={0}>
            <VStack gap={4}>
              <Heading level={2}>How it works</Heading>
              <List listStyle="decimal" hasDividers>
                {STEPS.map(([label, description]) => (
                  <ListItem key={label} label={label} description={<Text type="supporting" color="secondary">{description}</Text>} />
                ))}
              </List>
              <Card variant="muted">
                <MetadataList title={<Heading level={3}>The model</Heading>}>
                  <MetadataListItem label="Training data">
                    <Link href="https://huggingface.co/datasets/davanstrien/WELFake" isExternalLink>
                      WELFake
                    </Link>
                    , 72,134 English articles from four public datasets.{" "}
                    7,086 Italian articles from 28 outlets, 18 trustworthy and 10 untrustworthy, from the list of{" "}
                    <Link href="https://github.com/unior-nlp-research-group/TRADISAN" isExternalLink>
                      TRADISAN
                    </Link>
                  </MetadataListItem>
                  <MetadataListItem label="Test accuracy">English 94.2% on articles held out from training, from outlets it saw. Italian 65.6% on outlets it never saw</MetadataListItem>
                  <MetadataListItem label="Where it runs">The score is computed on this server. Nothing is sent to third parties</MetadataListItem>
                  <MetadataListItem label="Your data">Links are checked on the fly and not saved</MetadataListItem>
                </MetadataList>
              </Card>
            </VStack>
          </Section>

          <Section id="limits" variant="transparent" padding={0}>
            <VStack gap={4}>
              <Heading level={2}>What it can&rsquo;t do</Heading>
              <Grid columns={{ minWidth: 280, max: 2 }} gap={4}>
                {LIMITS.map(([title, body]) => (
                  <Card key={title} variant="muted">
                    <VStack gap={2}>
                      <Heading level={3}>{title}</Heading>
                      <Text color="secondary">{body}</Text>
                    </VStack>
                  </Card>
                ))}
              </Grid>
            </VStack>
          </Section>

          <footer>
            <VStack gap={4}>
              <Divider />
              <HStack gap={4} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1} style={{ maxWidth: 420 }}>
                  <Text weight="semibold">Veritas</Text>
                  <Text type="supporting" color="secondary" textWrap="pretty">
                    A statistical estimate of writing style. It can be wrong and is not a fact check.
                  </Text>
                </VStack>
                <HStack gap={4} vAlign="center" wrap="wrap">
                  <Link href="/#how-it-works">How it works</Link>
                  <Link href="/#limits">Limits</Link>
                  <Link href="/privacy">Privacy</Link>
                  <Link href="https://github.com/deste04/fake-news-checker" isExternalLink>Source code</Link>
                </HStack>
              </HStack>
              <HStack gap={2} hAlign="between" wrap="wrap">
                <Text type="supporting" color="secondary">
                  Datasets: Verma et al., WELFake, IEEE Transactions on Computational Social Systems, 2021. Untrustworthy outlets from Giordano and di Buono, TRADISAN, LDK 2023
                </Text>
                <Text type="supporting" color="secondary">
                  Created by <Link href="https://github.com/deste04" isExternalLink>deste04</Link>
                </Text>
              </HStack>
            </VStack>
          </footer>
          </VStack>
          </ViewTransition>
        </VStack>
      </Center>
    </>
  );
}
