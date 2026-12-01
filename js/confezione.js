// Modulo 3: Integratore o farmaco? Guida alla lettura della confezione.
// Regole: non identifica il prodotto, non ne mostra il nome, non mostra il testo letto dalla foto.
// La foto viene letta solo sul dispositivo e il testo viene usato solo per cercare le diciture del JSON.
import { MODALITA, TESTI_OBBLIGATORI } from "./config.js";
import {
  creaSchedaEsito,
  mostraRisultatoAccessibile,
  riproduciSuonoAvviso
} from "./avvisi.js";
import { creaPulsanteAscolta, impostaUltimoEsito, leggiTesto } from "./voce.js";
import { eseguiOcrLocale, normalizzaTesto } from "./ocr.js";
import { caricaLoSapevi, creaSchedaLoSapevi } from "./lo-sapevi.js";
import { creaIcona } from "./icone.js";

export const TESTO_IN_VERIFICA = "Contenuto in verifica sulle fonti ufficiali.";

let cacheGuida = null;

/**
 * Indica se un valore del JSON è ancora un segnaposto da completare.
 * @param {unknown} valore
 * @returns {boolean}
 */
export function eSegnaposto(valore) {
  return typeof valore !== "string" || !valore.trim() || valore.includes("TODO_FONTE");
}

/**
 * Restituisce solo le diciture complete (testo, significato e fonte) utilizzabili nella modalità indicata.
 * Le diciture "solo_demo" sono usate solo in modalità demo.
 * @param {Array<{ id: string, testo: string, significato: string, fonte: string, solo_demo?: boolean }>} diciture
 * @param {string} modalita
 */
export function dicitureUtilizzabili(diciture, modalita = MODALITA) {
  if (!Array.isArray(diciture)) {
    return [];
  }
  return diciture.filter((d) => {
    if (!d || eSegnaposto(d.testo) || eSegnaposto(d.significato) || eSegnaposto(d.fonte)) {
      return false;
    }
    return d.solo_demo === true ? modalita === "demo" : true;
  });
}

/**
 * Cerca nel testo letto dalla foto SOLO le diciture configurate.
 * Il confronto ignora maiuscole, accenti, a capo e punteggiatura.
 * @param {string} testoLetto
 * @param {Array<{ id: string, testo: string }>} diciture
 * @returns {Array<object>} diciture trovate, nell'ordine del JSON, senza duplicati
 */
export function trovaDicitureNelTesto(testoLetto, diciture) {
  const pulisci = (t) => normalizzaTesto(String(t || "").replace(/[^\p{L}\p{N}]+/gu, " "));
  const testo = ` ${pulisci(testoLetto)} `;
  if (!testo.trim()) {
    return [];
  }
  return diciture.filter((d) => {
    const cercata = pulisci(d.testo);
    return cercata.length > 0 && testo.includes(` ${cercata} `);
  });
}

/**
 * Restituisce l'URL della banca dati AIFA solo se è stato configurato con un indirizzo https valido.
 * @param {unknown} valore
 * @returns {string}
 */
