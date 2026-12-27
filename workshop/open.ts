// `npm start`: starts Night Post on this computer and opens it in the browser. If it is already running, it only opens it.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createServer } from 'vite';

const port = Number(process.env.PORT) || 4477, URL_ = `http://localhost:${port}/`, root = path.dirname(import.meta.dirname);
const up = () => fetch(URL_ + 'api/workshop').then(r => r.ok && /json/.test(r.headers.get('content-type') ?? ''), () => false);
function show() {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', URL_]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [URL_]];
  spawn(cmd as string, args as string[], { stdio: 'ignore', windowsHide: true }).on('error', () => { });
}

if (await up()) console.log(`Night Post is already running at ${URL_}`);
else try {
  await (await createServer({ root, server: { port, strictPort: true }, logLevel: 'error' })).listen();
  console.log(`Night Post is running at ${URL_}\nKeep this window open while you play. Close it to stop.`);
} catch (e) {
  console.error(`Night Post could not start: ${(e as Error).message}`);
  process.exit(1);
}
if (!process.env.NIGHT_POST_QUIET) show();
