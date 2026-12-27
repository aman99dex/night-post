import { createServer, type Server } from 'node:http';
import type { Book, Crate } from './book.ts';

/** The counter of the harbour. It is not listening yet, the caller does that. */
export function createCounter(book: Book): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://counter');

    if (req.method === 'POST' && url.pathname === '/crates') {
      let text = '';
      for await (const piece of req) text += piece;
      const crate: Crate = JSON.parse(text);
      const id = await book.add(crate);
      res.writeHead(201, { 'content-type': 'application/json', location: `/crates/${id}` });
      res.end(JSON.stringify({ id, ...crate }));
      return;
    }

    const id = Number(url.pathname.split('/')[2]);
    const crate = await book.get(id);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id, ...crate }));
  });
}
