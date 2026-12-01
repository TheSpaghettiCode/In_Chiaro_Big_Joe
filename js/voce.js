// Gestione riconoscimento e sintesi vocale tramite Web Speech API
import { leggiPreferenze } from "./config.js";
import { impostaConIcona } from "./icone.js";

let ultimoTestoEsito = "";
let pulsanteAttivo = null;
// Tipo della lettura in corso: "esito" (esiti, avvisi, conferme) oppure "etichetta" (pulsante sotto il mouse)
let tipoLetturaCorrente = null;
let timerAvvioLettura = null;

/**
 * Restituisce il costruttore SpeechRecognition se disponibile nel browser.
 * @returns {typeof SpeechRecognition | null}
 */
export function ottieniCostruttoreRiconoscimento() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Indica se il riconoscimento vocale è disponibile nel browser corrente.
 * @returns {boolean}
 */
export function riconoscimentoDisponibile() {
  return ottieniCostruttoreRiconoscimento() !== null;
}

/**
 * Indica se la sintesi vocale è disponibile nel browser corrente.
 * @returns {boolean}
 */
export function sintesiDisponibile() {
  return "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

/**
 * Memorizza il testo dell'ultimo esito mostrato per il comando vocale "ripeti".
 * @param {string} testo
 */
export function impostaUltimoEsito(testo) {
  ultimoTestoEsito = String(testo || "").trim();
}

/**
 * Restituisce il testo memorizzato dell'ultimo esito.
 * @returns {string}
 */
export function ottieniUltimoEsito() {
  return ultimoTestoEsito;
}

/**
 * Elenco dei comandi vocali: ogni comando ha un'azione, un valore facoltativo e le frasi che lo attivano.
 * Le frasi sono già normalizzate (minuscolo, senza accenti e punteggiatura).
 */
export const COMANDI_VOCALI = [
  { azione: "aiuto", frasi: ["aiuto", "comandi", "quali comandi", "cosa posso dire", "elenco comandi"] },
  { azione: "verifica_sito", frasi: ["verifica un sito", "verifica sito", "verifica il sito"] },
  { azione: "verifica", frasi: ["verifica", "controlla", "invia", "conferma"] },
  { azione: "leggi_annuncio", frasi: ["leggi un annuncio", "leggi annuncio", "leggi l annuncio"] },
  { azione: "carica_screenshot", frasi: ["carica screenshot", "carica uno screenshot", "carica lo screenshot", "screenshot"] },
  { azione: "scatta_foto", frasi: ["scatta foto", "scatta una foto", "scatta la foto", "fotografa", "foto"] },
  {
    azione: "confezione",
    frasi: ["confezione", "leggi la confezione", "integratore o farmaco", "guida", "apri la guida", "guida alla confezione"]
  },
  { azione: "incolla", frasi: ["incolla", "incolla link", "incolla il link"] },
  { azione: "cancella", frasi: ["cancella", "svuota", "cancella tutto", "svuota la barra"] },
  { azione: "dimensione_testo", valore: "normale", frasi: ["testo normale", "testo piccolo"] },
  { azione: "dimensione_testo", valore: "grande", frasi: ["testo grande", "ingrandisci", "ingrandisci il testo"] },
  { azione: "dimensione_testo", valore: "molto-grande", frasi: ["testo molto grande", "testo grandissimo"] },
  { azione: "suoni", valore: true, frasi: ["attiva suoni", "attiva i suoni", "suoni attivi", "accendi i suoni"] },
  { azione: "suoni", valore: false, frasi: ["disattiva suoni", "disattiva i suoni", "suoni disattivi", "spegni i suoni", "togli i suoni"] },
  {
    azione: "lettura_automatica",
    valore: true,
    frasi: ["attiva lettura automatica", "attiva la lettura automatica", "leggi automaticamente"]
  },
  {
    azione: "lettura_automatica",
    valore: false,
    frasi: ["disattiva lettura automatica", "disattiva la lettura automatica"]
  },
  { azione: "velocita", valore: "lenta", frasi: ["voce lenta", "parla piu lentamente", "piu lento", "piu lenta"] },
  { azione: "velocita", valore: "normale", frasi: ["voce normale", "velocita normale", "parla normale"] },
  { azione: "ripeti", frasi: ["ripeti", "ripeti esito", "ascolta", "leggi esito", "leggi il risultato", "leggi l esito"] },
  { azione: "ferma", frasi: ["ferma", "stop", "basta", "silenzio", "ferma la lettura"] },
  { azione: "rispondi", valore: "si", frasi: ["si", "rispondi si"] },
  { azione: "rispondi", valore: "no", frasi: ["no", "rispondi no"] },
  { azione: "rispondi", valore: "non_so", frasi: ["non so", "rispondi non so", "non lo so"] },
  { azione: "scelta", valore: "link", frasi: ["e un link", "link", "un link"] },
  { azione: "scelta", valore: "annuncio", frasi: ["e un annuncio", "annuncio", "un annuncio"] },
  {
    azione: "apri_ministero",
    frasi: ["ministero", "sito del ministero", "verifica sul sito del ministero", "apri il sito del ministero"]
  },
  { azione: "apri_aifa", frasi: ["foglietto illustrativo", "banca dati aifa", "aifa", "apri il foglietto"] },
  { azione: "torna_su", frasi: ["torna su", "inizio", "torna all inizio", "vai alla barra"] }
];

/**
 * Normalizza una frase per il confronto dei comandi vocali.
 * @param {string} frase
 * @returns {string}
 */
export function normalizzaComando(frase) {
  return String(frase || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,;:!?'"()’«»]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Interpreta una frase riconosciuta dal microfono rispetto ai comandi vocali supportati.
 * "verifica un sito <indirizzo>" restituisce anche il resto della frase.
 * @param {string} trascritto
 * @returns {{ tipo: "comando", azione: string, valore?: unknown, resto?: string } | { tipo: "testo", testo: string }}
 */
export function interpretaComandoVocale(trascritto) {
  const norm = normalizzaComando(trascritto);

  for (const comando of COMANDI_VOCALI) {
    if (comando.frasi.includes(norm)) {
      const risultato = { tipo: "comando", azione: comando.azione };
      if ("valore" in comando) {
        risultato.valore = comando.valore;
      }
      if (comando.azione === "verifica_sito") {
        risultato.resto = "";
      }
      return risultato;
    }
  }

  // "verifica un sito <indirizzo>": il resto viene preso dalla frase originale
  for (const prefisso of ["verifica un sito ", "verifica il sito ", "verifica sito "]) {
    if (norm.startsWith(prefisso)) {
      const parole = prefisso.trim().split(" ").length;
      const resto = String(trascritto).trim().split(/\s+/).slice(parole).join(" ");
      return { tipo: "comando", azione: "verifica_sito", resto };
    }
  }

  return { tipo: "testo", testo: String(trascritto || "").trim() };
}

/**
 * Converte un indirizzo dettato a voce in forma scritta ("sito punto test" → "sito.test").
 * @param {string} dettato
 * @returns {string}
 */
export function indirizzoDaDettato(dettato) {
  return String(dettato || "")
    .trim()
    .replace(/\s+punto\s+/gi, ".")
    .replace(/\s+trattino\s+/gi, "-");
}

/**
 * Ripristina lo stato visivo e ARIA dell'eventuale pulsante "Ascolta" attivo.
 */
function ripristinaPulsanteAttivo() {
  if (pulsanteAttivo) {
    pulsanteAttivo.setAttribute("aria-pressed", "false");
    impostaConIcona(pulsanteAttivo, "altoparlante", "Ascolta");
    pulsanteAttivo = null;
  }
}

/**
 * Legge un testo ad alta voce in italiano tramite Web Speech API.
 * Se forzato è false, legge solo quando voceAutomatica è attiva.
 * @param {string} testo
 * @param {{ forzato?: boolean, onFine?: () => void, tipo?: "esito" | "etichetta" }} opzioni
 */
export function leggiTesto(testo, { forzato = false, onFine, tipo = "esito" } = {}) {
  const pulito = String(testo || "").trim();
  if (!pulito || !sintesiDisponibile()) {
    onFine?.();
    return false;
  }

  const preferenze = leggiPreferenze();
  if (!forzato && !preferenze.voceAutomatica) {
    onFine?.();
    return false;
  }

  try {
    // Chrome a volte ignora speak() chiamato subito dopo cancel(): in quel caso aspettiamo un attimo
    const eraOccupata = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    window.speechSynthesis.cancel();
    clearTimeout(timerAvvioLettura);
    ripristinaPulsanteAttivo();

    const pronuncia = new window.SpeechSynthesisUtterance(pulito);
    pronuncia.lang = "it-IT";
    pronuncia.rate = preferenze.velocitaVoce === "lenta" ? 0.8 : 1.0;

    const voci = window.speechSynthesis.getVoices();
    const voceItaliana = voci.find((v) => v.lang && v.lang.toLowerCase().startsWith("it"));
    if (voceItaliana) {
      pronuncia.voice = voceItaliana;
    }

    const chiudi = () => {
      if (tipoLetturaCorrente === tipo) {
        tipoLetturaCorrente = null;
      }
      ripristinaPulsanteAttivo();
      onFine?.();
    };
    pronuncia.onend = chiudi;
    pronuncia.onerror = chiudi;

    tipoLetturaCorrente = tipo;
    if (eraOccupata) {
      timerAvvioLettura = setTimeout(() => window.speechSynthesis.speak(pronuncia), 80);
    } else {
      window.speechSynthesis.speak(pronuncia);
    }
    return true;
  } catch {
    ripristinaPulsanteAttivo();
    onFine?.();
    return false;
  }
}

/**
 * Interrompe eventuali letture vocali in corso.
 */
export function fermaLettura() {
  clearTimeout(timerAvvioLettura);
  tipoLetturaCorrente = null;
  ripristinaPulsanteAttivo();
  if (sintesiDisponibile()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignora eventuali errori della sintesi
    }
  }
}

/**
 * Ripete l'ultimo esito memorizzato, se presente.
 * @returns {boolean}
 */
export function ripetiUltimoEsito() {
  if (!ultimoTestoEsito) {
    return false;
  }
  return leggiTesto(ultimoTestoEsito, { forzato: true });
}

/**
 * Crea un pulsante accessibile "Ascolta" associato al testo dell'esito.
 * @param {() => string} ottieniTesto
 * @returns {HTMLButtonElement}
 */
export function creaPulsanteAscolta(ottieniTesto) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-azione btn-ascolta";
  btn.setAttribute("aria-pressed", "false");
  impostaConIcona(btn, "altoparlante", "Ascolta");

  if (!sintesiDisponibile()) {
    btn.disabled = true;
    impostaConIcona(btn, "altoparlante", "Ascolta (non disponibile)");
    return btn;
  }

  btn.addEventListener("click", () => {
    const staLeggendoQuesto = pulsanteAttivo === btn;
    if (staLeggendoQuesto) {
      fermaLettura();
      return;
    }

    const testo = ottieniTesto();
    if (!testo) {
      return;
    }

    const avviato = leggiTesto(testo, { forzato: true });
    if (avviato) {
      pulsanteAttivo = btn;
      btn.setAttribute("aria-pressed", "true");
      impostaConIcona(btn, "stop", "Ferma ascolto");
    }
  });

  return btn;
}

/**
 * Ricava un'etichetta vocale pulita da un pulsante o link interattivo.
 * @param {HTMLElement | null} elemento
 * @returns {string}
 */
export function estraiEtichettaControllo(elemento) {
  if (!(elemento instanceof HTMLElement)) {
    return "";
  }
  const grezzo = elemento.getAttribute("aria-label") || elemento.textContent || "";
  return grezzo
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Attiva la lettura vocale dei pulsanti al passaggio del mouse quando i suoni sono attivi.
 * Non interrompe la lettura di un esito, di un avviso o di una conferma vocale.
 * I browser permettono di parlare solo dopo la prima interazione con la pagina (clic, tocco o tasto):
 * prima di allora viene chiamato onServeInterazione una sola volta.
 * @param {Document | HTMLElement} radice
 * @param {{ onServeInterazione?: () => void }} [opzioni]
 */
export function attivaLetturaPulsantiAlPassaggio(radice = document, { onServeInterazione } = {}) {
  const SELETTORE = "button, a.btn, a[href], summary";
  let ultimoControllo = null;
  let timerPassaggio = null;
  let avvisoMostrato = false;

  radice.addEventListener("mouseover", (evento) => {
    const target = evento.target;
    if (!(target instanceof Element)) {
      return;
    }

    const controllo = target.closest(SELETTORE);
    if (!(controllo instanceof HTMLElement) || controllo === ultimoControllo) {
      return;
    }
    ultimoControllo = controllo;
    clearTimeout(timerPassaggio);

    const { suoniAttivi } = leggiPreferenze();
    if (!suoniAttivi || !sintesiDisponibile()) {
      return;
    }

    const interagito = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (!interagito) {
      if (!avvisoMostrato) {
        avvisoMostrato = true;
        onServeInterazione?.();
      }
      return;
    }

    // Piccola attesa: passando velocemente sopra molti pulsanti si legge solo l'ultimo
    timerPassaggio = setTimeout(() => {
      if (ultimoControllo !== controllo) {
        return;
      }
      const occupata = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (occupata && tipoLetturaCorrente === "esito") {
        return;
      }
      const etichetta = estraiEtichettaControllo(controllo);
      if (etichetta) {
        leggiTesto(etichetta, { forzato: true, tipo: "etichetta" });
      }
    }, 150);
  });

  radice.addEventListener("mouseout", (evento) => {
    if (!ultimoControllo) {
      return;
    }
    const correlato = evento.relatedTarget;
    if (!(correlato instanceof Node) || !ultimoControllo.contains(correlato)) {
      ultimoControllo = null;
      clearTimeout(timerPassaggio);
    }
  });
}

/**
 * Avvia un ascolto vocale singolo in italiano.
 * @param {{ onRisultato: (testo: string) => void, onErrore: (messaggio: string) => void, onFine: () => void }} handlers
 */
export function avviaAscoltoSingolo({ onRisultato, onErrore, onFine }) {
  const Costruttore = ottieniCostruttoreRiconoscimento();
  if (!Costruttore) {
    onErrore("Il controllo vocale non è disponibile in questo browser.");
    onFine();
    return null;
  }

  const riconoscimento = new Costruttore();
  riconoscimento.lang = "it-IT";
  riconoscimento.interimResults = false;
  riconoscimento.maxAlternatives = 1;

  riconoscimento.onresult = (evento) => {
    const trascritto = evento.results?.[0]?.[0]?.transcript?.trim() || "";
    if (trascritto) {
      onRisultato(trascritto);
    } else {
      onErrore("Nessuna parola riconosciuta. Riprova.");
    }
  };

  riconoscimento.onerror = () => {
    onErrore("Non è stato possibile usare il microfono.");
  };

  riconoscimento.onend = () => {
    onFine();
  };

  riconoscimento.start();
  return riconoscimento;
}
