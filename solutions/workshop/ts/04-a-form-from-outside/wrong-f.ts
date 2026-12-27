export type Manifest = {
  ship: string;
  crates: { label: string; kilos: number }[];
  sealed?: boolean;
};
export type Reading = { ok: true; manifest: Manifest } | { ok: false; problems: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the manifest that a ship has sent. Nobody knows what is really in the text. */
export function readManifest(text: string): Reading {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, problems: ['text: this is not JSON'] }; }
  if (!isRecord(data)) return { ok: false, problems: ['manifest: must be an object'] };

  const problems: string[] = [];
  /** A text that is not empty. When it is something else, the problem is written down. */
  const name = (value: unknown, at: string): string => {
    if (typeof value === 'string' && value !== '') return value;
    problems.push(`${at}: must be a text that is not empty`);
    return '';
  };
  const weight = (value: unknown, at: string): number => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
    problems.push(`${at}: must be a number above 0`);
    return 0;
  };

  const manifest: Manifest = { ship: name(data.ship, 'ship'), crates: [] };
  if (Array.isArray(data.crates)) {
    data.crates.forEach((crate: unknown, i) => {
      const at = `crates[${i}]`;
      if (isRecord(crate)) manifest.crates.push({ label: name(crate.label, `${at}.label`), kilos: weight(crate.kilos, `${at}.kilos`) });
      else problems.push(`${at}: must be an object`);
    });
  } else problems.push('crates: must be a list');
  if (typeof data.sealed === 'boolean') manifest.sealed = data.sealed;
  else if (data.sealed !== undefined) problems.push('sealed: must be true or false');

  return problems.length ? { ok: false, problems } : { ok: true, manifest: { ...data, ...manifest } };
}
