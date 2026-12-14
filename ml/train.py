"""Trains a fake/real classifier and saves model.h5 + vocab.json.

Usage (from inside ml/):
  python train.py && ./convert.sh                      English, WELFake  -> out/,    public/model
  python train.py it news.csv && ./convert.sh it       Italian, your CSV -> out-it/, public/model-it
  python train.py it news.csv --all                    same, trained on every outlet (no test): for the shipped model

The Italian CSV needs `text` and `label` columns (0 = real, 1 = fake) and may have a `source` column
(site or outlet name): with it, whole sources are held out for the test, so the accuracy shows whether
the model learned writing style rather than which sites it saw.
"""
from __future__ import annotations

import json
import sys
import re
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd
import tensorflow as tf
from huggingface_hub import hf_hub_download

REPO = "davanstrien/WELFake"
FILE = "data/train-00000-of-00001-290868f0a36350c5.parquet"
VOCAB_SIZE = 20000  # 0 = padding, 1 = unknown word
MAX_LEN = 300
OUT = Path(__file__).parent / "out"
# Per language: tokenizer (saved in vocab.json, lib/model.ts reads it from there) and source tells to strip.
# Italian splits on the apostrophe ("dell'italia" -> "dell", "italia") and keeps accented letters.
# Both keep ! ? and quote marks as tokens of their own: lowercasing and dropping punctuation threw that style away.
LANGS = {
    "en": {
        "token": r"[a-z0-9']+|[!?\"“”«»]",
        # Style shortcuts inherited from ISOT: "WASHINGTON (Reuters) - " on real news, "Featured image via ..." on fake news.
        "leak": r"^.{0,120}?\(Reuters\)\s*-?\s*|\s*Featured image.*$",
    },
    "it": {
        "token": r"[a-z0-9àèéìíòóùú]+|[!?\"“”«»]",
        # Agency datelines that only real news carry: "ROMA, 3 MAG (ANSA) - ", "(AGI) -", "(Adnkronos) - ", "(LaPresse)".
        "leak": r"^.{0,120}?\((?:ANSA|AGI|Adnkronos|LaPresse|Askanews|Italpress|Dire)\)\s*[-–—]?\s*",
    },
}


# A word in capitals (4+ letters, so not FBI or USA) gets a CAPS_MARK token before it, as lowercasing loses the shouting.
# Written so Python and JavaScript read it the same way; saved in vocab.json for lib/model.ts.
CAPS = r"(?<![A-Za-zÀ-ÿ])(?=[A-ZÀ-Þ]{4,}(?![A-Za-zÀ-ÿ]))"
CAPS_MARK = "xxcaps "


def tokenize(text: str, lang: str = "en") -> list[str]:
    return re.findall(LANGS[lang]["token"], re.sub(CAPS, CAPS_MARK, text).lower())


def encode(tokens, index):
    ids = [index.get(t, 1) for t in tokens[:MAX_LEN]]
    return ids + [0] * (MAX_LEN - len(ids))


def clean(text: str, lang: str = "en") -> str:
    return re.sub(LANGS[lang]["leak"], "", text, flags=re.S)


def load(lang: str, csv: str | None, everything: bool = False) -> pd.DataFrame:
    if lang == "en":
        # label: 0 = real, 1 = fake. The HF dataset card says the opposite, but the data says this
        # (61% of the 0s contain "(Reuters)", none of the 1s).
        df = pd.read_parquet(hf_hub_download(REPO, FILE, repo_type="dataset"))
    else:
        df = pd.read_csv(csv)
    df = df.dropna(subset=["text", "label"])
    df["text"] = df.text.map(lambda t: clean(t, lang))
    df = df[df.text.str.strip().str.len() > 50].drop_duplicates("text")
    df = df.sample(frac=1, random_state=42).reset_index(drop=True)
    if "source" in df:
        # Same number of rows per label: the larger side is thinned evenly across its outlets (the rows are shuffled,
        # so each outlet's first n are a random n, and sorting by that rank takes one per outlet in turn).
        n = df.label.value_counts().min()
        rank = df.groupby("source").cumcount()
        df = pd.concat([part.loc[rank[part.index].sort_values(kind="stable").index[:n]] for _, part in df.groupby("label")])
        df = df.sample(frac=1, random_state=42).reset_index(drop=True)
        print(f"balanced: {n} rows per label")
        # Test rows come last: whole sources that training never sees, about 20% of each label's rows, so the test
        # holds trustworthy and untrustworthy outlets alike (picking from all sources at once once gave only fake ones).
        held = set()
        # --all: the shipped model learns from every outlet; its accuracy comes from an earlier run without --all.
        for _, part in [] if everything else df.groupby("label"):
            sources = part.source.drop_duplicates().sample(frac=1, random_state=42)
            counts = part.source.value_counts()[sources].to_numpy()
            held |= set(sources[counts.cumsum() - counts < len(part) * 0.2])
        df = pd.concat([df[~df.source.isin(held)], df[df.source.isin(held)]], ignore_index=True)
        df.attrs["train_rows"] = int((~df.source.isin(held)).sum())
        print(f"held-out sources: {sorted(held)}")
    return df


