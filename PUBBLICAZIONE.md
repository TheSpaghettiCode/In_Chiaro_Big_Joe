# Pubblicare IN_CHIARO online

IN_CHIARO è fatta solo di file statici: si pubblica con l'hosting gratuito per siti statici della piattaforma che ospita il repository (GitHub Pages). Non serve nessuna compilazione.

## Prima pubblicazione

1. Verifica che il ramo `main` contenga l'ultima versione e che i test in `tests/` siano tutti OK.
2. Controlla i testi con lo script delle regole e rivedi le segnalazioni:

   ```bash
   python3 scripts/controllo_regole.py
   ```

3. Nel repository online apri **Settings → Pages**.
4. In **Build and deployment** scegli:
   - **Source**: *Deploy from a branch*;
   - **Branch**: `main`, cartella `/ (root)`;
   - premi **Save**.
5. Dopo uno o due minuti l'app è raggiungibile all'indirizzo mostrato nella stessa pagina, di solito:

   ```text
   https://<nome-organizzazione>.github.io/In_Chiaro/
   ```

Il file vuoto `.nojekyll` nella radice dice alla piattaforma di pubblicare i file così come sono, senza elaborarli.

## Controlli dopo la pubblicazione

- Apri l'indirizzo pubblico: deve comparire il banner "Modalità dimostrativa".
- Prova `farmacia-autorizzata-demo.test` (risulta nell'elenco) e `farmaci-subito-demo.test` (non risulta).
- Da Chrome: **DevTools → Lighthouse → Accessibilità**. L'obiettivo è un punteggio di almeno 95.
- Da un telefono Android con Chrome: menu → **Installa app**. Poi, da un'altra app, **Condividi** un link `.test` e scegli IN_CHIARO: deve aprirsi direttamente l'esito del sito.
- Disattiva la rete e ricarica: l'app deve aprirsi lo stesso.

## Aggiornamenti successivi

Ogni modifica inviata al ramo `main` viene pubblicata da sola dopo pochi minuti.

Quando cambiano file dell'app (HTML, CSS, JS o JSON), aumenta il numero in `service-worker.js`:

```js
const VERSIONE = "in-chiaro-v5"; // era v4
```

Così chi ha già installato l'app riceve subito la versione nuova.

## Indirizzi e percorsi

Tutti i percorsi dell'app sono relativi (`./`, `css/…`, `js/…`): l'app funziona sia nella radice di un dominio sia in una sottocartella come `/In_Chiaro/`, senza modifiche.
