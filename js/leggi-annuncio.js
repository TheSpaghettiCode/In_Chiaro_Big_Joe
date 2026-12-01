// Modulo 2: Leggi l'annuncio (OCR locale con Tesseract.js, segnali e domande guidate)
import { TESTI_OBBLIGATORI } from "./config.js";
import {
  creaSchedaEsito,
  mostraRisultatoAccessibile,
  riproduciSuonoAvviso
} from "./avvisi.js";
import { creaPulsanteAscolta, impostaUltimoEsito, leggiTesto } from "./voce.js";
import { estraiPrimoUrl, normalizzaDominio } from "./dominio.js";
import { avviaVerificaSito } from "./verifica-sito.js";
import { caricaLoSapevi, creaSchedaLoSapevi } from "./lo-sapevi.js";
import { eseguiOcrLocale, normalizzaTesto } from "./ocr.js";
import { creaIcona, impostaConIcona } from "./icone.js";

// Riesportata per compatibilità con tests/annuncio.test.html
export { normalizzaTesto };

let cacheDatiModulo2 = null;

/**
 * Carica segnali.json e domande-annuncio.json una sola volta.
 */
async function ottieniDatiModulo2() {
  if (cacheDatiModulo2) {
    return cacheDatiModulo2;
  }

  const [respSegnali, respDomande] = await Promise.all([
    fetch("data/segnali.json"),
    fetch("data/domande-annuncio.json")
  ]);

  if (!respSegnali.ok || !respDomande.ok) {
    throw new Error("Impossibile caricare i dati per la lettura dell'annuncio.");
  }

  const datiSegnali = await respSegnali.json();
  const datiDomande = await respDomande.json();

  cacheDatiModulo2 = {
    segnali: Array.isArray(datiSegnali?.segnali) ? datiSegnali.segnali : [],
    domande: Array.isArray(datiDomande?.domande) ? datiDomande.domande : [],
    fonteDomande: datiDomande?.fonte || "AIFA, studio CAPSULE"
  };
  return cacheDatiModulo2;
}

/**
 * Costruisce la versione normalizzata del testo mantenendo il mapping verso gli indici originali.
 * @param {string} testoOriginale
 * @returns {{ normalizzato: string, inizioOrig: number[], fineOrig: number[] }}
 */
function normalizzaConMappa(testoOriginale) {
  let normalizzato = "";
  const inizioOrig = [];
  const fineOrig = [];
  let ultimoSpazio = true;

  for (let i = 0; i < testoOriginale.length; i += 1) {
    const ch = testoOriginale[i];
    if (/\s/.test(ch)) {
      if (!ultimoSpazio) {
        normalizzato += " ";
        inizioOrig.push(i);
        fineOrig.push(i + 1);
        ultimoSpazio = true;
      }
      continue;
    }

    const pulito = ch
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    for (let j = 0; j < pulito.length; j += 1) {
      normalizzato += pulito[j];
      inizioOrig.push(i);
      fineOrig.push(i + 1);
    }
    ultimoSpazio = false;
  }

  return { normalizzato, inizioOrig, fineOrig };
}

/**
 * Cerca nel testo le frasi definite in segnali.json e restituisce le occorrenze ordinate.
 * @param {string} testoOriginale
 * @param {Array<{ id: string, pattern: string[], messaggio: string, fonte: string }>} segnali
 */
export function trovaSegnaliNelTesto(testoOriginale, segnali) {
  const { normalizzato, inizioOrig, fineOrig } = normalizzaConMappa(testoOriginale);
  const candidati = [];

  for (const segnale of segnali) {
    const patterns = Array.isArray(segnale.pattern) ? segnale.pattern : [];
    for (const pat of patterns) {
      const patNorm = normalizzaTesto(pat);
      if (!patNorm) {
        continue;
      }
      const escaped = patNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "g");
      let match;
      while ((match = regex.exec(normalizzato)) !== null) {
        const startNorm = match.index;
        const endNorm = startNorm + match[0].length - 1;
        candidati.push({
          startOrig: inizioOrig[startNorm],
          endOrig: fineOrig[endNorm],
          pattern: pat,
          segnale
        });
      }
    }
  }

  candidati.sort((a, b) => a.startOrig - b.startOrig || b.endOrig - a.endOrig);

  // Evita sovrapposizioni mantenendo il primo match più lungo
  const risultati = [];
  let cursore = 0;
  for (const item of candidati) {
    if (item.startOrig >= cursore) {
      risultati.push(item);
      cursore = item.endOrig;
    }
  }
  return risultati;
}

