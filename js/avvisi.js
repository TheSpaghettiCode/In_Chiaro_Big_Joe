// Gestione accessibilità dei risultati, regione aria-live e suoni di avviso
import { leggiPreferenze } from "./config.js";
import { creaIcona } from "./icone.js";

let contestoAudio = null;

/**
 * Mostra un contenuto nella regione dei risultati e sposta il focus sul titolo.
 * @param {HTMLElement} contenitore
 * @param {HTMLElement} nodoRisultato
 */
export function mostraRisultatoAccessibile(contenitore, nodoRisultato) {
  contenitore.replaceChildren(nodoRisultato);
  const titolo = contenitore.querySelector("[data-titolo-risultato]");
  if (titolo instanceof HTMLElement) {
    titolo.setAttribute("tabindex", "-1");
    titolo.focus();
  }
}

/**
 * Crea una scheda risultato accessibile con icona, colore di stato e testo.
 * @param {{ stato: "ok" | "attenzione" | "info", icona: string, titolo: string, testo: string, dettagli?: string }} opz
 * @returns {HTMLElement}
 */
export function creaSchedaEsito({ stato, icona, titolo, testo, dettagli = "" }) {
  const scheda = document.createElement("article");
  scheda.className = `scheda-esito stato-${stato}`;

  const intestazione = document.createElement("h2");
  intestazione.className = "titolo-esito";
  intestazione.setAttribute("data-titolo-risultato", "true");

  const spanIcona = creaIcona(icona, "icona icona-esito");

  const spanTitolo = document.createElement("span");
  spanTitolo.textContent = titolo;

  intestazione.append(spanIcona, spanTitolo);

  const paragrafo = document.createElement("p");
  paragrafo.className = "testo-esito";
  paragrafo.textContent = testo;

  scheda.append(intestazione, paragrafo);

  if (dettagli) {
    const extra = document.createElement("p");
    extra.className = "dettagli-esito";
    extra.textContent = dettagli;
    scheda.append(extra);
  }

  return scheda;
}

/**
 * Riproduce un breve tono di avviso con Web Audio API se i suoni sono attivi.
 * @param {"avviso" | "ok" | "info"} tipo
 */
export function riproduciSuonoAvviso(tipo = "avviso") {
  const { suoniAttivi } = leggiPreferenze();
  if (!suoniAttivi) {
    return;
  }

  const CostruttoreAudio = window.AudioContext || window.webkitAudioContext;
  if (!CostruttoreAudio) {
    return;
  }

  try {
    if (!contestoAudio) {
      contestoAudio = new CostruttoreAudio();
    }
    if (contestoAudio.state === "suspended") {
      contestoAudio.resume();
    }

    const adesso = contestoAudio.currentTime;
    const oscillatore = contestoAudio.createOscillator();
    const guadagno = contestoAudio.createGain();

    oscillatore.type = "sine";
    // ok = acuto, info = neutro, avviso = grave
    const frequenze = { ok: 587, info: 494, avviso: 440 };
    oscillatore.frequency.setValueAtTime(frequenze[tipo] || frequenze.avviso, adesso);

    guadagno.gain.setValueAtTime(0.001, adesso);
    guadagno.gain.exponentialRampToValueAtTime(0.12, adesso + 0.02);
    guadagno.gain.exponentialRampToValueAtTime(0.001, adesso + 0.2);

    oscillatore.connect(guadagno);
    guadagno.connect(contestoAudio.destination);

    oscillatore.start(adesso);
    oscillatore.stop(adesso + 0.21);
  } catch {
    // Ignora errori di riproduzione audio (es. blocco autoplay del browser)
  }
}
