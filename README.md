# Veritas

Next.js site that estimates whether a news story is real or fake, using a TensorFlow neural network trained on the WELFake dataset.

## Structure

```
ml/                 Python scripts: training and model conversion
  train.py          downloads WELFake from Hugging Face, trains, saves out/model.h5 + out/vocab.json
  convert.sh        tensorflowjs_converter -> public/model
public/model/       TensorFlow.js model (model.json, .bin weights, vocab.json)
lib/model.ts        loads the model in Node and runs the prediction
lib/fetchArticle.ts downloads a URL and extracts its text (blocks private IPs)
app/api/verify/     API route
app/page.tsx        UI
```

## Model

- Dataset: [`davanstrien/WELFake`](https://huggingface.co/datasets/davanstrien/WELFake), about 72k articles merged from Kaggle, McIntire, Reuters and BuzzFeed. Label 0 real, 1 fake: the dataset card says the opposite, but the data confirms this mapping.
- Cleaning: `train.py` strips the `WASHINGTON (Reuters) - ` prefix and the trailing `Featured image via ...`, so the model can't learn those shortcuts. Texts under 50 characters and duplicates are dropped.
- Tokenization: lowercase, regex `[a-z0-9']+`, top 20,000 words, 300 tokens. The same regex lives in `train.py` and `lib/model.ts`: change one, change the other.
- Network: Embedding(64) -> GlobalAveragePooling -> Dropout -> Dense(32) -> Dense(1, sigmoid).
- Limits: English only, mostly US politics 2015-2018. It is a style classifier, not a fact checker: accuracy drops a lot out of distribution.

### Regenerating the model

```sh
cd ml
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python train.py
./convert.sh
```

TensorFlow 2.15 + tensorflowjs 4.17 (Keras 2, `.h5` output compatible with the converter). Python 3.9-3.11.

## API

`POST /api/verify` with JSON `{ "url": "https://..." }` or `{ "text": "..." }`.

```json
{ "verdict": "fake", "fakeProbability": 0.97, "confidence": 0.97, "words": 412, "excerpt": "..." }
```

Errors: `400` missing input, `422` unreadable link or text under 30 words.

```sh
curl -X POST localhost:3000/api/verify -H 'content-type: application/json' -d '{"text":"..."}'
```

## Frontend

Only these libraries, no custom primitive components:
- [Astryx](https://astryx.atmeta.com/) (`@astryxdesign/core`, `neutral` theme)
- [lucide-react](https://lucide.dev/icons/)
- [loading-dev](https://loading.dev/)
- [torph](https://torph.lochie.me/)

UI copy: short texts, no em dash, no middle dot.

## Development

```sh
npm install
npm run dev
```

## To do

- Privacy policy (`/privacy`): fill in the [BRACKETS] placeholders and have it reviewed by a lawyer
- Rate limit on the API route before going live
