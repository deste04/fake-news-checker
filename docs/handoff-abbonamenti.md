# Handoff: abbonamenti, login e legal

Aggiornato al 14 dicembre 2026.

Veritas passa da strumento gratuito a servizio con abbonamento: login via email, un piano gratuito con limiti e un piano a pagamento. Prima di incassare servono partita IVA, termini di servizio e una privacy aggiornata.

Si vende lo strumento (l'analisi dello stile, le quote, l'API), non i contenuti degli editori. Gli articoli restano letti al volo e mai salvati.

Questo documento non è un parere legale né fiscale. I punti marcati **da verificare** vanno confermati con un commercialista e un legale.

## Stato attuale

Oggi il sito non ha database, account né cookie, e la pagina privacy lo dichiara. Con il login e i pagamenti cambiano tutte le righe della tabella.

| Area | Com'è oggi | File |
| --- | --- | --- |
| Stack | Next.js 16 (App Router), Astryx UI, TensorFlow.js lato server | `app/`, `lib/` |
| Analisi | `POST /api/verify` scarica l'articolo (Readability) o riceve il testo incollato e restituisce verdetto e punteggio | `app/api/verify/route.ts` |
| Modelli | Inglese (WELFake) e italiano (dataset proprio, 28 testate), entrambi MIT | `public/model`, `public/model-it` |
| Diritti editori | Rispetta la riserva TDM (robots.txt, header, meta). Il risultato non mostra miniature né testo dell'articolo | `lib/fetchArticle.ts` |
| Contestazioni | Il pulsante "Contest this result" apre una issue su GitHub | `app/page.tsx` |
| Dati utente | Nessuno, solo i log tecnici dell'hosting | `app/privacy/page.tsx` |
| Limiti di uso | Nessuno: l'API è aperta a chiunque | — |
| Installazione su telefono | Manifest e icona Apple | `app/manifest.ts`, `public/apple-touch-icon.png` |

## Piani e limiti

Due piani: uno gratuito senza login e uno a pagamento con login. Prezzi e quote sono da decidere, i valori in tabella sono segnaposto.

| Piano | Per chi | Login | Analisi | API | Prezzo |
| --- | --- | --- | --- | --- | --- |
| Free | Lettori occasionali | No | Quota giornaliera per IP (es. 10) | No | 0 € |
| Pro | Lettori assidui, giornalisti | Sì | Quota alta (es. 500 al mese) | Chiave personale | Da decidere, mensile e annuale |

Il limite del piano Free va fatto subito, anche prima degli abbonamenti. Ogni chiamata scarica pagine e fa girare il modello, quindi un uso in massa costa direttamente in hosting.

## Login

**Consigliato:** login con provider esterni (OAuth), senza password né email da inviare. Si salvano solo l'email e l'id che il provider restituisce.

| Provider | Perché | Cosa serve |
| --- | --- | --- |
| Google | Il più diffuso, copre anche gli account Android | Progetto su Google Cloud Console con la schermata di consenso OAuth |
| Apple | Utenti iPhone, permette di nascondere l'email | Account Apple Developer, circa 99 € l'anno. **Da verificare** |
| GitHub | Sviluppatori che usano l'API | OAuth App nelle impostazioni GitHub, gratuita |

- **Libreria:** Auth.js (NextAuth v5) con i provider Google, Apple e GitHub, oppure un servizio gestito come Clerk. Auth.js tiene i dati in casa, Clerk è più veloce da integrare ma aggiunge un responsabile esterno del trattamento.
- **Dati dal provider:** il provider manda anche nome e foto. Non salvarli: email e id del provider bastano per il piano e le quote.
- **Stesso utente, più provider:** se due provider restituiscono la stessa email verificata, collegarli allo stesso account invece di crearne due.
- **Database:** Postgres gestito (Neon, Supabase) o SQLite (Turso). Tabelle minime: `users` (id, email, creato il), `accounts` (utente, provider, id del provider), `sessions`, `subscriptions` (utente, piano, stato, scadenza, id cliente del pagamento), `usage` (utente o IP, giorno, conteggio), `api_keys` (utente, hash della chiave, creata il).
- **Cookie:** solo quello di sessione, tecnico. Non richiede banner di consenso finché non si aggiungono analytics o pubblicità.
- **Cosa non salvare:** link e testi analizzati. Il conteggio delle analisi basta per le quote, e così la promessa "non salviamo cosa controlli" resta vera.
- **Prima di scrivere codice:** questa versione di Next.js ha API diverse da quelle note. Leggere la guida in `node_modules/next/dist/docs/` (vedi `AGENTS.md`).

