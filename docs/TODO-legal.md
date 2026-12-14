# TODO: privacy e documenti legali

Da completare prima della messa online. Far revisionare da un legale.

## Informativa privacy (GDPR, art. 13)
- [ ] Titolare del trattamento: nome, sede, contatto email
- [ ] Dati trattati: testo incollato, URL inviati, indirizzo IP e log del server/hosting
- [ ] Finalità: analisi automatica della notizia richiesta dall'utente
- [ ] Base giuridica: esecuzione del servizio richiesto (art. 6.1.b) o legittimo interesse per i log di sicurezza (art. 6.1.f)
- [ ] Conservazione: oggi l'API non salva testi né URL; dichiarare la durata dei log dell'hosting
- [ ] Destinatari: provider di hosting (es. Vercel) ed eventuali sub-responsabili, con DPA
- [ ] Trasferimenti extra UE e garanzie (SCC)
- [ ] Diritti dell'interessato (artt. 15-22) e reclamo al Garante
- [ ] Processo decisionale automatizzato (art. 22): chiarire che il risultato non ha effetti giuridici

## Cookie
- [ ] Verificare che non ci siano cookie non tecnici (oggi nessuno). Se si aggiungono analytics serve banner e cookie policy

## Termini d'uso e disclaimer
- [ ] Il risultato è una stima statistica, non un fact-checking
- [ ] Modello addestrato su notizie in inglese 2015-2017 (dataset ISOT), limiti noti e bias
- [ ] Nessuna responsabilità per decisioni prese sulla base del risultato
- [ ] Divieto di uso automatizzato massivo dell'API, rate limit
- [ ] Contenuti di terzi: l'utente invia link e testi di cui non detiene i diritti, il servizio non li ripubblica

## Licenze e crediti
- [ ] Licenza del dataset ISOT (University of Victoria) e del mirror Hugging Face: verificare uso commerciale e citazione richiesta
- [ ] Licenze librerie: Astryx, lucide (ISC), loading-dev, torph, TensorFlow.js (Apache 2.0)
- [ ] Note legali in footer: titolare, P.IVA se attività commerciale

## Altro
- [ ] Accessibilità (EAA / Legge Stanca se applicabile)
- [ ] Pagine /privacy e /termini nel sito con link in footer
