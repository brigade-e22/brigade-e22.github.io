/* Brigade E22 · service worker (V2.5-bêta8) · application conçue par Mohamed Idhamou
   - page et icônes : réseau d'abord (mises à jour immédiates), copie locale si hors connexion ;
   - bibliothèques et polices (CDN) : copie locale d'abord ;
   - Supabase (données, photos, connexion) : JAMAIS mis en cache. */
const V = 'brigade-e22-v2.5-10'; /* construire.py : « test » retiré en production */
const COEUR = ['./', './index.html', './manifest.webmanifest', './icones/icone-192.png', './icones/icone-512.png', './icones/logo.png'];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
// beta2 : bibliothèques PDF gardées dès l'installation (PDF possible en mode avion) ; un échec du CDN ne bloque pas l'installation
const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(COEUR).then(() => Promise.allSettled(LIBS.map(u => c.add(u))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (/supabase\.co$/.test(u.hostname)) return;
  if (CDN.test(r.url)) {
    e.respondWith(caches.open(V).then(c => c.match(r).then(m => m || fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r, x.clone()); return x; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // bêta3 : toujours revalider auprès du serveur (nouvelle version ou retour arrière visibles au prochain chargement)
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(x => { if (x.ok) { const y = x.clone(); caches.open(V).then(c => c.put(r, y)); } return x; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
});
