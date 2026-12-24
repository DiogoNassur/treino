// Ao publicar qualquer mudança no app, aumente este número: é isso que faz o
// celular baixar a versão nova. O que você editou no treino não passa por aqui.
const VERSAO = 4;

const CACHE = `treino-v${VERSAO}`;
const ARQUIVOS = [
  './', 'index.html', 'style.css', 'treino.js', 'figuras.js', 'guia.js', 'app.js',
  'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png',
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // cache: 'reload' ignora o cache HTTP, para nunca misturar arquivos de versões diferentes.
  e.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  // O prefixo importa: no GitHub Pages, todos os seus projetos dividem a mesma origem.
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('treino-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async (c) =>
    (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
