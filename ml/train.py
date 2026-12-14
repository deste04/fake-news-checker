"""Allena un classificatore fake/real sul dataset ISOT e salva model.h5 + vocab.json.

Uso: python train.py   (da dentro ml/, poi ./convert.sh)
"""
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd
import tensorflow as tf
from huggingface_hub import hf_hub_download

REPO = "Phoenyx83/ISOT-Fake-News-Dataset-FineTuned-2022"
VOCAB_SIZE = 20000  # 0 = padding, 1 = parola sconosciuta
MAX_LEN = 300
OUT = Path(__file__).parent / "out"
TOKEN_RE = re.compile(r"[a-z0-9']+")  # deve restare identica a lib/model.ts


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def encode(tokens, index):
    ids = [index.get(t, 1) for t in tokens[:MAX_LEN]]
    return ids + [0] * (MAX_LEN - len(ids))


def load() -> pd.DataFrame:
    # label: 0 = vera (Reuters), 1 = falsa. Il prefisso "(Reuters)" è già rimosso nei CSV raw.
    frames = [
        pd.read_csv(hf_hub_download(REPO, f, repo_type="dataset"))
        for f in ("raw/True ok v2.csv", "raw/Fake ok.csv")
    ]
    df = pd.concat(frames).dropna(subset=["text", "type"])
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
    y = df.type.to_numpy(dtype="float32")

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
    main()
