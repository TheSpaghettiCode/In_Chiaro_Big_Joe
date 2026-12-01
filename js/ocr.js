// OCR locale condiviso (Tesseract.js eseguito nel browser): l'immagine non lascia mai il dispositivo
import { mostraRisultatoAccessibile } from "./avvisi.js";
import { impostaConIcona } from "./icone.js";

const URL_TESSERACT_CDN =
  "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";

let promessaTesseract = null;

/**
 * Carica Tesseract.js nel browser on-demand (elaborazione interamente locale in WASM).
 */
export function caricaTesseract() {
  if (window.Tesseract) {
    return Promise.resolve(window.Tesseract);
  }
  if (promessaTesseract) {
    return promessaTesseract;
  }

  promessaTesseract = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = URL_TESSERACT_CDN;
    script.async = true;
    script.onload = () => {
      if (window.Tesseract) {
        resolve(window.Tesseract);
      } else {
        reject(new Error("Libreria OCR non inizializzata."));
      }
    };
    script.onerror = () => {
      promessaTesseract = null;
      reject(new Error("Impossibile caricare il lettore OCR nel browser."));
    };
    document.head.appendChild(script);
  });

  return promessaTesseract;
}

/**
 * Normalizza una stringa in minuscolo, senza accenti e con spazi compattati.
 * @param {string} testo
 * @returns {string}
 */
export function normalizzaTesto(testo) {
  return String(testo || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Traduce gli stati tecnici di Tesseract in messaggi semplici in italiano.
 * @param {{ status?: string, progress?: number }} info
 * @returns {{ testo: string, percentuale: number }}
 */
function descriviAvanzamentoOcr(info) {
  const perc = Math.round((info?.progress || 0) * 100);
  const stato = info?.status || "";
  if (stato.includes("loading tesseract core")) {
    return { testo: "Avvio lettore locale sul dispositivo…", percentuale: 15 };
  }
  if (stato.includes("initializing")) {
    return { testo: "Preparazione motore OCR in corso…", percentuale: 30 };
  }
  if (stato.includes("loading language")) {
    return { testo: "Caricamento lingua italiana…", percentuale: 45 };
  }
  if (stato.includes("recognizing text")) {
    return {
      testo: `Lettura del testo dall'immagine in corso: ${perc}%`,
      percentuale: Math.max(50, perc)
    };
  }
  return { testo: "Elaborazione locale in corso…", percentuale: perc };
}

/**
 * Esegue l'OCR di un file immagine sul dispositivo mostrando una barra accessibile.
 * @param {File} file
 * @param {HTMLElement} areaRisultati
 * @param {{ oggetto?: string }} [opzioni] oggetto: cosa si sta leggendo, es. "dello screenshot"
 * @returns {Promise<string>}
 */
export async function eseguiOcrLocale(file, areaRisultati, { oggetto = "dello screenshot" } = {}) {
  const schedaAttesa = document.createElement("article");
  schedaAttesa.className = "scheda-esito stato-info";

  const titolo = document.createElement("h2");
  titolo.className = "titolo-esito";
  titolo.setAttribute("data-titolo-risultato", "true");
  impostaConIcona(titolo, "attesa", `Lettura ${oggetto} in corso`);

  const descr = document.createElement("p");
  descr.className = "testo-esito";
  descr.textContent =
    "L'immagine viene letta solo sul tuo dispositivo e non viene inviata a server esterni.";

  const barra = document.createElement("progress");
  barra.className = "barra-avanzamento";
  barra.max = 100;
  barra.value = 5;
  barra.setAttribute("aria-label", `Avanzamento lettura ${oggetto}`);

  const statoLive = document.createElement("p");
  statoLive.className = "dettagli-esito";
  statoLive.setAttribute("role", "status");
  statoLive.setAttribute("aria-live", "polite");
  statoLive.textContent = "Caricamento lettore OCR…";

  schedaAttesa.append(titolo, descr, barra, statoLive);
  mostraRisultatoAccessibile(areaRisultati, schedaAttesa);

  const Tesseract = await caricaTesseract();
  const risultato = await Tesseract.recognize(file, "ita", {
    logger: (info) => {
      const { testo, percentuale } = descriviAvanzamentoOcr(info);
      barra.value = percentuale;
      statoLive.textContent = testo;
    }
  });

  return (risultato?.data?.text || "").trim();
}
