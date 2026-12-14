"""Builds data/it.csv (text, label, source) for the Italian model from the TRADISAN dataset.

TRADISAN: 32,101 Italian health news from 38 outlets, CC BY-NC-SA 4.0,
https://github.com/unior-nlp-research-group/TRADISAN (Giordano & di Buono, LDK 2023).
Labels are per outlet: the paper's Table 1 splits the outlets into trustworthy and untrustworthy,
from NewsGuard, Media Bias/Fact Check, Bufale.net and Butac ratings.

Usage (from inside ml/):
  curl -LO https://github.com/unior-nlp-research-group/TRADISAN/raw/HEAD/TRADISAN_dataset.zip
  curl -LO https://github.com/unior-nlp-research-group/TRADISAN/raw/HEAD/TRADISAN_dataset.z01
  zip -s 0 TRADISAN_dataset.zip --out joined.zip && unzip joined.zip
  python build_it.py TRADISAN_dataset.tsv && python train.py it data/it.csv && ./convert.sh it
"""
import csv
import random
import sys
from collections import defaultdict
from pathlib import Path

TRUSTWORTHY = {
    "Salute.gov", "ISS (Istituto Superiore di Sanità)", "la Repubblica", "il Post", "Vaccinarsi.org",
    "il Fatto Quotidiano", "TPI (The Post Internazionale)", "AGI (Agenzia Giornalistica Italiana)",
    "ANSA (Agenzia Nazionale Stampa Associata)", "Focus", "Il Sole 24 Ore", "Corriere della Sera",
}
# Outlets that reserve text and data mining rights (EU Directive 2019/790, art. 4): their robots.txt blocks
# AI crawlers (GPTBot, CCBot, Google-Extended, ...), Corriere also sends a tdm-reservation meta tag.
# Checked on 14 December 2026; check again before retraining.
OPTED_OUT = {
    "la Repubblica", "il Post", "ANSA (Agenzia Nazionale Stampa Associata)", "Focus", "Il Sole 24 Ore",
    "Corriere della Sera", "Database Italia", "Scienza e Conoscenza",
}
# A few big outlets (VoxNews alone is 6,892 articles) would otherwise teach the model their house style.
PER_SOURCE = 2000
OUT = Path(__file__).parent / "data" / "it.csv"


def label(source: str) -> int:
    return 0 if source in TRUSTWORTHY else 1


def main(tsv: str):
    csv.field_size_limit(sys.maxsize)
    by_source = defaultdict(list)
    seen = set()
    with open(tsv, encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            text = f"{row['headline'].strip()}\n{row['text'].strip()}"
            if row["source"] in OPTED_OUT or len(row["text"].split()) < 30 or text in seen:
                continue
            seen.add(text)
            by_source[row["source"]].append(text)

    rng = random.Random(42)
    rows = []
    for source, texts in by_source.items():
        rng.shuffle(texts)
        # The rank inside its outlet lets the fake side below take one article per outlet in turn.
        rows += [(rank, t, label(source), source) for rank, t in enumerate(texts[:PER_SOURCE])]

    # Same number of real and fake rows, fake ones drawn evenly across their outlets.
    real = [r[1:] for r in rows if r[2] == 0]
    fake = [r[1:] for r in sorted((r for r in rows if r[2] == 1), key=lambda r: r[0])][: len(real)]

    OUT.parent.mkdir(exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["text", "label", "source"])
        w.writerows(real + fake)
    print(f"{OUT}: {len(real)} real, {len(fake)} fake, {len(by_source)} sources")


if __name__ == "__main__":
    assert label("la Repubblica") == 0 and label("VoxNews") == 1
    if len(sys.argv) != 2:
        sys.exit("usage: python build_it.py TRADISAN_dataset.tsv")
    main(sys.argv[1])
