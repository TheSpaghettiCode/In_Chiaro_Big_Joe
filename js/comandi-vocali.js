// Esecuzione dei comandi vocali: ogni comando usa gli stessi pulsanti e le stesse funzioni dell'interfaccia.
// Il testo dettato resta sul dispositivo: viene usato solo per scegliere il comando.
import { contieneUrl } from "./dominio.js";
import {
  estraiEtichettaControllo,
  fermaLettura,
  indirizzoDaDettato,
  interpretaComandoVocale,
  leggiTesto,
  normalizzaComando,
  ripetiUltimoEsito
} from "./voce.js";
import { avviaVerificaSito } from "./verifica-sito.js";
import { apriGuidaConfezione } from "./confezione.js";

export const TESTO_AIUTO =
  "Puoi dire: verifica un sito, seguito dall'indirizzo. Leggi un annuncio. Carica screenshot. Scatta foto. " +
  "Confezione. Incolla. Verifica. Cancella. Sì, no oppure non so per rispondere alle domande. " +
  "Testo grande, testo molto grande, testo normale. Attiva o disattiva suoni. " +
  "Attiva o disattiva lettura automatica. Voce lenta o voce normale. Ripeti. Ferma. Ministero. Torna su. " +
  "Puoi anche dire il nome di un pulsante che vedi sullo schermo.";

/**
 * Indica se un elemento è visibile e utilizzabile.
 * @param {HTMLElement} el
 */
function eVisibile(el) {
  return el instanceof HTMLElement && !el.hidden && !el.closest("[hidden]") && el.getClientRects().length > 0;
}

/**
 * Cerca un pulsante o link visibile la cui etichetta corrisponde alla frase detta.
 * @param {string} frase
 * @returns {HTMLElement | null}
 */
export function trovaControlloPerEtichetta(frase) {
  const norm = normalizzaComando(frase);
  if (!norm) {
    return null;
  }
  const controlli = [...document.querySelectorAll("button, a.btn")].filter(
    (el) => eVisibile(el) && !el.disabled
  );
  // Prima la corrispondenza esatta, poi un'etichetta che inizia con la frase (almeno due parole)
  const esatto = controlli.find((el) => normalizzaComando(estraiEtichettaControllo(el)) === norm);
  if (esatto) {
    return esatto;
  }
  if (norm.split(" ").length >= 2) {
    return (
      controlli.find((el) => normalizzaComando(estraiEtichettaControllo(el)).startsWith(norm)) || null
    );
  }
  return null;
}

/**
 * Crea l'esecutore dei comandi vocali collegato agli elementi della pagina.
 * @param {{
 *   elementi: Record<string, HTMLElement>,
 *   instradaTesto: (testo: string) => void,
 *   impostaStatoBarra: (messaggio: string) => void,
 *   nascondiPannelloAmbiguo: () => void
 * }} contesto
 * @returns {(trascritto: string) => void}
 */
