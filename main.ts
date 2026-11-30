// Emberwild — hand-in program for the make.fun survival-game bounty.
//
// Copies game/ and screenshots/ from this repository into the output directory
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Run locally as:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it in a fresh container with /output mounted read-write and
// the repository read-only, so this program only ever clears the *contents*
// of the output directory, never the directory itself.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: text capped at 160 KiB; at most 4 screenshots of at
// most 256 KiB each; game/ at most 993 entries and 48 MiB, paths at most 1000
// bytes. Anything over one of those is a refusal, not a silent truncation.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function emptyDirContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function handIn(): void {
  emptyDirContents(outDir);
  for (const name of ['game', 'screenshots']) {
    const from = join(repoRoot, name);
    if (!existsSync(from)) throw new Error(`hand-in: missing ${name}/ in the repository`);
    cpSync(from, join(outDir, name), { recursive: true });
  }
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, dossierCaps));
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
