// Icone di IN_CHIARO: piccoli disegni SVG a tratto (24×24), sempre decorativi (aria-hidden).
// Il significato è sempre detto anche a parole: l'icona non sostituisce mai il testo.

const NS = "http://www.w3.org/2000/svg";

// Ogni icona è una lista di elementi SVG: [tag, attributi]
const DISEGNI = {
  lente: [
    ["circle", { cx: 10.5, cy: 10.5, r: 6.5 }],
    ["path", { d: "M15.5 15.5 20.5 20.5" }]
  ],
  appunti: [
    ["rect", { x: 5.5, y: 4.5, width: 13, height: 16, rx: 2 }],
    ["rect", { x: 9, y: 3, width: 6, height: 3.2, rx: 1 }],
    ["path", { d: "M9 11h6M9 14.5h4" }]
  ],
  immagine: [
    ["rect", { x: 3.5, y: 5, width: 17, height: 14, rx: 2 }],
    ["circle", { cx: 9, cy: 10, r: 1.6 }],
    ["path", { d: "M4 17.5 9.5 12.5 13 15.5 15.5 13 20 17" }]
  ],
  fotocamera: [
    ["path", { d: "M4 8.5h3l1.6-2.5h6.8l1.6 2.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z" }],
    ["circle", { cx: 12, cy: 13.5, r: 3.5 }]
  ],
  microfono: [
    ["rect", { x: 9, y: 3.5, width: 6, height: 11, rx: 3 }],
    ["path", { d: "M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" }]
  ],
  scatola: [
    ["path", { d: "M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z" }],
    ["path", { d: "M3.5 7.5 12 11.5l8.5-4M12 11.5v9" }]
  ],
  ok: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M8 12.5 11 15.5 16.5 9" }]
  ],
  attenzione: [
    ["path", { d: "M12 4.2 20.8 19.5H3.2z" }],
    ["path", { d: "M12 10v4.2" }],
    ["circle", { cx: 12, cy: 16.9, r: 0.4 }]
  ],
  info: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M12 11v5.5" }],
    ["circle", { cx: 12, cy: 7.9, r: 0.4 }]
  ],
  attesa: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M12 7.5V12l3 2" }]
  ],
  altoparlante: [
    ["path", { d: "M4.5 9.5H8L12.5 6v12L8 14.5H4.5z" }],
    ["path", { d: "M15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6" }]
  ],
  stop: [["rect", { x: 7, y: 7, width: 10, height: 10, rx: 1.5 }]],
  globo: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M3.5 12h17M12 3.5c-2.4 2.4-3.5 5.2-3.5 8.5s1.1 6.1 3.5 8.5c2.4-2.4 3.5-5.2 3.5-8.5S14.4 5.9 12 3.5z" }]
  ],
  documento: [
    ["path", { d: "M7 3.5h7l4 4v13H7z" }],
    ["path", { d: "M14 3.5v4h4M9.5 12h6M9.5 15.5h6" }]
  ],
  lampadina: [
    ["path", { d: "M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v1.1h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5z" }],
    ["path", { d: "M9.5 20.5h5" }]
  ],
  telefono: [
    ["rect", { x: 7, y: 3, width: 10, height: 18, rx: 2 }],
    ["path", { d: "M11 18h2" }]
  ],
  preferenze: [
    ["path", { d: "M4 7h9M17 7h3M4 17h3M11 17h9" }],
    ["circle", { cx: 15, cy: 7, r: 2 }],
    ["circle", { cx: 9, cy: 17, r: 2 }]
  ],
  freccia: [["path", { d: "M5 12h14M13 6l6 6-6 6" }]],
  esterno: [["path", { d: "M14 4.5h5.5V10M19.5 4.5l-8 8M18 14v5.5H4.5V6H10" }]]
};

// Corrispondenza con le icone-emoji usate nelle schede esito
const DA_EMOJI = {
  "✅": "ok",
  "⚠️": "attenzione",
  "ℹ️": "info",
  "🔎": "lente",
  "📦": "scatola",
  "📷": "fotocamera",
  "⏳": "attesa",
  "📄": "documento",
  "💡": "lampadina"
};

/**
 * Crea un'icona SVG decorativa.
 * @param {string} nome nome dell'icona oppure emoji equivalente
 * @param {string} [classe]
 * @returns {SVGSVGElement}
 */
export function creaIcona(nome, classe = "icona") {
  const chiave = DA_EMOJI[nome] || nome;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", `${classe} icona-${chiave}`);
  for (const [tag, attributi] of DISEGNI[chiave] || DISEGNI.info) {
    const el = document.createElementNS(NS, tag);
    for (const [nomeAttr, valore] of Object.entries(attributi)) {
      el.setAttribute(nomeAttr, String(valore));
    }
    svg.appendChild(el);
  }
  return svg;
}

/**
 * Riempie gli elementi <span data-icona="nome"> della pagina con l'icona corrispondente.
 * @param {ParentNode} radice
 */
export function inserisciIcone(radice = document) {
  radice.querySelectorAll("[data-icona]").forEach((segnaposto) => {
    if (!segnaposto.firstElementChild) {
      segnaposto.appendChild(creaIcona(segnaposto.getAttribute("data-icona")));
    }
  });
}

/**
 * Imposta il contenuto di un titolo o pulsante: icona + testo.
 * @param {HTMLElement} elemento
 * @param {string} icona
 * @param {string} testo
 */
export function impostaConIcona(elemento, icona, testo) {
  const span = document.createElement("span");
  span.textContent = testo;
  elemento.replaceChildren(creaIcona(icona), span);
}
