export type Manifest = {
  ship: string;
  crates: { label: string; kilos: number }[];
  sealed?: boolean;
};
export type Reading = { ok: true; manifest: Manifest } | { ok: false; problems: string[] };

/** Reads the manifest that a ship has sent. Nobody knows what is really in the text. */
export function readManifest(text: string): Reading {
  const manifest: Manifest = JSON.parse(text);
  return { ok: true, manifest };
}
