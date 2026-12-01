// Punto di ingresso e instradamento della barra unica di IN_CHIARO
import { MODALITA, TESTI_OBBLIGATORI, leggiPreferenze, salvaPreferenze } from "./config.js";
import { contieneUrl } from "./dominio.js";
import {
  attivaLetturaPulsantiAlPassaggio,
  avviaAscoltoSingolo,
  fermaLettura,
  riconoscimentoDisponibile
} from "./voce.js";
import { creaEsecutoreComandi } from "./comandi-vocali.js";
import { eDispositivoIos, leggiCondivisione, pulisciIndirizzo, registraServiceWorker } from "./pwa.js";
import { caricaLoSapevi } from "./lo-sapevi.js";
import { inserisciIcone } from "./icone.js";
import { avviaVerificaSito } from "./verifica-sito.js";
import { avviaLeggiAnnuncio } from "./leggi-annuncio.js";
import { apriGuidaConfezione, avviaAnalisiConfezione } from "./confezione.js";

const elementi = {
  bannerDemo: document.getElementById("banner-demo"),
  testoBannerDemo: document.getElementById("testo-banner-demo"),
  testoPieDiPagina: document.getElementById("testo-pie-di-pagina"),
  pulsantiDimensione: document.querySelectorAll(".btn-dimensione"),
  btnSuoni: document.getElementById("btn-suoni"),
  btnVoceAuto: document.getElementById("btn-voce-auto"),
  btnVelocitaVoce: document.getElementById("btn-velocita-voce"),
  moduloBarra: document.getElementById("modulo-barra"),
  inputPrincipale: document.getElementById("input-principale"),
  btnIncolla: document.getElementById("btn-incolla"),
  btnScreenshot: document.getElementById("btn-screenshot"),
  btnFoto: document.getElementById("btn-foto"),
  btnParla: document.getElementById("btn-parla"),
  btnGuidaConfezione: document.getElementById("btn-guida-confezione"),
  hintComandiVocali: document.getElementById("hint-comandi-vocali"),
  inputScreenshot: document.getElementById("input-screenshot"),
  inputFoto: document.getElementById("input-foto"),
  statoBarra: document.getElementById("stato-barra"),
  pannelloAmbiguo: document.getElementById("pannello-ambiguo"),
  titoloAmbiguo: document.getElementById("titolo-ambiguo"),
  btnSceltaLink: document.getElementById("btn-scelta-link"),
  btnSceltaAnnuncio: document.getElementById("btn-scelta-annuncio"),
  areaRisultati: document.getElementById("area-risultati")
};

let testoInAttesaDiScelta = "";

/**
 * Applica la dimensione testo scelta e aggiorna lo stato dei pulsanti.
 * @param {"normale" | "grande" | "molto-grande"} dimensione
 */
function applicaDimensioneTesto(dimensione) {
  const valida = ["normale", "grande", "molto-grande"].includes(dimensione)
    ? dimensione
    : "normale";

  document.documentElement.setAttribute("data-dimensione", valida);
  elementi.pulsantiDimensione.forEach((btn) => {
    const attivo = btn.getAttribute("data-dimensione") === valida;
    btn.setAttribute("aria-pressed", String(attivo));
  });
}

/**
 * Aggiorna il messaggio informativo sotto la barra.
 * @param {string} messaggio
 */
function impostaStatoBarra(messaggio) {
  elementi.statoBarra.textContent = messaggio;
}

/**
 * Nasconde il pannello di disambiguazione.
 */
function nascondiPannelloAmbiguo() {
  elementi.pannelloAmbiguo.hidden = true;
  testoInAttesaDiScelta = "";
}

/**
 * Instrada un testo inserito dall'utente verso il modulo corretto.
 * Se il testo non contiene un URL, chiede all'utente se è un link o un annuncio.
 * @param {string} testoGrezzo
 */
function instradaTesto(testoGrezzo) {
  const testo = testoGrezzo.trim();
  if (!testo) {
    nascondiPannelloAmbiguo();
    impostaStatoBarra("Inserisci un link o un testo prima di continuare.");
    elementi.inputPrincipale.focus();
    return;
  }

  impostaStatoBarra("");

  if (contieneUrl(testo)) {
    nascondiPannelloAmbiguo();
    avviaVerificaSito(testo, elementi.areaRisultati);
    return;
  }

  // Input ambiguo: chiedi con due pulsanti grandi
  testoInAttesaDiScelta = testo;
  elementi.areaRisultati.replaceChildren();
  elementi.pannelloAmbiguo.hidden = false;
  elementi.titoloAmbiguo.focus();
}