export function urlBancaDatiValido(valore) {
  if (eSegnaposto(valore)) {
    return "";
  }
  try {
    const url = new URL(valore);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * Carica guida-confezione.json una sola volta.
 */
async function caricaGuida() {
  if (cacheGuida) {
    return cacheGuida;
  }
  const risposta = await fetch("data/guida-confezione.json");
  if (!risposta.ok) {
    throw new Error("Impossibile caricare la guida alla confezione.");
  }
  cacheGuida = await risposta.json();
  return cacheGuida;
}

/**
 * Crea un paragrafo con un testo del JSON, oppure il messaggio "in verifica" se è un segnaposto.
 * @param {string} testo
 * @param {string} [fonte]
 * @returns {{ nodo: HTMLElement, parlato: string }}
 */
function creaTestoConFonte(testo, fonte) {
  const contenitore = document.createElement("div");
  if (eSegnaposto(testo)) {
    const p = document.createElement("p");
    p.className = "testo-in-verifica";
    p.textContent = TESTO_IN_VERIFICA;
    contenitore.appendChild(p);
    return { nodo: contenitore, parlato: TESTO_IN_VERIFICA };
  }
  const p = document.createElement("p");
  p.className = "testo-esito";
  p.textContent = testo;
  contenitore.appendChild(p);
  if (!eSegnaposto(fonte)) {
    const f = document.createElement("p");
    f.className = "fonte-guida";
    f.textContent = `Fonte: ${fonte}`;
    contenitore.appendChild(f);
  }
  return { nodo: contenitore, parlato: testo };
}

/**
 * Costruisce la guida illustrata: differenza, dove guardare, cosa significano le diciture.
 * @param {object} guida
 * @returns {{ nodo: HTMLElement, parlato: string }}
 */
function creaSezioneGuida(guida) {
  const sezione = document.createElement("section");
  sezione.className = "guida-confezione";
  sezione.setAttribute("aria-labelledby", "titolo-guida-confezione");
  const parti = [];

  const titolo = document.createElement("h3");
  titolo.id = "titolo-guida-confezione";
  titolo.textContent = "Guida: leggere la confezione";
  sezione.appendChild(titolo);

  // Differenza tra integratore e farmaco
  const titoloDiff = document.createElement("h4");
  titoloDiff.textContent = "Integratore e farmaco: la differenza";
  const diff = creaTestoConFonte(guida?.differenza?.testo, guida?.differenza?.fonte);
  sezione.append(titoloDiff, diff.nodo);
  parti.push(`Integratore e farmaco: la differenza. ${diff.parlato}`);

  // Dove guardare sulla confezione
  const titoloDove = document.createElement("h4");
  titoloDove.textContent = "Dove guardare sulla confezione";
  const listaDove = document.createElement("ol");
  listaDove.className = "lista-guida";
  const parlatoDove = [];
  for (const zona of Array.isArray(guida?.dove_guardare) ? guida.dove_guardare : []) {
    const voce = document.createElement("li");
    const nome = document.createElement("strong");
    nome.textContent = zona.zona;
    const contenuto = creaTestoConFonte(zona.indicazione, zona.fonte);
    voce.append(nome, contenuto.nodo);
    listaDove.appendChild(voce);
    parlatoDove.push(`${zona.zona}: ${contenuto.parlato}`);
  }
  sezione.append(titoloDove, listaDove);
  parti.push(`Dove guardare sulla confezione. ${parlatoDove.join(" ")}`);

  // Cosa significa ciascuna dicitura
  const titoloDiciture = document.createElement("h4");
  titoloDiciture.textContent = "Cosa significa ciascuna dicitura";
  sezione.appendChild(titoloDiciture);
  const utilizzabili = dicitureUtilizzabili(guida?.diciture);
  if (utilizzabili.length === 0) {
    const p = document.createElement("p");
    p.className = "testo-in-verifica";
    p.textContent = TESTO_IN_VERIFICA;
    sezione.appendChild(p);
    parti.push(`Cosa significa ciascuna dicitura. ${TESTO_IN_VERIFICA}`);
  } else {
    const lista = document.createElement("dl");
    lista.className = "lista-diciture";
    const parlatoDiciture = [];
    for (const d of utilizzabili) {
      const termine = document.createElement("dt");
      termine.textContent = `«${d.testo}»${d.solo_demo ? " (simulata)" : ""}`;
      const definizione = document.createElement("dd");
      definizione.textContent = d.significato;
      const fonte = document.createElement("dd");
      fonte.className = "fonte-guida";
      fonte.textContent = `Fonte: ${d.fonte}`;
      lista.append(termine, definizione, fonte);
      parlatoDiciture.push(`${d.testo}: ${d.significato}`);
    }
    // Se alcune diciture reali sono ancora da completare, lo diciamo senza inventarle
    const daCompletare = (guida?.diciture || []).some(
      (d) => !d?.solo_demo && (eSegnaposto(d?.testo) || eSegnaposto(d?.significato) || eSegnaposto(d?.fonte))
    );
    if (daCompletare) {
      const nota = document.createElement("p");
      nota.className = "testo-in-verifica";
      nota.textContent = `Altre diciture: ${TESTO_IN_VERIFICA.toLowerCase()}`;
      sezione.append(lista, nota);
    } else {
      sezione.appendChild(lista);
    }
    parti.push(`Cosa significa ciascuna dicitura. ${parlatoDiciture.join(" ")}`);
  }

  return { nodo: sezione, parlato: parti.join(" ") };
}

/**
 * Aggiunge avvertenza fissa, pulsante Ascolta e pulsante AIFA (solo se configurato).
 * @param {HTMLElement} scheda
 * @param {object | null} guida
 * @param {string} testoDaLeggere
 */
function aggiungiChiusura(scheda, guida, testoDaLeggere) {
  const avvertenza = document.createElement("p");
  avvertenza.className = "avvertenza-fissa";
  avvertenza.append(creaIcona("info"), TESTI_OBBLIGATORI.modulo3Avvertenza);
  scheda.appendChild(avvertenza);

  const azioni = document.createElement("div");
  azioni.className = "azioni-esito";
  azioni.appendChild(creaPulsanteAscolta(() => testoDaLeggere));

  const urlAifa = urlBancaDatiValido(guida?.url_banca_dati_aifa);
  if (urlAifa) {
    const link = document.createElement("a");
    link.className = "btn btn-azione";
    link.href = urlAifa;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent =
      "Leggi il foglietto illustrativo sulla banca dati ufficiale AIFA (apre in una nuova scheda)";
    azioni.appendChild(link);
  }

  scheda.appendChild(azioni);
}

/**
 * Mostra la scheda finale del Modulo 3 e la legge (se la voce è attiva).
 * @param {{ stato: "ok" | "attenzione" | "info", icona: string, titolo: string, testo: string, dettagli?: string }} esito
 * @param {object | null} guida
 * @param {HTMLElement} areaRisultati
 * @param {"ok" | "avviso" | "info"} tipoSuono
 */
function mostraEsitoConfezione(esito, guida, areaRisultati, tipoSuono) {
  const scheda = creaSchedaEsito(esito);
  const parti = [`${esito.titolo}.`, esito.testo];
  if (esito.dettagli) {
    parti.push(esito.dettagli);
  }

  if (guida) {
    const sezioneGuida = creaSezioneGuida(guida);
    scheda.appendChild(sezioneGuida.nodo);
    parti.push(sezioneGuida.parlato);
  }
  parti.push(TESTI_OBBLIGATORI.modulo3Avvertenza);

  const loSapevi = creaSchedaLoSapevi("confezione");
  if (loSapevi) {
    parti.push(loSapevi.parlato);
  }

  const testoDaLeggere = parti.join(" ");
  aggiungiChiusura(scheda, guida, testoDaLeggere);
  if (loSapevi) {
    scheda.appendChild(loSapevi.nodo);
  }
  mostraRisultatoAccessibile(areaRisultati, scheda);

  impostaUltimoEsito(testoDaLeggere);
  riproduciSuonoAvviso(tipoSuono);
  leggiTesto(testoDaLeggere);
}

/**
 * Apre la guida alla confezione senza foto.
 * @param {HTMLElement} areaRisultati
 */
export async function apriGuidaConfezione(areaRisultati) {
  await caricaLoSapevi();
  let guida = null;
  try {
    guida = await caricaGuida();
  } catch {
    guida = null;
  }
  mostraEsitoConfezione(
    {
      stato: "info",
      icona: "📦",
      titolo: "Integratore o farmaco?",
      testo: guida
        ? "Ti mostriamo dove guardare sulla confezione e cosa significano le diciture. Non identifichiamo il prodotto."
        : "Non riusciamo a caricare la guida. Chiedi al farmacista come leggere la confezione."
    },
    guida,
    areaRisultati,
    "info"
  );
}

/**
 * Avvia il percorso guidato sulla confezione a partire da una foto.
 * Non identifica il prodotto e non mostra il testo letto: cerca solo le diciture del JSON.
 * @param {File} fileFoto
 * @param {HTMLElement} areaRisultati
 */
export async function avviaAnalisiConfezione(fileFoto, areaRisultati) {
  await caricaLoSapevi();
  let guida;
  try {
    guida = await caricaGuida();
  } catch {
    apriGuidaConfezione(areaRisultati);
    return;
  }

  const diciture = dicitureUtilizzabili(guida.diciture);

  // Nessuna dicitura con fonte: non ha senso leggere la foto, mostriamo solo la guida
  if (diciture.length === 0) {
    mostraEsitoConfezione(
      {
        stato: "info",
        icona: "📦",
        titolo: "Riconoscimento delle diciture in verifica",
        testo:
          "Il riconoscimento delle diciture è in verifica sulle fonti ufficiali. La foto non è stata letta. Intanto puoi seguire la guida."
      },
      guida,
      areaRisultati,
      "info"
    );
    return;
  }

  let trovate = [];
  try {
    const testoLetto = await eseguiOcrLocale(fileFoto, areaRisultati, {
      oggetto: "della foto della confezione"
    });
    trovate = trovaDicitureNelTesto(testoLetto, diciture);
    // Il testo letto non viene mostrato né conservato: esce di scope qui.
  } catch {
    mostraEsitoConfezione(
      {
        stato: "attenzione",
        icona: "⚠️",
        titolo: "Impossibile leggere la foto",
        testo:
          "La lettura della foto non è riuscita. Puoi seguire la guida qui sotto oppure chiedere al farmacista."
      },
      guida,
      areaRisultati,
      "avviso"
    );
    return;
  }

  if (trovate.length === 0) {
    mostraEsitoConfezione(
      {
        stato: "info",
        icona: "🔎",
        titolo: "Nessuna dicitura riconosciuta",
        testo:
          "Non abbiamo trovato le diciture che conosciamo. Prova con una foto più nitida e ben illuminata, oppure segui la guida."
      },
      guida,
      areaRisultati,
      "info"
    );
    return;
  }

  const elenco = trovate.map((d) => `«${d.testo}»`).join(", ");
  const significati = trovate
    .map((d) => `${d.testo}: ${d.significato} Fonte: ${d.fonte}.`)
    .join(" ");
  mostraEsitoConfezione(
    {
      stato: "info",
      icona: "🔎",
      titolo: trovate.length === 1 ? "Dicitura trovata" : `${trovate.length} diciture trovate`,
      testo:
        trovate.length === 1
          ? `Abbiamo trovato la dicitura: ${elenco}.`
          : `Abbiamo trovato le diciture: ${elenco}.`,
      dettagli: significati
    },
    guida,
    areaRisultati,
    "info"
  );
}
