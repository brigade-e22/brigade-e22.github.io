/* Brigade E22 · service worker · application conçue par Mohamed Idhamou */
const V = 'brigade-e22-v2.5-58'; /* construire.py : « test » retiré en production */
const COEUR = ['./', './index.html', './manifest.webmanifest', './manifest-prof.webmanifest', './icones/icone-180.png', './icones/icone-192.png', './icones/icone-512.png', './icones/logo.png', './icones/logo-entete.png', './icones/polices/inter.woff2', './icones/polices/dm.woff2'];
// beta2 : bibliothèques PDF gardées dès l'installation (PDF possible en mode avion) ; un échec du CDN ne bloque pas l'installation
// bêta17.2 : bibliothèques PDF servies avec l'application ; supabase et tableur restent hors cache (chargés en ligne seulement).
const LIBS = ['./libs/html2canvas.min.js', './libs/jspdf.umd.min.js'].map(path => new URL(path, self.registration.scope).href);
const scopeURL = path => new URL(path, self.registration.scope).href;
const assets = new Set(COEUR.map(scopeURL));
const version = /^(.+)-v\d+\.\d+-\d+$/;
const family = V.match(version)[1];

const expectedVersion = "2.5-b\u00eata17.20 (24/12/2026)"; // renseignée à la construction
async function installShell() {
  let shellVersion;
  const cache = await caches.open(V);
  // Un portail de connexion ou une erreur ne doit pas remplacer la copie utilisable.
  await Promise.all(COEUR.map(async path => {
    const url = scopeURL(path);
    const response = await fetch(url, {cache:'no-store', redirect:'error'});
    if (!response.ok || response.status !== 200) throw Error(path);
    if (path === './' || path === './index.html') {
      const html = await response.clone().text();
      const found = html.match(/APP_VERSION='([^']+)'/)?.[1];
      if (!found || !html.includes('dossierE22.appareil') ||
          (expectedVersion && found !== expectedVersion) ||
          (shellVersion && found !== shellVersion)) throw Error(path);
      shellVersion = found;
    } else if (path.endsWith('.webmanifest')) {
      if (!(await response.clone().json()).start_url) throw Error(path);
    } else if (/text\/html/i.test(response.headers.get('content-type'))) throw Error(path);
    await cache.put(url, response);
  }));
  await Promise.allSettled(LIBS.map(async url => {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), 5000);
    try { await cache.add(new Request(url,{signal:controller.signal,redirect:'error'})); }
    finally { clearTimeout(timer); }
  }));
}
// bêta17.17 : active dès que la copie est complète. Une page déjà ouverte n'est ni rechargée ni modifiée ;
// la prochaine ouverture montre la nouvelle version, même si un ancien onglet est resté ouvert.
self.addEventListener('install', e => e.waitUntil(installShell().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k !== V && k.match(version)?.[1] === family)
    .map(k => caches.delete(k)));
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('authorization') || r.headers.has('apikey')) return;
  const url = new URL(r.url);
  // Seules les deux entrées de navigation acceptent des paramètres (rôle, invitation).
  if (r.mode === 'navigate') url.search = '';
  url.hash = '';
  if (!assets.has(url.href) && !LIBS.includes(r.url)) return;
  if (r.url.includes('?') && ![scopeURL('./'),scopeURL('./index.html')].includes(url.href)) return;
  e.respondWith(caches.open(V).then(c => c.match(url.href)).catch(()=>null)
    .then(hit => hit || fetch(r)));
});
// bêta9 : notifications sur le téléphone (envoyées par la fonction Supabase « notifier »)
self.addEventListener('push', e => {
  // Aucun détail pédagogique sur l’écran verrouillé, y compris pour un ancien envoi.
  const body = 'Du nouveau dans Brigade E22', url = './#accueil';
  e.waitUntil(self.registration.showNotification('Brigade E22', {
    body, icon: 'icones/icone-192.png', badge: 'icones/icone-192.png',
    tag: 'e22-actualite', renotify: false, data: { url } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = new URL((e.notification.data?.url === './#export' ? './#export' : './#accueil'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    for (const c of l) if ([scopeURL('./'),scopeURL('./index.html')].includes(c.url.split('#')[0]) && 'focus' in c) return c.focus();
    return self.clients.openWindow(cible);
  }));
});
