import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as tf from "@tensorflow/tfjs";

export type Lang = "en" | "it";

// English lives in public/model, every other language in public/model-<lang>.
const dir = (lang: Lang) => path.join(process.cwd(), "public", lang === "en" ? "model" : `model-${lang}`);
// The English vocab.json predates tokenRe; newer ones carry the regex train.py used.
const DEFAULT_TOKEN_RE = "[a-z0-9']+";

// Most frequent words of each language: whichever list matches more words wins.
const STOPWORDS: Record<Lang, Set<string>> = {
  en: new Set("the of and to in is that for it with as was on be by this are have from".split(" ")),
  it: new Set("il di che e la per un una non sono del della le gli con si da dei nel è".split(" ")),
};

export function detectLang(text: string): Lang {
  const words = text.toLowerCase().match(/[a-zàèéìíòóùú]+/g)?.slice(0, 500) ?? [];
  const it = words.filter((w) => STOPWORDS.it.has(w)).length;
  const en = words.filter((w) => STOPWORDS.en.has(w)).length;
  return it > en ? "it" : "en";
}

type Loaded = { model: tf.LayersModel; index: Map<string, number>; maxLen: number; tokenRe: RegExp; caps?: [RegExp, string] };
// Kept on globalThis: a dev hot reload re-runs this module, and tfjs refuses to register the same layers twice.
const cache = globalThis as { veritasModels?: Partial<Record<Lang, Promise<Loaded>>> };

async function load(lang: Lang): Promise<Loaded> {
  const DIR = dir(lang);
  const json = JSON.parse(await readFile(path.join(DIR, "model.json"), "utf8"));
  const specs = json.weightsManifest.flatMap((g: { weights: tf.io.WeightsManifestEntry[] }) => g.weights);
  const buffers = await Promise.all(
    json.weightsManifest.flatMap((g: { paths: string[] }) => g.paths).map((p: string) => readFile(path.join(DIR, p))),
  );
  const weightData = new Uint8Array(Buffer.concat(buffers)).buffer;
  const model = await tf.loadLayersModel(tf.io.fromMemory({ modelTopology: json.modelTopology, weightSpecs: specs, weightData }));

  const vocab = JSON.parse(await readFile(path.join(DIR, "vocab.json"), "utf8"));
  const index = new Map<string, number>(vocab.words.map((w: string, i: number) => [w, i + 2]));
  // capsRe marks words in capitals before lowercasing, as train.py did; older vocab files don't have it.
  const caps: [RegExp, string] | undefined = vocab.capsRe ? [new RegExp(vocab.capsRe, "g"), vocab.capsMark] : undefined;
  return { model, index, maxLen: vocab.maxLen, tokenRe: new RegExp(vocab.tokenRe ?? DEFAULT_TOKEN_RE, "g"), caps };
}

/** Probability (0..1) that the text is fake news, and the language model that scored it. */
export async function predictFake(text: string): Promise<{ fake: number; lang: Lang }> {
  const detected = detectLang(text);
  // Until an Italian model is trained, Italian text falls back to the English one.
  const lang = existsSync(path.join(dir(detected), "model.json")) ? detected : "en";
  const { model, index, maxLen, tokenRe, caps } = await ((cache.veritasModels ??= {})[lang] ??= load(lang));
  const marked = caps ? text.replace(caps[0], caps[1]) : text;
  const ids = (marked.toLowerCase().match(tokenRe) ?? []).slice(0, maxLen).map((t) => index.get(t) ?? 1);
  while (ids.length < maxLen) ids.push(0);
  const input = tf.tensor2d([ids], [1, maxLen], "int32");
  const out = model.predict(input) as tf.Tensor;
  const [p] = await out.data();
  tf.dispose([input, out]);
  return { fake: p, lang };
}
