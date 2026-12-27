export type Manifest = {
  ship: string;
  crates: { label: string; kilos: number }[];
  sealed?: boolean;
};
export type Reading = { ok: true; manifest: Manifest } | { ok: false; problems: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCrate = (v: unknown): v is Manifest['crates'][number] =>
  isRecord(v) && typeof v.label === 'string' && v.label !== '' && typeof v.kilos === 'number' && Number.isFinite(v.kilos) && v.kilos > 0;
const isManifest = (v: Record<string, unknown>): v is Manifest =>
  typeof v.ship === 'string' && v.ship !== '' && Array.isArray(v.crates) && v.crates.every(isCrate) && (v.sealed === undefined || typeof v.sealed === 'boolean');

export function readManifest(text: string): Reading {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, problems: ['text: this is not JSON'] }; }
  if (!isRecord(data)) return { ok: false, problems: ['manifest: must be an object'] };
  if (typeof data.ship !== 'string' || !data.ship) return { ok: false, problems: ['ship: must be a text'] };
  if (!Array.isArray(data.crates)) return { ok: false, problems: ['crates: must be a list'] };
  const at = data.crates.findIndex(c => !isCrate(c));
  if (at >= 0) return { ok: false, problems: [`crates[${at}].kilos: is wrong`] };
  return isManifest(data) ? { ok: true, manifest: data } : { ok: false, problems: ['sealed: must be true or false'] };
}