def main(lang: str = "en", csv: str | None = None, everything: bool = False):
    df = load(lang, csv, everything)
    tokens = [tokenize(t, lang) for t in df.text]
    split = df.attrs.get("train_rows", int(len(df) * 0.8))

    counts = Counter(w for doc in tokens[:split] for w in doc)
    vocab = [w for w, _ in counts.most_common(VOCAB_SIZE - 2)]
    index = {w: i + 2 for i, w in enumerate(vocab)}

    x = np.array([encode(t, index) for t in tokens], dtype="int32")
    y = df.label.to_numpy(dtype="float32")

    model = tf.keras.Sequential([
        tf.keras.Input(shape=(MAX_LEN,), dtype="int32"),
        tf.keras.layers.Embedding(VOCAB_SIZE, 64),
        tf.keras.layers.GlobalAveragePooling1D(),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(32, activation="relu"),
        tf.keras.layers.Dense(1, activation="sigmoid"),
    ])
    model.compile("adam", "binary_crossentropy", metrics=["accuracy"])
    model.fit(
        x[:split], y[:split], validation_split=0.1, epochs=5, batch_size=128,
        callbacks=[tf.keras.callbacks.EarlyStopping(patience=1, restore_best_weights=True)],
    )
    if split < len(df):
        _, acc = model.evaluate(x[split:], y[split:])
        pred = model.predict(x[split:], verbose=0)[:, 0] >= 0.5
        real, fake = (pred[y[split:] == 0] == 0).mean(), (pred[y[split:] == 1] == 1).mean()
        print(f"test accuracy: {acc:.4f}, real {real:.3f}, fake {fake:.3f}, balanced {(real + fake) / 2:.4f}")

    out = OUT if lang == "en" else OUT.with_name(f"out-{lang}")
    out.mkdir(exist_ok=True)
    model.save(out / "model.h5")
    (out / "vocab.json").write_text(json.dumps({"maxLen": MAX_LEN, "tokenRe": LANGS[lang]["token"], "capsRe": CAPS, "capsMark": CAPS_MARK, "words": vocab}, ensure_ascii=False))


if __name__ == "__main__":
    assert tokenize("Hello, World! It's 2017") == ["hello", "world", "!", "it's", "2017"]
    assert tokenize("Dell'Italia, più città?", "it") == ["dell", "italia", "più", "città", "?"]
    assert tokenize("BREAKING: the FBI says “SHOCK”") == ["xxcaps", "breaking", "the", "fbi", "says", "“", "xxcaps", "shock", "”"]
    assert tokenize("PERCHÉ NESSUNO ne parla", "it") == ["xxcaps", "perché", "xxcaps", "nessuno", "ne", "parla"]
    assert encode(["a", "zzz"], {"a": 2}) [:3] == [2, 1, 0]
    assert clean("WASHINGTON (Reuters) - The Senate voted.") == "The Senate voted."
    assert clean("He lied. Featured image via Getty") == "He lied."
    assert clean("Reuters reported (Reuters) data") == "data"  # ponytail: prefix within 120 chars, rare false positives
    assert clean("ROMA, 3 MAG (ANSA) - Il governo ha votato.", "it") == "Il governo ha votato."
    args = [a for a in sys.argv[1:] if a != "--all"]
    if args and (args[0] != "it" or len(args) != 2):
        sys.exit("usage: python train.py  |  python train.py it news.csv [--all]")
    main(*args, everything="--all" in sys.argv)
