# Veritas

Sito Next.js che stima se una notizia è vera o falsa con una rete neurale TensorFlow addestrata sul dataset ISOT Fake News.

## Struttura

```
ml/                 script Python: training e conversione del modello
  train.py          scarica ISOT da Hugging Face, allena, salva out/model.h5 + out/vocab.json
  convert.sh        tensorflowjs_converter -> public/model
public/model/       modello TensorFlow.js (model.json, pesi .bin, vocab.json)
lib/model.ts        carica il modello in Node e fa la predizione
lib/fetchArticle.ts scarica un URL e ne estrae il testo (con blocco IP privati)
app/api/verify/     route API
app/page.tsx        interfaccia
docs/               TODO legale
```

## Modello

- Dataset: [`Phoenyx83/ISOT-Fake-News-Dataset-FineTuned-2022`](https://huggingface.co/datasets/Phoenyx83/ISOT-Fake-News-Dataset-FineTuned-2022), CSV raw. Etichetta 0 vera (Reuters), 1 falsa. Il prefisso "(Reuters)" è già rimosso, così il modello non impara la scorciatoia.
- Tokenizzazione: minuscolo, regex `[a-z0-9']+`, top 20.000 parole, 300 token. La stessa regex è in `train.py` e `lib/model.ts`: se cambi una, cambia l'altra.
- Rete: Embedding(64) -> GlobalAveragePooling -> Dropout -> Dense(32) -> Dense(1, sigmoid).
- Limiti: solo inglese, notizie politiche USA 2015-2017. Su ISOT l'accuratezza è molto alta ma fuori distribuzione cala parecchio.

### Rigenerare il modello

```sh
cd ml
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python train.py
./convert.sh
```

TensorFlow 2.15 + tensorflowjs 4.17 (Keras 2, salvataggio `.h5` compatibile col converter). Python 3.9-3.11.

## API

`POST /api/verify` con JSON `{ "url": "https://..." }` oppure `{ "text": "..." }`.

```json
{ "verdict": "fake", "fakeProbability": 0.97, "confidence": 0.97, "words": 412, "excerpt": "..." }
```

Errori: `400` input mancante, `422` link non leggibile o testo sotto 30 parole.

```sh
curl -X POST localhost:3000/api/verify -H 'content-type: application/json' -d '{"text":"..."}'
```

## Frontend

Solo queste librerie, nessun componente primitivo custom:
- [Astryx](https://astryx.atmeta.com/) (`@astryxdesign/core`, tema `neutral`)
- [lucide-react](https://lucide.dev/icons/)
- [loading-dev](https://loading.dev/)
- [torph](https://torph.lochie.me/)

Copy UI: testi brevi, niente trattino lungo, niente puntino mediano.

## Sviluppo

```sh
npm install
npm run dev
```

## Da fare

- Privacy e documenti legali: vedi [docs/TODO-legal.md](docs/TODO-legal.md)
- Rate limit sulla route API prima della messa online
