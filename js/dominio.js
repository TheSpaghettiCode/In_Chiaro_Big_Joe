// Estrazione e normalizzazione rigorosa di URL e domini

const REGEX_DOMINIO_NUDO = /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:\p{L}{2,}|xn--[a-z0-9-]+)(?::\d{1,5})?(?:\/\S*)?$/iu;
const REGEX_SCHEMA_HTTP = /^https?:\/\//i;
const REGEX_SCHEMA_GENERICO = /^[a-z][a-z\d+\-.]*:/i;

/**
 * Rimuove punteggiatura esterna accidentale da un candidato URL.
 * @param {string} candidato
 * @returns {string}
 */
function pulisciBordiUrl(candidato) {
  return candidato.replace(/^[("'«<]+/, "").replace(/[.,;:!?"')\]»>]+$/, "");
}

/**
 * Estrae il primo URL riconoscibile dal testo inserito.
 * Ignora indirizzi email e schemi diversi da http/https.
 * @param {string} testo
 * @returns {string | null}
 */
export function estraiPrimoUrl(testo) {
  if (!testo || typeof testo !== "string") {
    return null;
  }

  const parti = testo.trim().split(/\s+/);
  for (const parte of parti) {
    const candidato = pulisciBordiUrl(parte);
    if (!candidato) {
      continue;
    }

    if (REGEX_SCHEMA_HTTP.test(candidato)) {
      return candidato;
    }

    if (REGEX_SCHEMA_GENERICO.test(candidato) || candidato.includes("@")) {
      continue;
    }

    if (candidato.toLowerCase().startsWith("www.") || REGEX_DOMINIO_NUDO.test(candidato)) {
      return candidato;
    }
  }

  return null;
}

/**
 * Verifica se il testo contiene un URL riconoscibile.
 * @param {string} testo
 * @returns {boolean}
 */
export function contieneUrl(testo) {
  return normalizzaDominio(testo) !== null;
}

/**
 * Normalizza un URL o testo contenente un URL secondo le regole di Modulo 1:
 * minuscolo, senza protocollo, senza "www.", senza percorso, porta e parametri.
 * Gli IDN sono convertiti tramite l'API URL (Punycode su URL.hostname).
 * @param {string} testo
 * @returns {string | null}
 */
export function normalizzaDominio(testo) {
  const urlEstratto = estraiPrimoUrl(testo);
  if (!urlEstratto) {
    return null;
  }

  const conSchema = REGEX_SCHEMA_HTTP.test(urlEstratto)
    ? urlEstratto
    : `https://${urlEstratto}`;

  try {
    const parsed = new URL(conSchema);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }

    let host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    if (host.startsWith("www.")) {
      host = host.slice(4);
    }

    if (!host || !host.includes(".") || /\s/.test(host)) {
      return null;
    }

    return host;
  } catch {
    return null;
  }
}

/**
 * Normalizza una lista di domini creando un Set per confronti esatti.
 * @param {string[]} elenco
 * @returns {Set<string>}
 */
export function creaInsiemeDomini(elenco) {
  const insieme = new Set();
  if (!Array.isArray(elenco)) {
    return insieme;
  }
  for (const voce of elenco) {
    const normalizzato = normalizzaDominio(String(voce));
    if (normalizzato) {
      insieme.add(normalizzato);
    }
  }
  return insieme;
}

/**
 * Confronta in modo esatto il dominio normalizzato con l'elenco abbreviatori e l'elenco autorizzato.
 * @param {string} testoInput
 * @param {{ elenco: Set<string>, abbreviatori: Set<string> }} insiemi
 * @returns {{ stato: "non_valido" | "abbreviato" | "presente" | "non_presente", dominio: string | null }}
 */
export function verificaDominio(testoInput, { elenco, abbreviatori }) {
  const dominio = normalizzaDominio(testoInput);
  if (!dominio) {
    return { stato: "non_valido", dominio: null };
  }

  if (abbreviatori.has(dominio)) {
    return { stato: "abbreviato", dominio };
  }

  if (elenco.has(dominio)) {
    return { stato: "presente", dominio };
  }

  return { stato: "non_presente", dominio };
}
