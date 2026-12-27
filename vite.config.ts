import { createHash } from 'node:crypto'; import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite'; import { handle } from './workshop/api.ts';

/** Makes the built game installable, and saves every file on first visit so it runs with no internet. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' } }, { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon-192.png' } }, { tag: 'meta', attrs: { name: 'theme-color', content: '#10243a' } },
    { tag: 'script', children: "if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js'))", injectTo: 'body' },
  ],
  generateBundle: { order: 'post', handler(_o, bundle) {
    const files = ['./', ...Object.keys(bundle).filter(f => f !== 'index.html'), ...readdirSync('public')].sort(), h = createHash('sha256').update(readFileSync('index.html')); for (const f of readdirSync('public')) h.update(readFileSync('public/' + f));
    for (const f of Object.values(bundle)) h.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
    // A new version waits until the game is closed, so an update never interrupts a night.
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const V = 'night-post-${h.digest('hex').slice(0, 12)}', F = ${JSON.stringify(files)};
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('night-post-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))) });
` });
  } },
});

/** While the game runs from its own folder, the workshop page can check code with the compilers on this computer. */
const workshop = (): Plugin => ({ name: 'workshop', apply: 'serve', configureServer(s) { s.middlewares.use('/api/workshop', (req, res) => void handle(req, res)) } });

// The player's own files change while they play. That must not reload the page.
export default defineConfig({ base: './', plugins: [offline(), workshop()], server: { watch: { ignored: ['**/workshop/**', '**/solutions/**'] } } });
