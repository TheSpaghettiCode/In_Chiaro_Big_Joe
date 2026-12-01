<p align="center">
  <img src="icone/logo.svg" alt="Logo di IN_CHIARO: una lente metà buia e metà gialla" width="96" height="96">
</p>

# IN_CHIARO

**Prima del clic, metti in chiaro.**

IN_CHIARO è una web app gratuita e aperta che aiuta le persone a controllare un canale online legato ai farmaci **prima** di aprire un link o di acquistare. Si usa dal browser o si installa sul telefono come app (PWA). Funziona anche senza rete e non raccoglie nessun dato.

IN_CHIARO verifica i canali: non vende, non consiglia e non identifica prodotti. Riporta sempre la persona al medico, al farmacista o ai servizi del SSN. In emergenza: **112**.

---

## Il problema

Gli annunci di farmaci online sono difficili da riconoscere, anche per chi è attento:

- In Italia solo il **43%** degli annunci illegali di farmaci online viene riconosciuto.
- Il **73%** degli italiani sa che online si possono vendere legalmente solo farmaci senza obbligo di ricetta.
- Solo **una persona su tre** distingue correttamente un integratore da un farmaco.

Fonte: AIFA, studio CAPSULE — [comunicato ufficiale](https://www.aifa.gov.it/-/farmaci-contraffatti-sei-annunci-online-illeciti-su-dieci-non-vengono-riconosciuti).

Chi ha poca dimestichezza con il digitale, o vede poco, è ancora più esposto. IN_CHIARO è pensato prima di tutto per queste persone.

## Come funziona

Una sola barra, quattro modi per usarla: **incolla un link**, **carica uno screenshot**, **scatta una foto**, **parla**.

| Funzione | Cosa fa |
|---|---|
| **Verifica il sito** | Controlla se il dominio risulta nell'elenco ufficiale del Ministero della Salute delle farmacie autorizzate alla vendita online. Riconosce i link abbreviati. Il link si può anche *condividere* verso l'app dal tasto "Condividi" (Android). |
| **Leggi l'annuncio** | Legge il testo dello screenshot sul dispositivo, evidenzia le frasi da verificare (es. "senza ricetta") e fa domande guidate: *"C'è il bollino del Ministero? Cliccandolo, arrivi al sito del Ministero?"*. Insegna a ripetere il controllo da soli. |
| **Integratore o farmaco?** | Guida a leggere la confezione: dove guardare e cosa significa ciascuna dicitura. Non identifica il prodotto e non mostra il testo letto dalla foto. |
| **Assistente vocale** | Legge esiti e avvisi ad alta voce e legge i pulsanti al passaggio del mouse. Con la voce si usano tutte le funzioni: "verifica un sito…", "carica screenshot", "sì / no / non so", "testo grande", "ripeti", "aiuto". |
| **Avvisi visivi e sonori** | Ogni esito usa insieme colore, icona, testo, suono e voce. Mai solo il colore. |
| **"Lo sapevi?"** | Dopo ogni verifica, un dato da ricordare con la sua fonte ufficiale. |

Gli esiti non sono mai verdetti: IN_CHIARO dice se un sito **risulta** o **non risulta** nell'elenco ufficiale e quali frasi meritano attenzione, poi rimanda al professionista.

## Privacy

- Nessun account, nessun cookie, nessuna analisi del traffico, nessuna pubblicità.
- Link, screenshot e foto vengono elaborati **solo sul dispositivo**. Nessun contenuto dell'utente viene inviato a server o a servizi di intelligenza artificiale.
- Un link condiviso verso l'app viene letto dalla copia salvata sul dispositivo: non raggiunge il server che ospita l'app.
- Sul dispositivo vengono salvate solo le preferenze (dimensione del testo, suoni, voce).
- Il lettore di testo delle immagini (Tesseract.js, open source) e la lingua italiana vengono scaricati al primo uso; le immagini non lasciano mai il dispositivo.

## Accessibilità

Progettata secondo le WCAG 2.2 livello AA:

- tutta l'app si usa da tastiera e con lettore di schermo; il focus è sempre visibile;
- testo base di 18px con tre dimensioni (A, A+, A++); contrasti di almeno 4.5:1;
- pulsanti e aree cliccabili di almeno 44×44px;
- esiti annunciati ai lettori di schermo e letti dalla voce, se attiva;
- rispetto della preferenza "riduci movimento" del sistema;
- frasi brevi in italiano semplice.

Verifica automatica con axe-core su tutte le schermate: nessuna violazione.

## Regole rispettate

- **Non commerciale**: nessuna vendita, pubblicità, link di acquisto, prezzo o confronto.
- **Senza marchi**: nessun nome di aziende o prodotti commerciali; nella demo solo "Prodotto A", "Integratore B" e domini `.test`.
- **Nessuna accusa**: un sito "non risulta nell'elenco ufficiale", mai "falso" o "truffa".
- **Non diagnostica**: nessuna diagnosi, nessuna indicazione su farmaci o dosi.
- **Accanto al medico e al farmacista, mai al loro posto**: ogni schermata ricorda medico, farmacista, SSN e 112.
- **Nessun dato inventato**: ciò che non ha ancora una fonte ufficiale è segnato `TODO_FONTE` e non viene mostrato.

Lo script `scripts/controllo_regole.py` cerca nei testi le parole a rischio e le segnala per una revisione umana.

## Fonti ufficiali usate

- **Ministero della Salute** — elenco delle farmacie autorizzate alla vendita online: [pagina ufficiale](https://www.salute.gov.it/new/it/tema/farmacie/autorizzazione-alla-vendita-line/).
- **AIFA** — studio CAPSULE sugli annunci di farmaci online: [comunicato](https://www.aifa.gov.it/-/farmaci-contraffatti-sei-annunci-online-illeciti-su-dieci-non-vengono-riconosciuti).

## Provarla

### In locale

Servono solo i file statici, senza installazioni né compilazione. Dalla cartella del progetto:

```bash
python3 -m http.server 8000
```

Poi apri `http://localhost:8000`.

In modalità demo (`MODALITA = "demo"` in `js/config.js`) puoi provare:

- `farmacia-autorizzata-demo.test` → risulta nell'elenco;
- `farmaci-subito-demo.test` → non risulta nell'elenco;
- uno degli screenshot simulati nella cartella `demo/` con "Carica screenshot";
- la confezione simulata generata da `demo/genera-confezione-demo.html` con "Scatta foto".

### Test

Apri nel browser, con il server attivo:

- `tests/dominio.test.html` — verifica dei domini;
- `tests/annuncio.test.html` — frasi da verificare;
- `tests/confezione.test.html` — guida alla confezione;
- `tests/voce.test.html` — comandi vocali;
- `tests/pwa.test.html` — "Lo sapevi?" e link condivisi.

### Online

Le istruzioni per la pubblicazione sono in [PUBBLICAZIONE.md](PUBBLICAZIONE.md).

## Passare ai dati ufficiali

1. Scarica dal sito del Ministero della Salute l'elenco delle farmacie autorizzate (CSV).
2. Generane la versione per l'app (lo script legge solo i domini, nessun altro dato):

   ```bash
   python3 scripts/aggiorna_elenco.py --csv percorso/elenco.csv --colonna "NOME_COLONNA_DEL_SITO"
   ```

3. In `js/config.js` imposta `MODALITA = "ufficiale"`.
4. In `service-worker.js` aumenta `VERSIONE`, così chi ha già l'app riceve l'elenco nuovo.

## Limiti noti

- **Elenco da aggiornare**: l'elenco ufficiale cambia; va rigenerato periodicamente dal CSV del Ministero.
- **Condividi su iPhone**: il tasto "Condividi" non può aprire l'app su iPhone; l'app suggerisce di copiare il link e incollarlo.
- **Frasi trappola dentro un sito**: l'app non apre i siti (per privacy); analizza solo ciò che l'utente incolla o fotografa.
- **Lettura delle immagini**: dipende dalla qualità della foto; il primo uso richiede la rete per scaricare il lettore.
- **Comandi vocali**: dipendono dal supporto del browser; da un comando vocale alcuni browser non aprono la scelta dei file (l'app porta allora il cursore sul pulsante giusto).
- **Contenuti in verifica**: le diciture della confezione e l'indirizzo della banca dati AIFA sono ancora `TODO_FONTE`.

## Struttura del progetto

```text
index.html              pagina unica dell'app
css/stile.css           stile (carta, inchiostro, evidenziatore)
js/                     moduli: verifica-sito, leggi-annuncio, confezione, voce, comandi-vocali,
                        avvisi, lo-sapevi, ocr, pwa, icone, dominio, config, app
data/                   elenchi, segnali, domande, guida alla confezione, "Lo sapevi?"
demo/                   annunci, siti e confezione simulati (domini .test)
icone/                  logo e icone dell'app
scripts/                aggiorna_elenco.py, controllo_regole.py, genera_icone.py
tests/                  pagine di test che si aprono nel browser
service-worker.js       uso offline
manifest.webmanifest    installazione come app e tasto "Condividi"
```

## Licenze

- Codice: PolyForm Noncommercial License 1.0.0 — vedi [LICENSE](LICENSE).
- Contenuti (testi, dati, immagini): CC BY-NC 4.0 — vedi [LICENSE-CONTENUTI.md](LICENSE-CONTENUTI.md).

Entrambe escludono l'uso commerciale.
