# Veritas

Paste a news link and Veritas tells you whether it reads like real reporting or fake news. A small TensorFlow model, trained on the WELFake dataset, scores the writing style.

It judges style, not facts: a well written false story can pass as real. When fact checkers have already covered the story, Veritas also lists their verdicts from Google Fact Check Tools.

## Run it

```sh
npm install
echo "GOOGLE_FACT_CHECK_API_KEY=..." > .env.local   # optional, see below
npm run dev
```

Open http://localhost:3000.

## How it works

1. `lib/fetchArticle.ts` downloads the link and keeps the paragraph text (private IPs are blocked).
2. `lib/model.ts` lowercases the text, keeps the first 300 words and runs the TensorFlow.js model in `public/model/`.
3. `lib/factCheck.ts` searches the headline (or the first sentence of pasted text) in the [Google Fact Check Tools API](https://developers.google.com/fact-check/tools/api) and keeps up to 3 published verdicts.
4. `POST /api/verify` returns the verdict, and `app/page.tsx` shows it. Every check has its own address, `/?url=<link>`, which runs the check when opened.

## API

```sh
curl -X POST localhost:3000/api/verify \
  -H 'content-type: application/json' \
  -d '{"text":"..."}'   # or {"url":"https://..."}
```

```json
{ "verdict": "fake", "fakeProbability": 0.97, "confidence": 0.97, "words": 412, "excerpt": "...", "title": "...",
  "factChecks": [{ "claim": "...", "rating": "False", "publisher": "PolitiFact", "url": "https://..." }] }
```

Errors: `400` no input, `422` link unreadable or text under 30 words.

`factChecks` is `null` when no API key is set, and `[]` when nothing matches or Google is unreachable.

## Fact checks

Create a key in the Google Cloud console (enable the Fact Check Tools API, then Credentials > API key) and set it as `GOOGLE_FACT_CHECK_API_KEY` in `.env.local` and in the Vercel project settings. The API is free. Without the key the app runs without fact checks.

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
