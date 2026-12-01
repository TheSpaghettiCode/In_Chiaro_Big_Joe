// Configurazione centralizzata di IN_CHIARO

// Modalità operativa: "demo" (dati simulati .test) oppure "ufficiale"
export const MODALITA = "demo";

// Testi obbligatori definiti dalla specifica
export const TESTI_OBBLIGATORI = {
  pieDiPagina:
    "Per ogni dubbio contatta: medico, farmacista o servizi del SSN. In emergenza chiama il 112.",
  bannerDemo:
    "Modalità dimostrativa: i siti e gli annunci mostrati sono simulati.",
  modulo1Presente:
    "✅ Questo sito risulta nell'elenco ufficiale del Ministero della Salute delle farmacie autorizzate alla vendita online. Ricorda: online si possono acquistare solo farmaci senza obbligo di ricetta.",
  modulo1NonPresente:
    "⚠️ Questo sito non risulta nell'elenco ufficiale del Ministero della Salute. Prima di acquistare, verifica sul sito del Ministero o chiedi al tuo farmacista.",
  modulo1Abbreviato:
    "ℹ️ Questo è un link abbreviato: non possiamo vedere il sito di destinazione. Chiedi il link completo oppure verifica sul sito del Ministero della Salute.",
  modulo1NonValido:
    "Non riusciamo a leggere un indirizzo web. Prova a incollare il link completo, ad esempio https://www.sito.test",
  modulo2Segnali:
    "⚠️ Abbiamo trovato {n} frasi da verificare. Non significa che l'annuncio sia illecito: chiedi al tuo farmacista prima di acquistare.",
  modulo2NessunSegnale:
    "Non abbiamo trovato frasi da verificare. Questo non garantisce che l'annuncio sia sicuro: controlla anche il sito con \"Verifica il sito\".",
  modulo3Avvertenza:
    "Un integratore non è una terapia. Per ogni dubbio chiedi al medico o al farmacista."
};

// Preferenze utente (solo impostazioni di accessibilità e audio, mai contenuti)
const CHIAVE_PREFERENZE = "in_chiaro_preferenze";

export const PREFERENZE_PREDEFINITE = {
  dimensioneTesto: "normale", // "normale" | "grande" | "molto-grande"
  voceAutomatica: false,
  suoniAttivi: true,
  velocitaVoce: "normale" // "lenta" | "normale"
};

/**
 * Legge le preferenze salvate in localStorage in modo sicuro.
 * @returns {typeof PREFERENZE_PREDEFINITE}
 */
export function leggiPreferenze() {
  try {
    const grezzo = window.localStorage.getItem(CHIAVE_PREFERENZE);
    if (!grezzo) {
      return { ...PREFERENZE_PREDEFINITE };
    }
    const salvate = JSON.parse(grezzo);
    return {
      ...PREFERENZE_PREDEFINITE,
      ...(typeof salvate === "object" && salvate !== null ? salvate : {})
    };
  } catch {
    return { ...PREFERENZE_PREDEFINITE };
  }
}

/**
 * Salva una o più preferenze in localStorage in modo sicuro.
 * @param {Partial<typeof PREFERENZE_PREDEFINITE>} aggiornamento
 */
export function salvaPreferenze(aggiornamento) {
  try {
    const correnti = leggiPreferenze();
    const nuove = { ...correnti, ...aggiornamento };
    window.localStorage.setItem(CHIAVE_PREFERENZE, JSON.stringify(nuove));
    return nuove;
  } catch {
    return { ...PREFERENZE_PREDEFINITE, ...aggiornamento };
  }
}
