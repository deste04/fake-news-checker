import { readFile } from "node:fs/promises";
import path from "node:path";
import * as tf from "@tensorflow/tfjs";

const DIR = path.join(process.cwd(), "public", "model");
const TOKEN_RE = /[a-z0-9']+/g; // must stay identical to ml/train.py

type Loaded = { model: tf.LayersModel; index: Map<string, number>; maxLen: number };
// Kept on globalThis: a dev hot reload re-runs this module, and tfjs refuses to register the same layers twice.
const cache = globalThis as { veritasModel?: Promise<Loaded> };

async function load(): Promise<Loaded> {
  const json = JSON.parse(await readFile(path.join(DIR, "model.json"), "utf8"));
  const specs = json.weightsManifest.flatMap((g: { weights: tf.io.WeightsManifestEntry[] }) => g.weights);
  const buffers = await Promise.all(
    json.weightsManifest.flatMap((g: { paths: string[] }) => g.paths).map((p: string) => readFile(path.join(DIR, p))),
  );
  const weightData = new Uint8Array(Buffer.concat(buffers)).buffer;
  const model = await tf.loadLayersModel(tf.io.fromMemory({ modelTopology: json.modelTopology, weightSpecs: specs, weightData }));

  const vocab = JSON.parse(await readFile(path.join(DIR, "vocab.json"), "utf8"));
  const index = new Map<string, number>(vocab.words.map((w: string, i: number) => [w, i + 2]));
  return { model, index, maxLen: vocab.maxLen };
}

/** Probability (0..1) that the text is fake news. */
export async function predictFake(text: string): Promise<number> {
  const { model, index, maxLen } = await (cache.veritasModel ??= load());
  const ids = (text.toLowerCase().match(TOKEN_RE) ?? []).slice(0, maxLen).map((t) => index.get(t) ?? 1);
  while (ids.length < maxLen) ids.push(0);
  const input = tf.tensor2d([ids], [1, maxLen], "int32");
  const out = model.predict(input) as tf.Tensor;
  const [p] = await out.data();
  tf.dispose([input, out]);
  return p;
}