export function creaEsecutoreComandi({ elementi, instradaTesto, impostaStatoBarra, nascondiPannelloAmbiguo }) {
  /** Mostra e legge sempre la conferma: chi usa la voce deve sentire cosa è successo. */
  function conferma(messaggio) {
    impostaStatoBarra(messaggio);
    leggiTesto(messaggio, { forzato: true });
  }

  /** Porta un pulsante di preferenza allo stato voluto (aria-pressed) e conferma. */
  function impostaInterruttore(pulsante, attivo, messaggio) {
    if ((pulsante.getAttribute("aria-pressed") === "true") !== attivo) {
      pulsante.click();
    }
    conferma(messaggio);
  }

  /** Apre un selettore di file; se il browser lo blocca, porta il focus sul pulsante. */
  function apriSelettore(inputFile, pulsante, messaggio) {
    nascondiPannelloAmbiguo();
    try {
      inputFile.click();
    } catch {
      // Alcuni browser aprono la scelta del file solo dopo un clic diretto
    }
    pulsante.focus();
    conferma(`${messaggio} Se la finestra non si apre, premi il pulsante ${estraiEtichettaControllo(pulsante)}.`);
  }

  /** Apre un link presente nei risultati (es. Ministero, AIFA). */
  function apriLink(filtro, nome) {
    const link = [...elementi.areaRisultati.querySelectorAll("a[href]")].find(filtro);
    if (!link) {
      conferma(`Il collegamento ${nome} compare dopo una verifica.`);
      return;
    }
    link.focus();
    link.click();
    conferma(`Apro ${nome} in una nuova scheda. Se non si apre, premi Invio.`);
  }

  /** Risponde alla prima domanda guidata senza risposta. */
  function rispondi(codice) {
    const etichette = { si: "si", no: "no", non_so: "non so" };
    const domande = [...elementi.areaRisultati.querySelectorAll(".domanda-guidata")];
    if (domande.length === 0) {
      conferma("Non ci sono domande a cui rispondere. Prima leggi un annuncio.");
      return;
    }
    const daRispondere = domande.find(
      (d) => !d.querySelector('.btn-risposta[aria-pressed="true"]')
    );
    if (!daRispondere) {
      conferma("Hai già risposto a tutte le domande. Di' ripeti per ascoltare l'esito.");
      return;
    }
    const pulsante = [...daRispondere.querySelectorAll(".btn-risposta")].find(
      (b) => normalizzaComando(b.textContent) === etichette[codice]
    );
    pulsante?.click();
    pulsante?.focus();

    const prossima = domande.find((d) => !d.querySelector('.btn-risposta[aria-pressed="true"]'));
    const domandaTesto = prossima?.querySelector("legend")?.textContent || "";
    const nota = daRispondere.querySelector(".nota-risposta");
    const testoNota = nota && !nota.hidden ? nota.textContent.replace(/^[^\p{L}]+/u, "") : "";
    const seguito = domandaTesto
      ? `Prossima domanda: ${domandaTesto}`
      : "Hai risposto a tutte le domande. Di' ripeti per ascoltare l'esito.";
    conferma(`Risposta registrata: ${etichette[codice]}. ${testoNota} ${seguito}`.replace(/\s+/g, " "));
  }

  return function esegui(trascritto) {
    const comando = interpretaComandoVocale(trascritto);

    if (comando.tipo === "comando") {
      switch (comando.azione) {
        case "aiuto":
          conferma(TESTO_AIUTO);
          return;
        case "verifica_sito": {
          // "Verifica un sito nella barra" è anche il nome di un pulsante: il pulsante ha la precedenza
          const pulsanteOmonimo = comando.resto ? trovaControlloPerEtichetta(trascritto) : null;
          if (pulsanteOmonimo) {
            pulsanteOmonimo.click();
            return;
          }
          nascondiPannelloAmbiguo();
          const indirizzo = indirizzoDaDettato(comando.resto);
          if (indirizzo) {
            elementi.inputPrincipale.value = indirizzo;
            avviaVerificaSito(indirizzo, elementi.areaRisultati);
            return;
          }
          elementi.inputPrincipale.focus();
          conferma("Pronto a verificare un sito. Di' verifica un sito seguito dall'indirizzo, oppure scrivilo nella barra.");
          return;
        }
        case "verifica": {
          const testo = elementi.inputPrincipale.value.trim();
          if (!testo) {
            elementi.inputPrincipale.focus();
            conferma("La barra è vuota. Scrivi o detta un indirizzo.");
            return;
          }
          instradaTesto(testo);
          return;
        }
        case "leggi_annuncio":
        case "carica_screenshot":
          apriSelettore(elementi.inputScreenshot, elementi.btnScreenshot, "Scegli lo screenshot dell'annuncio.");
          return;
        case "scatta_foto":
          apriSelettore(elementi.inputFoto, elementi.btnFoto, "Scatta o scegli la foto della confezione.");
          return;
        case "confezione":
          nascondiPannelloAmbiguo();
          impostaStatoBarra("Comando vocale: guida alla confezione.");
          apriGuidaConfezione(elementi.areaRisultati);
          return;
        case "incolla":
          elementi.btnIncolla.click();
          return;
        case "cancella":
          nascondiPannelloAmbiguo();
          elementi.inputPrincipale.value = "";
          elementi.areaRisultati.replaceChildren();
          elementi.inputPrincipale.focus();
          conferma("Barra e risultati cancellati.");
          return;
        case "dimensione_testo": {
          const pulsante = [...elementi.pulsantiDimensione].find(
            (b) => b.getAttribute("data-dimensione") === comando.valore
          );
          pulsante?.click();
          const nomi = { normale: "normale", grande: "grande", "molto-grande": "molto grande" };
          conferma(`Testo ${nomi[comando.valore]}.`);
          return;
        }
        case "suoni":
          impostaInterruttore(elementi.btnSuoni, comando.valore, comando.valore ? "Suoni attivi." : "Suoni disattivi.");
          return;
        case "lettura_automatica":
          impostaInterruttore(
            elementi.btnVoceAuto,
            comando.valore,
            comando.valore ? "Lettura automatica degli esiti attiva." : "Lettura automatica degli esiti disattiva."
          );
          return;
        case "velocita":
          impostaInterruttore(
            elementi.btnVelocitaVoce,
            comando.valore === "lenta",
            comando.valore === "lenta" ? "Voce lenta." : "Voce a velocità normale."
          );
          return;
        case "ripeti":
          if (ripetiUltimoEsito()) {
            impostaStatoBarra("Ripeto l'ultimo esito.");
          } else {
            conferma("Nessun esito da ripetere. Di' aiuto per sentire i comandi.");
          }
          return;
        case "ferma":
          fermaLettura();
          impostaStatoBarra("Lettura fermata.");
          return;
        case "rispondi":
          rispondi(comando.valore);
          return;
        case "scelta":
          if (!elementi.pannelloAmbiguo.hidden) {
            (comando.valore === "link" ? elementi.btnSceltaLink : elementi.btnSceltaAnnuncio).click();
            return;
          }
          break; // nessuna scelta in corso: prova con le etichette dei pulsanti
        case "apri_ministero":
          apriLink((a) => a.href.includes("salute.gov.it"), "il sito del Ministero della Salute");
          return;
        case "apri_aifa":
          apriLink((a) => a.href.includes("aifa"), "la banca dati AIFA");
          return;
        case "torna_su":
          window.scrollTo({ top: 0 });
          elementi.inputPrincipale.focus();
          conferma("Sei nella barra di verifica.");
          return;
        default:
          break;
      }
    }

    // Il nome di un pulsante visibile sullo schermo lo preme
    const controllo = trovaControlloPerEtichetta(trascritto);
    if (controllo) {
      impostaStatoBarra(`Comando vocale: ${estraiEtichettaControllo(controllo)}.`);
      controllo.click();
      return;
    }

    // Un indirizzo dettato viene verificato
    const indirizzo = indirizzoDaDettato(trascritto);
    if (contieneUrl(indirizzo)) {
      nascondiPannelloAmbiguo();
      elementi.inputPrincipale.value = indirizzo;
      instradaTesto(indirizzo);
      return;
    }

    conferma(`Non ho capito il comando: ${trascritto}. Di' aiuto per sentire i comandi.`);
  };
}
