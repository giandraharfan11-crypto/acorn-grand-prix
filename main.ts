// Acorn Grand Prix — hand-in program (Node 22, standard library only).
// Copies the static game in game/ and the screenshots in screenshots/ to
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with the vendored make.fun library, exactly as the kit requires.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer: dossier text 160 KiB, at most 4 screenshots of
// 256 KiB, game/ at most 993 entries / 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('acorn-grand-prix: game/index.html is missing');
  process.exit(1);
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`acorn-grand-prix: dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`acorn-grand-prix: buildDossier refused this entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