## Abbonamenti e pagamenti

**Consigliato:** un Merchant of Record (Paddle o Lemon Squeezy) invece di Stripe da solo. Il MoR vende al cliente al posto tuo e gestisce IVA UE (OSS), fatture, rimborsi e contestazioni. Per un progetto individuale toglie la parte fiscale più pesante. Stripe costa meno in commissioni, ma IVA e fatturazione restano a carico tuo. **Da verificare** con il commercialista.

Flusso:

1. L'utente fa login con Google, Apple o GitHub.
2. Sceglie un piano e va al checkout del MoR, con l'id utente nei metadati.
3. Il MoR chiama il webhook `POST /api/billing/webhook` (firma verificata) agli eventi di attivazione, rinnovo, mancato pagamento e cancellazione.
4. Il webhook aggiorna `subscriptions`. È l'unica fonte di verità sul piano, il client non decide niente.
5. `/api/verify` legge piano e quota dal database prima di analizzare: se la quota è finita risponde `429` con un messaggio che rimanda all'upgrade.
6. Il portale cliente del MoR gestisce cambio carta, fatture e disdetta, quindi non va costruito.

Per l'API: chiave in un header `Authorization: Bearer`, salvata solo come hash, rigenerabile dall'utente.

## Legal

| Tema | Cosa serve | Note |
| --- | --- | --- |
| Partita IVA | Aprirla prima di incassare in modo continuativo | Il regime forfettario vale fino a 85.000 € di ricavi l'anno. La prestazione occasionale non copre un servizio stabile. **Da verificare** |
| Termini di servizio | Pagina `/terms`: descrizione del servizio, uso consentito, limiti di responsabilità, rinnovo e disdetta, legge e foro | Va detto chiaro che il punteggio è una stima statistica dello stile, non un fact check |
| Recesso | 14 giorni per i consumatori UE (Codice del Consumo, art. 52) | Per i servizi digitali si perde se l'utente chiede l'avvio immediato e lo accetta esplicitamente: una casella al checkout. Con un MoR lo gestisce in parte lui. **Da verificare** |
| Privacy | Riscrivere `app/privacy/page.tsx`: titolare e contatto, dati trattati (email, piano, conteggi, IP per le quote), basi giuridiche, conservazione, responsabili esterni (hosting, MoR, database), provider di login (Google, Apple, GitHub), diritti GDPR | Oggi dice "niente account, niente cookie": diventa falso con il login |
| Cookie | Solo il cookie tecnico di sessione: informativa sì, banner no | Il banner serve appena si aggiungono analytics o pubblicità |
| Contatto | Un'email pubblica per contestazioni e richieste privacy | Oggi le contestazioni passano da GitHub, che richiede un account |
| Diritti editori | Già fatto: riserva TDM rispettata, nessuna citazione né immagine nel risultato | Non mettere pubblicità accanto a contenuti degli editori |
| Pubblicità ingannevole | Le accuratezze dichiarate devono restare quelle misurate (inglese 94,2% su testate già viste, italiano 65,6% su testate mai viste) | Non promettere "rileva le fake news" senza riserve |
| Diffamazione | Mantenere il linguaggio sullo stile ("reads like") e il canale di contestazione | Vale soprattutto se si fanno classifiche o pagine per testata |

## Ordine di lavoro

1. Limite alle richieste per IP su `/api/verify`, da fare subito e indipendente dal resto.
2. Partita IVA e scelta del MoR (Paddle o Lemon Squeezy), con il commercialista.
3. Registrazione delle app OAuth (Google, Apple, GitHub), database e login.
4. Tabelle `subscriptions`, `usage` e `api_keys`, quote lette da `/api/verify`.
5. Checkout, webhook e link al portale cliente.
6. Pagine `/terms` e privacy riscritta, contatto email al posto di GitHub per le contestazioni.
7. Pagina prezzi e messaggio di quota finita con l'upgrade.
8. Revisione legale di termini e privacy prima del lancio.

## Decisioni aperte

- Prezzo e quota del piano Pro.
- Paddle o Lemon Squeezy (commissioni, paesi coperti, esperienza di checkout).
- Auth.js in casa o Clerk gestito.
- Se aggiungere anche il link via email per chi non ha un account Google, Apple o GitHub.
- Hosting del database e regione dei dati (UE consigliata per il GDPR).
- Il modello italiano riconosce meno le fake politiche che quelle su salute e benessere. Va detto nella pagina prezzi, oppure migliorato prima di farlo pagare.
