"use client";

import { useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { CircleCheck, FileText, Link2, ScanSearch, TriangleAlert } from "lucide-react";
import { Orbit } from "loading-dev";
import { TextMorph } from "torph/react";

type Result = { verdict: "fake" | "real"; confidence: number; words: number };

export default function Home() {
  const [mode, setMode] = useState("url");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function verify() {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "url" ? { url } : { text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch (e) {
      setResult(undefined);
      setError(e instanceof Error ? e.message : "Errore imprevisto");
    } finally {
      setBusy(false);
    }
  }

  const fake = result?.verdict === "fake";
  const status = busy ? "Analisi in corso" : result ? (fake ? "Probabilmente falsa" : "Probabilmente vera") : "In attesa";

  return (
    <Center axis="horizontal" padding={6}>
      <VStack gap={6} width="100%" maxWidth={640}>
        <VStack gap={1}>
          <Heading level={1}>Veritas</Heading>
          <Text color="secondary">Verifica una notizia in pochi secondi</Text>
        </VStack>

        <Card>
          <VStack gap={4}>
            <TabList value={mode} onChange={setMode} layout="fill">
              <Tab value="url" label="Link" icon={<Link2 size={16} />} />
              <Tab value="text" label="Testo" icon={<FileText size={16} />} />
            </TabList>

            {mode === "url" ? (
              <TextInput
                type="url"
                label="Link della notizia"
                placeholder="https://"
                value={url}
                onChange={setUrl}
                onEnter={verify}
                hasClear
              />
            ) : (
              <TextArea
                label="Testo della notizia"
                placeholder="Incolla qui l'articolo"
                value={text}
                onChange={setText}
                rows={8}
              />
            )}

            <Text type="supporting" color="secondary">Funziona con articoli in inglese</Text>

            <Button
              label="Verifica"
              variant="primary"
              icon={<ScanSearch size={16} />}
              isLoading={busy}
              isDisabled={mode === "url" ? !url.trim() : !text.trim()}
              onClick={verify}
            />
          </VStack>
        </Card>

        {error && <Banner status="error" title={error} />}

        {(busy || result) && (
          <Card variant={busy ? "default" : fake ? "red" : "green"}>
            <VStack gap={3}>
              <HStack gap={2} vAlign="center">
                {busy ? <Orbit size={20} /> : fake ? <TriangleAlert size={20} /> : <CircleCheck size={20} />}
                <Heading level={2}>
                  <TextMorph>{status}</TextMorph>
                </Heading>
              </HStack>
              {result && !busy && (
                <>
                  <ProgressBar
                    label="Affidabilità della stima"
                    value={Math.round(result.confidence * 100)}
                    hasValueLabel
                    variant={fake ? "error" : "success"}
                  />
                  <HStack gap={2}>
                    <Badge variant={fake ? "error" : "success"} label={fake ? "Falsa" : "Vera"} />
                    <Badge label={`${result.words} parole`} />
                  </HStack>
                  <Text type="supporting" color="secondary">
                    Stima automatica, controlla sempre le fonti
                  </Text>
                </>
              )}
            </VStack>
          </Card>
        )}
      </VStack>
    </Center>
  );
}
