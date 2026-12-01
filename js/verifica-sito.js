// Modulo 1: Verifica il sito sull'elenco configurato (demo o ufficiale)
import { MODALITA, TESTI_OBBLIGATORI } from "./config.js";
import { creaInsiemeDomini, verificaDominio } from "./dominio.js";
import {
  creaSchedaEsito,
  mostraRisultatoAccessibile,
  riproduciSuonoAvviso
} from "./avvisi.js";
import { creaPulsanteAscolta, impostaUltimoEsito, leggiTesto } from "./voce.js";
import { caricaLoSapevi, creaSchedaLoSapevi } from "./lo-sapevi.js";

const URL_MINISTERO =
  "https://www.salute.gov.it/new/it/tema/farmacie/autorizzazione-alla-vendita-line/";

let cacheElenchi = null;

/**
 * Carica un file JSON locale e restituisce la lista dei domini.
 * @param {string} percorso
 * @returns {Promise<string[]>}
 */
async function caricaListaDomini(percorso) {
  const risposta = await fetch(percorso);
  if (!risposta.ok) {
    throw new Error(`Impossibile caricare ${percorso}`);
  }
  const dati = await risposta.json();
  return Array.isArray(dati?.domini) ? dati.domini : [];
}

/**
 * Carica e normalizza l'elenco siti (demo o ufficiale) e la lista abbreviatori.
 * @returns {Promise<{ elenco: Set<string>, abbreviatori: Set<string> }>}
 */
async function ottieniElenchiNormalizzati() {
  if (cacheElenchi) {
    return cacheElenchi;
  }

  const percorsoElenco =
    MODALITA === "demo" ? "data/elenco-demo.json" : "data/elenco-ufficiale.json";

  const [listaElenco, listaAbbreviatori] = await Promise.all([
    caricaListaDomini(percorsoElenco),
    caricaListaDomini("data/abbreviatori.json")
  ]);

  cacheElenchi = {
    elenco: creaInsiemeDomini(listaElenco),
    abbreviatori: creaInsiemeDomini(listaAbbreviatori)
  };
  return cacheElenchi;
}

/**
 * Aggiunge i pulsanti obbligatori e il pulsante Ascolta sotto ogni esito del Modulo 1.
 * @param {HTMLElement} scheda
 * @param {string} testoDaLeggere
 */
function aggiungiAzioniEsito(scheda, testoDaLeggere) {
  const contenitoreAzioni = document.createElement("div");
  contenitoreAzioni.className = "azioni-esito";

  const btnAscolta = creaPulsanteAscolta(() => testoDaLeggere);

  const linkMinistero = document.createElement("a");
  linkMinistero.className = "btn btn-azione";
  linkMinistero.href = URL_MINISTERO;
  linkMinistero.target = "_blank";
  linkMinistero.rel = "noopener noreferrer";
  linkMinistero.textContent = "Verifica sul sito del Ministero (apre in una nuova scheda)";

  contenitoreAzioni.append(btnAscolta, linkMinistero);
  scheda.appendChild(contenitoreAzioni);
}

/**
 * Avvia la verifica del sito inserito nella barra unica.
 * @param {string} testoInput
 * @param {HTMLElement} areaRisultati
 */
export async function avviaVerificaSito(testoInput, areaRisultati) {
  try {
    const [insiemi] = await Promise.all([ottieniElenchiNormalizzati(), caricaLoSapevi()]);
    const esito = verificaDominio(testoInput, insiemi);

    let configurazione;
    if (esito.stato === "presente") {
      configurazione = {
        stato: "ok",
        icona: "✅",
        titolo: "Sito presente nell'elenco",
        testo: TESTI_OBBLIGATORI.modulo1Presente,
        dettagli: `Dominio inserito: ${esito.dominio}`,
        tipoSuono: "ok"
      };
    } else if (esito.stato === "abbreviato") {
      configurazione = {
        stato: "info",
        icona: "ℹ️",
        titolo: "Link abbreviato rilevato",
        testo: TESTI_OBBLIGATORI.modulo1Abbreviato,
        dettagli: `Dominio inserito: ${esito.dominio}`,
        tipoSuono: "avviso"
      };
    } else if (esito.stato === "non_presente") {
      configurazione = {
        stato: "attenzione",
        icona: "⚠️",
        titolo: "Sito non presente nell'elenco",
        testo: TESTI_OBBLIGATORI.modulo1NonPresente,
        dettagli: `Dominio inserito: ${esito.dominio}`,
        tipoSuono: "avviso"
      };
    } else {
      configurazione = {
        stato: "attenzione",
        icona: "⚠️",
        titolo: "Indirizzo web non valido",
        testo: TESTI_OBBLIGATORI.modulo1NonValido,
        dettagli: "",
        tipoSuono: "avviso"
      };
    }

    const testoEsito = configurazione.dettagli
      ? `${configurazione.titolo}. ${configurazione.testo} ${configurazione.dettagli}`
      : `${configurazione.titolo}. ${configurazione.testo}`;

    // "Lo sapevi?" coerente con l'esito appena ottenuto
    const chiaveEsito = ["presente", "non_presente", "abbreviato"].includes(esito.stato)
      ? esito.stato
      : "non_valido";
    const loSapevi = creaSchedaLoSapevi(chiaveEsito);
    const testoDaLeggere = loSapevi ? `${testoEsito} ${loSapevi.parlato}` : testoEsito;

    const scheda = creaSchedaEsito(configurazione);
    aggiungiAzioniEsito(scheda, testoDaLeggere);
    if (loSapevi) {
      scheda.appendChild(loSapevi.nodo);
    }
    mostraRisultatoAccessibile(areaRisultati, scheda);

    impostaUltimoEsito(testoDaLeggere);
    riproduciSuonoAvviso(configurazione.tipoSuono);
    leggiTesto(testoDaLeggere);
  } catch {
    const testoErrore =
      "Non riusciamo a leggere l'elenco locale dei siti. Verifica sul sito del Ministero o chiedi al farmacista.";
    const schedaErrore = creaSchedaEsito({
      stato: "attenzione",
      icona: "⚠️",
      titolo: "Elenco non disponibile",
      testo: testoErrore
    });
    const testoDaLeggere = `Elenco non disponibile. ${testoErrore}`;
    aggiungiAzioniEsito(schedaErrore, testoDaLeggere);
    mostraRisultatoAccessibile(areaRisultati, schedaErrore);

    impostaUltimoEsito(testoDaLeggere);
    riproduciSuonoAvviso("avviso");
    leggiTesto(testoDaLeggere);
  }
}
