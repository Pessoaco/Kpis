/* IALINK · abre os painéis sem sinal (v1, 07/12/2026) — por @pessoaco
   Com internet: sempre busca a versão nova. Sem internet: usa a última cópia da página.
   NÃO guarda dados dos painéis aqui (isso é o sessao.js, só com "Manter conectado"). */
const CAIXA = 'pv-paginas';
const GUARDAR = u => u.origin === self.location.origin || /(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if(e.request.method !== 'GET' || !GUARDAR(u)) return;
  e.respondWith((async () => {
    const c = await caches.open(CAIXA);
    try {
      const r = await fetch(e.request);
      if(r.ok || r.type === 'opaque') c.put(e.request, r.clone()).catch(() => {});
      return r;
    } catch(erro){
      const g = await c.match(e.request) || await c.match(e.request, {ignoreSearch: true});
      if(g) return g;
      throw erro;
    }
  })());
});
