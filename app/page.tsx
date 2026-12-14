"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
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
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { FileText, Link2, RotateCcw, ScanSearch, ShieldAlert, ShieldCheck, SignalHigh, SquareArrowOutUpRight, SignalLow, SignalMedium, TextQuote } from "lucide-react";
import { Scan } from "loading-dev";
import { TextMorph } from "torph/react";
import { countup } from "torph/plugins/countup";
import { odometer } from "torph/plugins/odometer";

type Result = { verdict: "fake" | "real"; fakeProbability: number; confidence: number; words: number; url?: string };

const MIN_WORDS = 30; // same as app/api/verify
// Checked on 2026-12-14: NPR scores 3% fake, The Onion 100%. Swap them if the pages go away.
const EXAMPLES = [
  { label: "NPR news story", url: "https://text.npr.org/nx-s1-6077505" },
  { label: "The Onion satire", url: "https://theonion.com/aldi-ceo-chased-off-from-whole-foods-dumpsters/" },
];
const countupPlugins = [countup()];
const odometerPlugins = [odometer()];

const STEPS = [
  ["Read the article", "From a link, Veritas downloads the page and keeps the text of its paragraphs. Pasted text is used as is."],
  ["Split it into words", "Lowercase words and numbers, first 300 only. Words outside the 20,000 it knows count as unknown."],
  ["Score the style", "A small neural network turns those words into one number: how much the text resembles the fake articles it was trained on."],
  ["Give a verdict", "Above 50% the text reads like fake news, below it reads like real reporting. Confidence is how far the score sits from 50%."],
];
const LIMITS = [
  ["Style, not facts", "It never checks whether a claim is true. A sober, well written false story can pass as real, and a clumsy true one can look fake."],
  ["English, 2015 to 2018", "The training articles are English, mostly US politics from those years. Other languages and topics get unreliable scores."],
  ["Links can include page clutter", "On some sites menus and captions end up in the text and skew the score. If a verdict looks off, paste the article text instead."],
  ["Some sites block it", "Pages behind a paywall or a bot filter cannot be downloaded. Paste the text in that case."],
];

// Signal bars show how far the score sits from the 50% line.
function signal(confidence: number) {
  if (confidence >= 0.85) return { label: "Strong", Icon: SignalHigh };
  if (confidence >= 0.65) return { label: "Moderate", Icon: SignalMedium };
  return { label: "Weak, close call", Icon: SignalLow };
}

