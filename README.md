# Veritas

Paste a news link and Veritas tells you whether it reads like real reporting or fake news. A small TensorFlow model, trained on the WELFake dataset, scores the writing style.

It judges style, not facts: a well written false story can pass as real.

## Run it

```sh
npm install
npm run dev
```

Open http://localhost:3000.

## How it works

1. `lib/fetchArticle.ts` downloads the link and keeps the paragraph text (private IPs are blocked).
2. `lib/model.ts` lowercases the text, keeps the first 300 words and runs the TensorFlow.js model in `public/model/`.
3. `POST /api/verify` returns the verdict, and `app/page.tsx` shows it. Every check has its own address, `/?url=<link>`, which runs the check when opened.

## API

```sh
curl -X POST localhost:3000/api/verify \
  -H 'content-type: application/json' \
  -d '{"text":"..."}'   # or {"url":"https://..."}
```

```json
{ "verdict": "fake", "fakeProbability": 0.97, "confidence": 0.97, "words": 412, "excerpt": "..." }
```

Errors: `400` no input, `422` link unreadable or text under 30 words.

## Model

- **Data:** [WELFake](https://huggingface.co/datasets/davanstrien/WELFake), about 72k English articles. Label 0 is real, 1 is fake (the dataset card has it backwards).
- **Network:** Embedding, average pooling, Dense, sigmoid. Vocabulary of 20,000 words.
- **Accuracy:** 92.6% on held-out articles.
- **Limits:** English only, mostly US politics from 2015 to 2018.

To retrain (Python 3.9 to 3.11):

```sh
cd ml
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python train.py && ./convert.sh
```

The tokenizer regex is in both `ml/train.py` and `lib/model.ts`: keep them in sync.

## Stack

Next.js, [Astryx](https://astryx.atmeta.com/), [lucide-react](https://lucide.dev/), [loading-dev](https://loading.dev/), [torph](https://torph.lochie.me/). Hosted on Vercel.