/**
 * Crea il blocco con il testo estratto e le sole frasi trovate evidenziate.
 * @param {string} testo
 * @param {Array<{ startOrig: number, endOrig: number }>} occorrenze
 * @returns {HTMLElement}
 */
function creaBloccoTestoEvidenziato(testo, occorrenze) {
  const pre = document.createElement("div");
  pre.className = "testo-estratto";

  let pos = 0;
  for (const occ of occorrenze) {
    if (occ.startOrig > pos) {
      pre.appendChild(document.createTextNode(testo.slice(pos, occ.startOrig)));
    }

    const mark = document.createElement("mark");
    mark.className = "frase-evidenziata";

    mark.appendChild(creaIcona("attenzione", "icona icona-inline"));
    mark.appendChild(document.createTextNode(testo.slice(occ.startOrig, occ.endOrig)));
    pre.appendChild(mark);
    pos = occ.endOrig;
  }

  if (pos < testo.length) {
    pre.appendChild(document.createTextNode(testo.slice(pos)));
  }

  return pre;
}

/**
 * Renderizza il risultato dell'analisi, le segnalazioni, le domande guidate e l'esito finale.
 * @param {string} testoEstratto
 * @param {HTMLElement} areaRisultati
 */
async function mostraAnalisiAnnuncio(testoEstratto, areaRisultati) {
  const { segnali, domande, fonteDomande } = await ottieniDatiModulo2();
  const occorrenze = trovaSegnaliNelTesto(testoEstratto, segnali);

  const contenitore = document.createElement("div");
  contenitore.className = "risultato-annuncio";

  // 1. Scheda testo letto ed evidenziazioni
  const schedaTesto = document.createElement("article");
  schedaTesto.className = `scheda-esito ${
    occorrenze.length > 0 ? "stato-attenzione" : "stato-info"
  }`;

  const titolo = document.createElement("h2");
  titolo.className = "titolo-esito";
  titolo.setAttribute("data-titolo-risultato", "true");
  impostaConIcona(
    titolo,
    occorrenze.length > 0 ? "attenzione" : "documento",
    occorrenze.length > 0
      ? `Analisi dell'annuncio: ${occorrenze.length} frasi trovate nel testo`
      : "Analisi dell'annuncio completata"
  );

  schedaTesto.appendChild(titolo);

  if (!testoEstratto) {
    const vuoto = document.createElement("p");
    vuoto.className = "testo-esito";
    vuoto.textContent =
      "Non siamo riusciti a leggere testo leggibile nell'immagine. Rispondi alle domande qui sotto per orientarti.";
    schedaTesto.appendChild(vuoto);
  } else {
    const introTesto = document.createElement("p");
    introTesto.className = "dettagli-esito";
    introTesto.textContent = "Testo letto sul tuo dispositivo:";
    schedaTesto.append(introTesto, creaBloccoTestoEvidenziato(testoEstratto, occorrenze));
  }

  // Lista dettagli delle frasi trovate
  const annuncioLive = document.createElement("div");
  annuncioLive.className = "visivamente-nascosto";
  annuncioLive.setAttribute("aria-live", "polite");
  schedaTesto.appendChild(annuncioLive);

  if (occorrenze.length > 0) {
    const lista = document.createElement("ul");
    lista.className = "lista-segnali";
    const messaggiUnici = [];

    for (const occ of occorrenze) {
      const li = document.createElement("li");
      li.className = "voce-segnale";

      const frase = document.createElement("strong");
      frase.textContent = `Frase trovata: «${testoEstratto.slice(occ.startOrig, occ.endOrig)}» — `;

      const msg = document.createElement("span");
      msg.textContent = `${occ.segnale.messaggio} (Fonte: ${occ.segnale.fonte})`;

      li.append(frase, msg);
      lista.appendChild(li);
      messaggiUnici.push(occ.segnale.messaggio);
    }

    schedaTesto.appendChild(lista);
    annuncioLive.textContent = messaggiUnici.join(" ");
  }

  contenitore.appendChild(schedaTesto);

  // 2. Domande guidate
  const risposteUtente = new Map();
  const sezioneDomande = document.createElement("section");
  sezioneDomande.className = "sezione-domande";
  sezioneDomande.setAttribute("aria-labelledby", "titolo-domande-annuncio");

  const titoloDomande = document.createElement("h3");
  titoloDomande.id = "titolo-domande-annuncio";
  titoloDomande.textContent = "Controllo guidato (3 domande)";

  const notaFonteDomande = document.createElement("p");
  notaFonteDomande.className = "dettagli-esito";
  notaFonteDomande.textContent = `Fonte: ${fonteDomande}`;

  sezioneDomande.append(titoloDomande, notaFonteDomande);

  // 3. Scheda esito finale (aggiornata ad ogni risposta)
  const schedaFinale = document.createElement("article");
  schedaFinale.className = "scheda-esito";
  schedaFinale.setAttribute("aria-live", "polite");

  const titoloFinale = document.createElement("h3");
  titoloFinale.className = "titolo-esito";

  const testoFinale = document.createElement("p");
  testoFinale.className = "testo-esito";

  const azioniFinali = document.createElement("div");
  azioniFinali.className = "azioni-esito";

  const urlTrovato = estraiPrimoUrl(testoEstratto);
  const dominioTrovato = urlTrovato ? normalizzaDominio(urlTrovato) : null;

  const btnVerificaSito = document.createElement("button");
  btnVerificaSito.type = "button";
  btnVerificaSito.className = "btn btn-azione";
  if (dominioTrovato) {
    btnVerificaSito.textContent = `Verifica il sito (${dominioTrovato})`;
    btnVerificaSito.addEventListener("click", () => {
      avviaVerificaSito(urlTrovato, areaRisultati);
    });
  } else {
    btnVerificaSito.textContent = "Verifica un sito nella barra";
    btnVerificaSito.addEventListener("click", () => {
      const input = document.getElementById("input-principale");
      input?.focus();
    });
  }

  const btnAscolta = creaPulsanteAscolta(() => ottieniTestoCompletoEsito());

  // "Lo sapevi?" coerente con l'esito dell'analisi del testo
  await caricaLoSapevi();
  const loSapevi = creaSchedaLoSapevi(occorrenze.length > 0 ? "segnali" : "nessun_segnale");

  azioniFinali.append(btnAscolta, btnVerificaSito);
  schedaFinale.append(titoloFinale, testoFinale, azioniFinali);
  if (loSapevi) {
    schedaFinale.appendChild(loSapevi.nodo);
  }

  function ottieniTestoCompletoEsito() {
    const parti = [testoFinale.textContent, ...occorrenze.map((o) => o.segnale.messaggio)];
    if (loSapevi) {
      parti.push(loSapevi.parlato);
    }
    return parti.join(" ");
  }

  function aggiornaEsitoFinale({ annunciaSuonoVoce = false } = {}) {
    let rischiDomande = 0;
    for (const d of domande) {
      if (risposteUtente.get(d.id) === d.rispostaARischio) {
        rischiDomande += 1;
      }
    }

    const totale = occorrenze.length + rischiDomande;
    if (totale > 0) {
      schedaFinale.className = "scheda-esito stato-attenzione";
      impostaConIcona(titoloFinale, "attenzione", "Esito dell'analisi");
      testoFinale.textContent = TESTI_OBBLIGATORI.modulo2Segnali.replace(
        "{n}",
        String(totale)
      );
      if (annunciaSuonoVoce) {
        riproduciSuonoAvviso("avviso");
        leggiTesto(testoFinale.textContent);
      }
    } else {
      schedaFinale.className = "scheda-esito stato-info";
      impostaConIcona(titoloFinale, "info", "Esito dell'analisi");
      testoFinale.textContent = TESTI_OBBLIGATORI.modulo2NessunSegnale;
      if (annunciaSuonoVoce) {
        leggiTesto(testoFinale.textContent);
      }
    }

    impostaUltimoEsito(ottieniTestoCompletoEsito());
  }

  for (const domanda of domande) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "domanda-guidata";

    const legend = document.createElement("legend");
    legend.textContent = domanda.testo;

    const gruppo = document.createElement("div");
    gruppo.className = "gruppo-risposte";
    gruppo.setAttribute("role", "group");
    gruppo.setAttribute("aria-label", domanda.testo);

    const notaRisposta = document.createElement("p");
    notaRisposta.className = "nota-risposta";
    notaRisposta.hidden = true;

    const opzioni = [
      { codice: "si", etichetta: "Sì" },
      { codice: "no", etichetta: "No" },
      { codice: "non_so", etichetta: "Non so" }
    ];

    const bottoni = [];
    for (const opz of opzioni) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-risposta";
      btn.textContent = opz.etichetta;
      btn.setAttribute("aria-pressed", "false");

      btn.addEventListener("click", () => {
        risposteUtente.set(domanda.id, opz.codice);
        for (const altro of bottoni) {
          altro.setAttribute("aria-pressed", String(altro === btn));
        }

        if (opz.codice === domanda.rispostaARischio) {
          notaRisposta.hidden = false;
          notaRisposta.className = "nota-risposta nota-attenzione";
          impostaConIcona(notaRisposta, "attenzione", domanda.messaggio);
          riproduciSuonoAvviso("avviso");
          leggiTesto(domanda.messaggio);
        } else if (opz.codice === "non_so") {
          notaRisposta.hidden = false;
          notaRisposta.className = "nota-risposta nota-info";
          impostaConIcona(
            notaRisposta,
            "info",
            "Se non sei sicuro, verifica il sito ufficiale o chiedi al farmacista."
          );
        } else {
          notaRisposta.hidden = true;
          notaRisposta.textContent = "";
        }

        aggiornaEsitoFinale({ annunciaSuonoVoce: false });
      });

      bottoni.push(btn);
      gruppo.appendChild(btn);
    }

    fieldset.append(legend, gruppo, notaRisposta);
    sezioneDomande.appendChild(fieldset);
  }

  contenitore.append(sezioneDomande, schedaFinale);
  aggiornaEsitoFinale({ annunciaSuonoVoce: false });
  mostraRisultatoAccessibile(areaRisultati, contenitore);

  // Suono e lettura vocale automatica al termine dell'analisi iniziale
  if (occorrenze.length > 0) {
    riproduciSuonoAvviso("avviso");
  }
  leggiTesto(ottieniTestoCompletoEsito());
}