/**
 * Inizializza banner demo, piè di pagina, preferenze e controlli della barra.
 */
function inizializza() {
  elementi.testoPieDiPagina.textContent = TESTI_OBBLIGATORI.pieDiPagina;
  inserisciIcone(document);
  registraServiceWorker();
  caricaLoSapevi();

  // Il piè di pagina resta sempre visibile: lo spazio di scorrimento in fondo segue la sua altezza,
  // così un elemento con il focus non finisce mai nascosto sotto di esso (WCAG 2.4.11)
  const pieDiPagina = document.querySelector(".pie-di-pagina");
  if (pieDiPagina && "ResizeObserver" in window) {
    new ResizeObserver(() => {
      document.documentElement.style.scrollPaddingBottom = `${pieDiPagina.offsetHeight + 16}px`;
    }).observe(pieDiPagina);
  }

  // Su iPhone il tasto Condividi non può aprire l'app: suggerisci di copiare e incollare
  if (eDispositivoIos()) {
    document.getElementById("suggerimento-ios").hidden = false;
  }

  if (MODALITA === "demo") {
    elementi.testoBannerDemo.textContent = TESTI_OBBLIGATORI.bannerDemo;
    elementi.bannerDemo.hidden = false;
  } else {
    elementi.bannerDemo.hidden = true;
  }

  // Preferenze dimensione testo
  const preferenze = leggiPreferenze();
  applicaDimensioneTesto(preferenze.dimensioneTesto);

  elementi.pulsantiDimensione.forEach((btn) => {
    btn.addEventListener("click", () => {
      const scelta = btn.getAttribute("data-dimensione") || "normale";
      applicaDimensioneTesto(scelta);
      salvaPreferenze({ dimensioneTesto: scelta });
    });
  });

  // Preferenze suoni, lettura automatica e velocità voce (sempre indicate a testo)
  function aggiornaPulsantiAudioVoce(pref) {
    elementi.btnSuoni.setAttribute("aria-pressed", String(pref.suoniAttivi));
    elementi.btnSuoni.textContent = pref.suoniAttivi
      ? "Suoni: Attivi"
      : "Suoni: Disattivi";

    elementi.btnVoceAuto.setAttribute("aria-pressed", String(pref.voceAutomatica));
    elementi.btnVoceAuto.textContent = pref.voceAutomatica
      ? "Leggi automaticamente gli esiti: Attiva"
      : "Leggi automaticamente gli esiti: Disattiva";

    const eLenta = pref.velocitaVoce === "lenta";
    elementi.btnVelocitaVoce.setAttribute("aria-pressed", String(eLenta));
    elementi.btnVelocitaVoce.textContent = eLenta
      ? "Velocità voce: Lenta"
      : "Velocità voce: Normale";
  }

  aggiornaPulsantiAudioVoce(preferenze);

  elementi.btnSuoni.addEventListener("click", () => {
    const attuali = leggiPreferenze();
    const nuove = salvaPreferenze({ suoniAttivi: !attuali.suoniAttivi });
    if (!nuove.suoniAttivi) {
      fermaLettura();
    }
    aggiornaPulsantiAudioVoce(nuove);
  });

  attivaLetturaPulsantiAlPassaggio(document, {
    onServeInterazione: () => {
      impostaStatoBarra(
        "Per sentire i nomi dei pulsanti, fai prima un clic o premi un tasto in un punto qualsiasi della pagina."
      );
    }
  });

  elementi.btnVoceAuto.addEventListener("click", () => {
    const attuali = leggiPreferenze();
    const nuove = salvaPreferenze({ voceAutomatica: !attuali.voceAutomatica });
    if (!nuove.voceAutomatica) {
      fermaLettura();
    }
    aggiornaPulsantiAudioVoce(nuove);
  });

  elementi.btnVelocitaVoce.addEventListener("click", () => {
    const attuali = leggiPreferenze();
    const nuovaVelocita = attuali.velocitaVoce === "lenta" ? "normale" : "lenta";
    const nuove = salvaPreferenze({ velocitaVoce: nuovaVelocita });
    aggiornaPulsantiAudioVoce(nuove);
  });

  // Mostra il pulsante microfono e i comandi vocali solo se SpeechRecognition è disponibile
  if (riconoscimentoDisponibile()) {
    elementi.btnParla.hidden = false;
    elementi.hintComandiVocali.hidden = false;
    const eseguiComando = creaEsecutoreComandi({
      elementi,
      instradaTesto,
      impostaStatoBarra,
      nascondiPannelloAmbiguo
    });
    elementi.btnParla.addEventListener("click", () => {
      fermaLettura();
      impostaStatoBarra("Ascolto in corso: parla ora. Di' aiuto per sentire i comandi.");
      elementi.btnParla.disabled = true;
      avviaAscoltoSingolo({
        onRisultato: (testo) => {
          eseguiComando(testo);
        },
        onErrore: (messaggio) => {
          impostaStatoBarra(messaggio);
        },
        onFine: () => {
          elementi.btnParla.disabled = false;
        }
      });
    });
  } else {
    elementi.btnParla.remove();
    elementi.hintComandiVocali.remove();
  }

  // Invio dalla barra unica
  elementi.moduloBarra.addEventListener("submit", (evento) => {
    evento.preventDefault();
    instradaTesto(elementi.inputPrincipale.value);
  });

  // Azione 1: Incolla link
  elementi.btnIncolla.addEventListener("click", async () => {
    nascondiPannelloAmbiguo();
    if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
      try {
        const testoAppunti = await navigator.clipboard.readText();
        if (testoAppunti && testoAppunti.trim()) {
          elementi.inputPrincipale.value = testoAppunti.trim();
          instradaTesto(testoAppunti);
          return;
        }
        impostaStatoBarra("Gli appunti sono vuoti. Scrivi o incolla il link nel campo.");
      } catch {
        impostaStatoBarra("Incolla il link nel campo di testo con Ctrl+V o tieni premuto.");
      }
    } else {
      impostaStatoBarra("Incolla il link nel campo di testo con Ctrl+V o tieni premuto.");
    }
    elementi.inputPrincipale.focus();
  });

  // Azione 2: Carica screenshot -> Modulo 2
  elementi.btnScreenshot.addEventListener("click", () => {
    nascondiPannelloAmbiguo();
    elementi.inputScreenshot.click();
  });

  elementi.inputScreenshot.addEventListener("change", () => {
    const file = elementi.inputScreenshot.files?.[0];
    elementi.inputScreenshot.value = "";
    if (!file) {
      return;
    }
    impostaStatoBarra("");
    avviaLeggiAnnuncio({ tipo: "immagine", file }, elementi.areaRisultati);
  });

  // Azione 3: Scatta foto -> Modulo 3
  elementi.btnFoto.addEventListener("click", () => {
    nascondiPannelloAmbiguo();
    elementi.inputFoto.click();
  });

  elementi.inputFoto.addEventListener("change", () => {
    const file = elementi.inputFoto.files?.[0];
    elementi.inputFoto.value = "";
    if (!file) {
      return;
    }
    impostaStatoBarra("");
    avviaAnalisiConfezione(file, elementi.areaRisultati);
  });

  // Guida alla confezione senza foto -> Modulo 3
  elementi.btnGuidaConfezione.addEventListener("click", () => {
    nascondiPannelloAmbiguo();
    impostaStatoBarra("");
    apriGuidaConfezione(elementi.areaRisultati);
  });

  // Scelte di disambiguazione
  elementi.btnSceltaLink.addEventListener("click", () => {
    const testo = testoInAttesaDiScelta || elementi.inputPrincipale.value;
    nascondiPannelloAmbiguo();
    avviaVerificaSito(testo, elementi.areaRisultati);
  });

  elementi.btnSceltaAnnuncio.addEventListener("click", () => {
    const testo = testoInAttesaDiScelta || elementi.inputPrincipale.value;
    nascondiPannelloAmbiguo();
    avviaLeggiAnnuncio({ tipo: "testo", testo }, elementi.areaRisultati);
  });
}

inizializza();

// Link ricevuto dal tasto "Condividi" (share_target): apre direttamente il Modulo 1
const condiviso = leggiCondivisione(window.location.search);
pulisciIndirizzo();
if (condiviso) {
  elementi.inputPrincipale.value = condiviso;
  avviaVerificaSito(condiviso, elementi.areaRisultati);
}
