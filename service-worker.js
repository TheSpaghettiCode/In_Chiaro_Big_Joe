// Service worker di IN_CHIARO: uso offline delle schermate e dei dati JSON.
// Privacy: un link condiviso arriva come parametro dell'indirizzo (share_target). Quelle aperture vengono
// servite dalla cache, così il link condiviso non raggiunge mai il server che ospita l'app.

const VERSIONE = "in-chiaro-v4";
const CACHE_APP = `${VERSIONE}-app`;
const CACHE_ESTERNA = `${VERSIONE}-librerie`;

// File dell'app salvati all'installazione (percorsi relativi alla cartella del service worker)
const FILE_APP = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/stile.css",
  "js/app.js",
  "js/avvisi.js",
  "js/comandi-vocali.js",
  "js/config.js",
  "js/confezione.js",
  "js/dominio.js",
  "js/icone.js",
  "js/leggi-annuncio.js",
  "js/lo-sapevi.js",
  "js/ocr.js",
  "js/pwa.js",
  "js/verifica-sito.js",
  "js/voce.js",
  "data/abbreviatori.json",
  "data/domande-annuncio.json",
  "data/elenco-demo.json",
  "data/elenco-ufficiale.json",
  "data/guida-confezione.json",
  "data/lo-sapevi.json",
  "data/segnali.json",
  "icone/icona-192.png",
  "icone/icona-512.png",
  "icone/apple-touch-icon.png",
  "icone/favicon-32.png",
  "icone/logo.svg"
];

// Librerie esterne (lettore OCR e lingua italiana): salvate al primo uso per funzionare anche offline
const ORIGINI_LIBRERIE = ["https://cdn.jsdelivr.net", "https://tessdata.projectnaptha.com"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_APP)
      .then((cache) => cache.addAll(FILE_APP))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomi) =>
        Promise.all(nomi.filter((n) => !n.startsWith(VERSIONE)).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

/**
 * Rete prima, cache se offline: chi sviluppa vede sempre la versione aggiornata.
 * @param {Request} richiesta
 */
async function retePoiCache(richiesta) {
  const cache = await caches.open(CACHE_APP);
  try {
    // "no-cache": chiede sempre al server se il file è cambiato (risposta 304 leggera se non lo è).
    // Le navigazioni non accettano opzioni, ma il browser le ricontrolla già da solo.
    const risposta =
      richiesta.mode === "navigate" ? await fetch(richiesta) : await fetch(richiesta, { cache: "no-cache" });
    if (risposta.ok) {
      cache.put(richiesta, risposta.clone());
    }
    return risposta;
  } catch {
    const salvata = await cache.match(richiesta, { ignoreSearch: true });
    return salvata || Response.error();
  }
}

/**
 * Cache prima per le librerie esterne (versioni fissate, non cambiano).
 * @param {Request} richiesta
 */
async function cachePoiRete(richiesta) {
  const cache = await caches.open(CACHE_ESTERNA);
  const salvata = await cache.match(richiesta);
  if (salvata) {
    return salvata;
  }
  const risposta = await fetch(richiesta);
  if (risposta.ok) {
    cache.put(richiesta, risposta.clone());
  }
  return risposta;
}

self.addEventListener("fetch", (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== "GET") {
    return;
  }
  const url = new URL(richiesta.url);

  if (url.origin === self.location.origin) {
    // Apertura della pagina principale con parametri (link condiviso): pagina dalla cache,
    // così il link non esce dal dispositivo
    const radice = new URL(self.registration.scope).pathname;
    const ePaginaPrincipale = url.pathname === radice || url.pathname === `${radice}index.html`;
    if (richiesta.mode === "navigate" && url.search && ePaginaPrincipale) {
      evento.respondWith(
        caches
          .open(CACHE_APP)
          .then((cache) => cache.match("index.html"))
          .then((pagina) => pagina || fetch(new URL("./", self.location.href)))
      );
      return;
    }
    evento.respondWith(retePoiCache(richiesta));
    return;
  }

  if (ORIGINI_LIBRERIE.includes(url.origin)) {
    evento.respondWith(cachePoiRete(richiesta));
  }
});
