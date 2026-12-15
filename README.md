# Veritas

[![Live demo](https://img.shields.io/badge/demo-live-brightgreen)](https://isitfake-news.vercel.app)
[![License: MIT with attribution](https://img.shields.io/badge/license-MIT%20with%20attribution-blue)](LICENSE)

Paste a news link and Veritas tells you whether it reads like real reporting or fake news. A small TensorFlow model, trained on the WELFake dataset, scores the writing style. Works in English and Italian.

**[Try it: isitfake-news.vercel.app](https://isitfake-news.vercel.app)**

[![Veritas](https://isitfake-news.vercel.app/opengraph-image)](https://isitfake-news.vercel.app)

Two examples:

- [A Wikinews report on Obama succeeding Bush](https://isitfake-news.vercel.app/?url=https%3A%2F%2Fen.wikinews.org%2Fwiki%2FObama_succeeds_Bush_as_44th_president_of_the_United_States): 3% fake
- [A Natural News piece on AI and government corruption](https://isitfake-news.vercel.app/?url=https%3A%2F%2Fwww.naturalnews.com%2F2026-12-14-open-source-ai-is-revealing-govt-corruption.html): 98% fake

It judges style, not facts: a well written false story can pass as real.

## Contributing

Issues and pull requests are welcome. Good places to start: a model for another language, more satire sites, better accuracy on outlets the model has never seen. Run the self-check (`npx tsx lib/fetchArticle.check.ts`) and `npm run lint` before opening a PR.

## Run it

```sh
npm install
npm run dev
```

Open http://localhost:3000.

## How it works

1. `lib/fetchArticle.ts` downloads the link and keeps the article body, found by Mozilla Readability without menus, banners or sidebars (private IPs are blocked). Sites that reserve text and data mining (EU Directive 2019/790, art. 4) are not read: an AI crawler blocked in robots.txt, or a `tdm-reservation` header or meta tag. The reader pastes the text instead. Self-check: `npx tsx lib/fetchArticle.check.ts`.
2. `lib/model.ts` detects English or Italian, lowercases the text, keeps the first 300 words and runs the TensorFlow.js model in `public/model/` or `public/model-it/`.
3. `POST /api/verify` returns the verdict, and `app/page.tsx` shows it. Every check has its own address, `/?url=<link>`, which runs the check when opened.

## API

```sh
curl -X POST localhost:3000/api/verify \
  -H 'content-type: application/json' \
  -d '{"text":"..."}'   # or {"url":"https://..."}
```

```json
{ "verdict": "fake", "fakeProbability": 0.97, "confidence": 0.97, "words": 412, "lang": "en", "title": "...", "sources": 3 }
```

`sources` counts the article's links to government, parliament or court sites and PDF documents (`lib/fetchArticle.ts`), only for links. It doesn't change the score.

Errors: `400` no input, `422` link unreadable or text under 30 words.

## Model

- **Data:** [WELFake](https://huggingface.co/datasets/davanstrien/WELFake), about 72k English articles. Label 0 is real, 1 is fake (the dataset card has it backwards).
- **Network:** Embedding, average pooling, Dense, sigmoid. Vocabulary of 20,000 words.
- **Accuracy:** 94.2% on held-out articles. WELFake has no outlet column, so test articles come from outlets seen in training: expect less on a new site.
- **Limits:** English, mostly US politics from 2015 to 2018.

### Italian model

`lib/model.ts` picks the language from the most common words and scores Italian text with `public/model-it/`.

- **Data:** 7,086 Italian articles from December 2024 to December 2026, collected by `ml/collect.ts` from 28 outlets: 18 trustworthy (national papers of every leaning, agencies, fact checkers, the ISS) and 10 untrustworthy, from the untrustworthy list of [TRADISAN](https://github.com/unior-nlp-research-group/TRADISAN) (Giordano & di Buono, LDK 2023). Labels are per outlet. Only outlets that don't reserve text and data mining are read (EU Directive 2019/790, art. 4; art. 70-quater of Italian copyright law), each outlet's robots.txt is saved with the date, and the texts stay private in `ml/data/`. `train.py` balances the classes, 2,328 articles each.
- **Accuracy:** 65.6% balanced accuracy on outlets the model never saw (77% of real articles, 54% of fake ones), averaged over 5 rounds that each hold out a fifth of the outlets on both sides. 75.2% on TRADISAN's articles from 16 other outlets, older and health only. The old TRADISAN model got 48.5% of these outlets' real articles right.
- **Limits:** untrustworthy political sites are caught less often than health and wellness ones, and an outlet's label stands in for each article's.

To rebuild it, list the outlets in a CSV (`name,label,site`, see the top of `ml/collect.ts`), then:

```sh
npx tsx ml/collect.ts ml/data/outlets-it.csv --per 300 --out ml/data/own-it.csv
cd ml && python train.py it data/own-it.csv   # test on held-out outlets
python train.py it data/own-it.csv --all && ./convert.sh it   # shipped model, every outlet
```

`ml/build_it.py` still builds the older TRADISAN CSV; a model trained on it falls under TRADISAN's CC BY-NC-SA 4.0 licence (see LICENSE).

To retrain (Python 3.9 to 3.11):

```sh
cd ml
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python train.py && ./convert.sh
```

`train.py` saves its tokenizer in `vocab.json` (the word regex, which keeps `! ?` and quote marks as tokens, and the rule that puts an `xxcaps` token before words in capitals), and `lib/model.ts` reads it from there.

## Stack

Next.js, [Astryx](https://astryx.atmeta.com/), [lucide-react](https://lucide.dev/), [loading-dev](https://loading.dev/), [torph](https://torph.lochie.me/). Hosted on Vercel.