export default function Home() {
  const [mode, setMode] = useState("url");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const urlOk = /^https?:\/\/\S+\.\S+/.test(url.trim());
  const ready = mode === "url" ? urlOk : words >= MIN_WORDS;

  // example: a link from EXAMPLES, checked right away without waiting for state to update.
  async function verify(example?: string) {
    if ((!example && !ready) || busy) return;
    const link = example ?? (mode === "url" ? url.trim() : undefined);
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(link ? { url: link } : { text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult({ ...data, url: link });
    } catch (e) {
      setResult(undefined);
      setError(e instanceof Error ? e.message : "Unexpected error");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setResult(undefined);
    setError(undefined);
    setUrl("");
    setText("");
  }

  function switchMode(next: string) {
    setMode(next);
    setError(undefined);
  }

  const fake = result?.verdict === "fake";
  const score = busy || !result ? 0 : Math.round(result.fakeProbability * 100);
  const status = busy
    ? mode === "url" ? "Downloading the page" : "Scoring the style"
    : fake ? "Likely fake" : "Likely real";
  const strength = result && signal(result.confidence);

  return (
    <>

      <Center axis="horizontal" padding={6}>
        <VStack gap={10} width="100%" maxWidth={720}>
          <VStack gap={4}>
            <VStack gap={2}>
              <Text as="h1" type="display-2" textWrap="balance">
                Does this article read like fake news?
              </Text>
            </VStack>

            {/* The result takes the input card's place; "Check another article" brings the input back. */}
            {busy || result ? (
              <Card variant={busy ? "default" : fake ? "red" : "green"} elevation="med" padding={6} aria-live="polite">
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
                          <Text as="h2" type="display-3" weight="semibold">
                            <TextMorph>{status}</TextMorph>
                          </Text>
                        </HStack>
                        <Text color="secondary" textWrap="pretty">
                          {busy
                            ? "Usually takes a few seconds"
                            : fake
                              ? "The writing style matches the fake news it was trained on. Not a fact check."
                              : "The writing style matches real reporting. Not a fact check."}
                        </Text>
                      </VStack>
                    </StackItem>
                    <VStack gap={0}>
                      <Text type="display-1" hasTabularNumbers color={busy ? "secondary" : "primary"}>
                        <TextMorph plugins={countupPlugins}>{`${score}%`}</TextMorph>
                      </Text>
                      <Text type="supporting" color="secondary">fake score</Text>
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
                      <Divider />
                      <Grid columns={{ minWidth: 150, max: 3 }} gap={4}>
                        {[
                          { label: "Signal", value: strength.label, icon: <strength.Icon size={14} /> },
                          { label: "Words read", value: result.words.toLocaleString("en-US"), icon: <FileText size={14} /> },
                          {
                            label: "Source",
                            value: result.url ? new URL(result.url).hostname.replace(/^www\./, "") : "Pasted text",
                            icon: result.url ? <Link2 size={14} /> : <TextQuote size={14} />,
                          },
                        ].map(({ label, value, icon }) => (
                          <VStack key={label} gap={1}>
                            <HStack gap={1} vAlign="center">
                              {icon}
                              <Text type="supporting" color="secondary">{label}</Text>
                            </HStack>
                            <Text weight="medium" maxLines={1}>{value}</Text>
                          </VStack>
                        ))}
                      </Grid>
                      <Divider />
                      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
                        <Button label="Check another article" variant="secondary" icon={<RotateCcw size={16} />} onClick={reset} />
                        {result.url && (
                          <Button
                            label={`Open on ${new URL(result.url).hostname.replace(/^www\./, "")}`}
                            variant="ghost"
                            href={result.url}
                            target="_blank"
                            icon={<SquareArrowOutUpRight size={16} />}
                          />
                        )}
                      </HStack>
                    </>
                  )}
                </VStack>
              </Card>
            ) : (
              <>
              <VStack gap={3}>
                <TabList value={mode} onChange={switchMode} size="sm" layout="fill">
                  <Tab value="url" label="Link" icon={<Link2 size={14} />} />
                  <Tab value="text" label="Text" icon={<FileText size={14} />} />
                </TabList>

                {mode === "url" ? (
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
                    <InputGroup label="Article link" isLabelHidden size="lg" style={{ height: 56, fontSize: 17 }}>
                      <TextInput
                        type="url"
                        label="Article link"
                        isLabelHidden
                        startIcon={<Link2 size={20} />}
                        placeholder="Paste a news article link"
                        value={url}
                        onChange={setUrl}
                        onEnter={() => verify()}
                        hasClear
                        controlStyle={{ paddingInline: "clamp(12px, 2vw, 20px)" }}
                      />
                      <Button label="Check article" variant="primary" icon={<ScanSearch size={18} />} isLoading={busy} isDisabled={!url.trim()} onClick={() => verify()} style={{ paddingInline: "clamp(14px, 2.5vw, 28px)" }} />
                    </InputGroup>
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
                      <Text type="supporting" color="secondary">
                        or press <Kbd keys="enter" />
                      </Text>
                    </HStack>
                  </VStack>
                ) : (
                  <VStack gap={3}>
                    <TextArea
                      size="lg"
                      label="Article text"
                      isLabelHidden
                      placeholder="Paste the article here. Only the first 300 words are scored."
                      value={text}
                      onChange={setText}
                      rows={8}
                      onKeyDown={(e: React.KeyboardEvent) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) verify();
                      }}
                    />
                    <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
                      <HStack gap={1} vAlign="center">
                        <Text type="supporting" color={words >= MIN_WORDS ? "primary" : "secondary"} hasTabularNumbers>
                          <TextMorph plugins={odometerPlugins}>{String(words)}</TextMorph>
                        </Text>
                        <Text type="supporting" color="secondary">
                          {words >= MIN_WORDS ? "words, ready" : `of ${MIN_WORDS} words needed`}
                        </Text>
                      </HStack>
                      <HStack gap={3} vAlign="center">
                        <Kbd keys="mod+enter" />
                        <Button label="Check article" variant="primary" size="lg" icon={<ScanSearch size={18} />} isLoading={busy} isDisabled={!ready} onClick={() => verify()} />
                      </HStack>
                    </HStack>
                  </VStack>
                )}
              </VStack>

              {error && (
                <Banner
                  status="error"
                  title={error}
                  description={mode === "url" ? "Some sites block downloads. Pasting the article text works on any site." : undefined}
                  endContent={
                    mode === "url" ? (
                      <Button label="Paste text instead" variant="secondary" size="sm" icon={<FileText size={16} />} onClick={() => switchMode("text")} />
                    ) : undefined
                  }
                />
              )}
              </>
            )}
            <Text color="secondary" textWrap="pretty">
              Paste a link or the article text. Veritas scores its writing style against 72,000 labelled news articles.
            </Text>
          </VStack>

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
                    , 72,134 English articles from four public datasets
                  </MetadataListItem>
                  <MetadataListItem label="Test accuracy">92.6% on articles held out from training</MetadataListItem>
                  <MetadataListItem label="Where it runs">On this server, nothing goes to third party services</MetadataListItem>
                  <MetadataListItem label="Your data">Links and text are checked on the fly and not saved</MetadataListItem>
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

          <VStack gap={4}>
            <Divider />
            <Text type="supporting" color="secondary">
              Veritas gives a statistical estimate and can be wrong. Dataset: Verma et al., WELFake, IEEE Transactions on Computational Social Systems, 2021.{" "}
              <Link href="/privacy">Privacy policy</Link>
            </Text>
          </VStack>
        </VStack>
      </Center>
    </>
  );
}
