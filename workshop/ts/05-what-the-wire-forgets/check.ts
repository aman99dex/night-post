import { same } from './kit.ts';
import { fill, overTheWire } from './task.ts';

same(overTheWire({ name: 'Tern', came: new Date(0), ring() {}, stops: [{ at: new Date(0) }] }),
  { name: 'Tern', came: '1970-01-01T00:00:00.000Z', stops: [{ at: '1970-01-01T00:00:00.000Z' }] }, 'overTheWire(...)');
same(fill('/ships/:ship/crates/:crate', { ship: 'Low Tern', crate: '7' }), '/ships/Low%20Tern/crates/7', "fill('/ships/:ship/crates/:crate', { ship: 'Low Tern', crate: '7' })");
same(fill('/ships', {}), '/ships', "fill('/ships', {})");