/**
 * Avvia la lettura guidata di uno screenshot o testo di annuncio.
 * @param {{ tipo: "immagine" | "testo", file?: File, testo?: string }} sorgente
 * @param {HTMLElement} areaRisultati
 */
export async function avviaLeggiAnnuncio(sorgente, areaRisultati) {
  try {
    let testoDaAnalizzare = "";
    if (sorgente.tipo === "immagine" && sorgente.file) {
      testoDaAnalizzare = await eseguiOcrLocale(sorgente.file, areaRisultati);
    } else {
      testoDaAnalizzare = String(sorgente.testo || "").trim();
    }

    await mostraAnalisiAnnuncio(testoDaAnalizzare, areaRisultati);
  } catch {
    const testoErrore =
      "La lettura automatica dell'immagine non è riuscita. Puoi incollare il testo dell'annuncio nella barra oppure chiedere consiglio al farmacista.";
    const schedaErrore = creaSchedaEsito({
      stato: "attenzione",
      icona: "⚠️",
      titolo: "Impossibile leggere lo screenshot",
      testo: testoErrore
    });
    const testoDaLeggere = `Impossibile leggere lo screenshot. ${testoErrore}`;
    const azioni = document.createElement("div");
    azioni.className = "azioni-esito";
    azioni.appendChild(creaPulsanteAscolta(() => testoDaLeggere));
    schedaErrore.appendChild(azioni);

    mostraRisultatoAccessibile(areaRisultati, schedaErrore);
    impostaUltimoEsito(testoDaLeggere);
    riproduciSuonoAvviso("avviso");
    leggiTesto(testoDaLeggere);
  }
}
