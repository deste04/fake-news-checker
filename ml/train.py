"""Trains a fake/real classifier on the WELFake dataset and saves model.h5 + vocab.json.

Usage: python train.py   (from inside ml/, then ./convert.sh)
"""
import json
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
TOKEN_RE = re.compile(r"[a-z0-9']+")  # must stay identical to lib/model.ts
# Style shortcuts inherited from ISOT: "WASHINGTON (Reuters) - " on real news, "Featured image via ..." on fake news.
LEAK_RE = re.compile(r"^.{0,120}?\(Reuters\)\s*-?\s*|\s*Featured image.*$", re.S)


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def encode(tokens, index):
    ids = [index.get(t, 1) for t in tokens[:MAX_LEN]]
    return ids + [0] * (MAX_LEN - len(ids))


def clean(text: str) -> str:
    return LEAK_RE.sub("", text)


def load() -> pd.DataFrame:
    # label: 0 = real, 1 = fake. The HF dataset card says the opposite, but the data says this
    # (61% of the 0s contain "(Reuters)", none of the 1s).
    df = pd.read_parquet(hf_hub_download(REPO, FILE, repo_type="dataset")).dropna(subset=["text", "label"])
    df["text"] = df.text.map(clean)
    df = df[df.text.str.strip().str.len() > 50].drop_duplicates("text")
    return df.sample(frac=1, random_state=42).reset_index(drop=True)


def main():
    df = load()
    tokens = [tokenize(t) for t in df.text]
    split = int(len(df) * 0.8)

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
    _, acc = model.evaluate(x[split:], y[split:])
    print(f"test accuracy: {acc:.4f}")

    OUT.mkdir(exist_ok=True)
    model.save(OUT / "model.h5")
    (OUT / "vocab.json").write_text(json.dumps({"maxLen": MAX_LEN, "words": vocab}))


if __name__ == "__main__":
    assert tokenize("Hello, World! It's 2017") == ["hello", "world", "it's", "2017"]
    assert encode(["a", "zzz"], {"a": 2}) [:3] == [2, 1, 0]
    assert clean("WASHINGTON (Reuters) - The Senate voted.") == "The Senate voted."
    assert clean("He lied. Featured image via Getty") == "He lied."
    assert clean("Reuters reported (Reuters) data") == "data"  # ponytail: prefix within 120 chars, rare false positives
    main()
