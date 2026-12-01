// Scheda "Lo sapevi?": dopo ogni esito, un segnale da ricordare con la sua fonte ufficiale.
// La rotazione resta solo in memoria: nulla viene salvato sul dispositivo.
import { creaIcona } from "./icone.js";

let vociCaricate = [];
let promessaCaricamento = null;
const contatoriPerEsito = new Map();

/**
 * Indica se una voce è completa (testo e fonte, senza segnaposto).
 * @param {{ testo?: string, fonte?: string }} voce
 */
function voceValida(voce) {
  const ok = (v) => typeof v === "string" && v.trim() && !v.includes("TODO_FONTE");
  return Boolean(voce) && ok(voce.testo) && ok(voce.fonte);
}

/**
 * Carica lo-sapevi.json una sola volta (da chiamare all'avvio dell'app).
 * @returns {Promise<void>}
 */
export function caricaLoSapevi() {
  if (!promessaCaricamento) {
    promessaCaricamento = fetch("data/lo-sapevi.json")
      .then((r) => (r.ok ? r.json() : { voci: [] }))
      .then((dati) => impostaVociLoSapevi(dati?.voci))
      .catch(() => impostaVociLoSapevi([]));
  }
  return promessaCaricamento;
}

/**
 * Imposta le voci disponibili (usata anche dai test).
 * @param {unknown} voci
 */
export function impostaVociLoSapevi(voci) {
  vociCaricate = Array.isArray(voci) ? voci.filter(voceValida) : [];
  contatoriPerEsito.clear();
}

/**
 * Sceglie a rotazione una voce coerente con l'esito. Se nessuna voce è legata all'esito, ruota su tutte.
 * @param {string} esito es. "presente", "non_presente", "segnali", "confezione"
 * @returns {{ id: string, testo: string, fonte: string, url_fonte?: string } | null}
 */
export function scegliLoSapevi(esito) {
  if (vociCaricate.length === 0) {
    return null;
  }
  const coerenti = vociCaricate.filter((v) => Array.isArray(v.esiti) && v.esiti.includes(esito));
  const candidate = coerenti.length > 0 ? coerenti : vociCaricate;
  const chiave = coerenti.length > 0 ? esito : "*";
  const indice = contatoriPerEsito.get(chiave) || 0;
  contatoriPerEsito.set(chiave, indice + 1);
  return candidate[indice % candidate.length];
}

/**
 * Restituisce l'URL della fonte solo se è un indirizzo https.
 * @param {unknown} valore
 */
function urlFonteSicuro(valore) {
  try {
    const url = new URL(String(valore));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * Crea la scheda "Lo sapevi?" per l'esito indicato.
 * @param {string} esito
 * @returns {{ nodo: HTMLElement, parlato: string } | null} null se non ci sono voci con fonte
 */
export function creaSchedaLoSapevi(esito) {
  const voce = scegliLoSapevi(esito);
  if (!voce) {
    return null;
  }

  const scheda = document.createElement("aside");
  scheda.className = "lo-sapevi";
  scheda.setAttribute("aria-label", "Lo sapevi?");

  const titolo = document.createElement("h3");
  titolo.append(creaIcona("lampadina"), "Lo sapevi?");

  const testo = document.createElement("p");
  testo.className = "testo-esito";
  testo.textContent = voce.testo;

  const fonte = document.createElement("p");
  fonte.className = "fonte-guida";
  const url = urlFonteSicuro(voce.url_fonte);
  if (url) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `Fonte: ${voce.fonte} (apre in una nuova scheda)`;
    fonte.appendChild(link);
  } else {
    fonte.textContent = `Fonte: ${voce.fonte}`;
  }

  scheda.append(titolo, testo, fonte);
  return { nodo: scheda, parlato: `Lo sapevi? ${voce.testo} Fonte: ${voce.fonte}.` };
}
