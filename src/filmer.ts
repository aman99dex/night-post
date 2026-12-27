import { film } from './sim/film.ts';
import { byId } from './sim/nights.ts';
self.onmessage = (e: MessageEvent) => { const { night, code, lib } = e.data; try { self.postMessage(film(byId(night)!, code, lib)) } catch (x) { self.postMessage({ why: (x as Error).message }) } };
