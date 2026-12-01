// Funzioni PWA: service worker, link ricevuti dal tasto "Condividi", suggerimento per iPhone
import { estraiPrimoUrl } from "./dominio.js";

/**
 * Registra il service worker per l'uso offline (solo se il browser lo supporta).
 */
export function registraServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // Senza service worker l'app funziona lo stesso, solo non offline
    });
  });
}

/**
 * Legge il contenuto condiviso con l'app (share_target del manifest) dai parametri dell'indirizzo.
 * Alcune app mettono il link in "link", altre dentro il testo o il titolo.
 * @param {string} ricerca es. location.search
 * @returns {string} il testo da verificare (con il link), oppure "" se non c'è un link
 */
export function leggiCondivisione(ricerca) {
  const parametri = new URLSearchParams(ricerca || "");
  for (const nome of ["link", "testo", "titolo"]) {
    const valore = (parametri.get(nome) || "").trim();
    if (valore && estraiPrimoUrl(valore)) {
      return valore;
    }
  }
  return "";
}

/**
 * Toglie i parametri dall'indirizzo, così il link condiviso non resta visibile né viene riletto.
 */
export function pulisciIndirizzo() {
  try {
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  } catch {
    // Ignora: non è essenziale
  }
}

/**
 * Indica se il dispositivo è un iPhone o iPad (dove share_target non è supportato).
 * @param {Navigator} [nav]
 * @returns {boolean}
 */
export function eDispositivoIos(nav = navigator) {
  const ua = nav.userAgent || "";
  // iPad recenti si presentano come Mac con schermo touch (ma mai con un user agent Android)
  const ipadDesktop =
    nav.platform === "MacIntel" && nav.maxTouchPoints > 1 && /Macintosh/.test(ua) && !/Android/.test(ua);
  return /iPhone|iPad|iPod/.test(ua) || ipadDesktop;
}
