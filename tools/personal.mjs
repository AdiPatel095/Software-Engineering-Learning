#!/usr/bin/env node
// The personal overlay: a folder outside the repository whose files replace, or add to, the files of the same
// relative path in the checkout (`engine/content/baseline.ts`, `web/src/games/sixty/index.ts`,
// `tests/fixtures/curriculum.json`, ...). The public repository ships neutral sample content; one learner's own
// content lives only in their overlay.
//
// Where it is: `$SEL_PERSONAL` when set (`off` turns the overlay off), else `$SEL_DATA/personal`, else
// `~/.local/share/SEL/personal` (`~/Library/Application Support/SEL/personal` on a Mac). The server finds it
// the same way (src/config.rs `personal_dir`). When the folder does not exist, everything uses the checkout.
//
// With an overlay, the build and the TypeScript checks run on a merged copy of the tree in target/personal/
// (the checkout's engine/, web/, tests/, tools/ and config, then every overlay file on top), so relative imports
// work as they do in the checkout.
//
//   node tools/personal.mjs dir                 the overlay folder, or nothing
//   node tools/personal.mjs stage               write the merged tree; prints its path (the checkout without one)
//   node tools/personal.mjs run [--public] CMD  run a shell command in the merged tree (or the checkout)
//   node tools/personal.mjs fixtures            rewrite tests/fixtures/*.json (in the overlay when there is one)
//   node tools/personal.mjs files               list the overlay's files: which replace a public file, which add one
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const STAGE = join(ROOT, 'target', 'personal');
/** What of the checkout the merged tree is made from. */
const TREE = ['engine', 'web', 'tests', 'tools', 'package.json', 'tsconfig.json', 'tsconfig.test.json', 'tsconfig.sw.json'];

export function personalDir(env = process.env) {
  const set = env.SEL_PERSONAL;
  if (set !== undefined && set !== '') {
    if (['off', 'none', '0', 'false'].includes(set.toLowerCase())) return null;
    return isDir(set) ? resolve(set) : null;
  }
  const data = env.SEL_DATA || (platform() === 'darwin' ? join(homedir(), 'Library', 'Application Support', 'SEL') : join(homedir(), '.local', 'share', 'SEL'));
  const dir = join(data, 'personal');
  return isDir(dir) ? dir : null;
}

function isDir(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/** Every file under `dir`, relative to it, skipping dot-folders. */
function filesUnder(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) filesUnder(p, base, out);
    else out.push(relative(base, p));
  }
  return out.sort();
}

/** Writes the merged tree and returns its root, or the checkout when there is no overlay. */
export function stage(overlay = personalDir()) {
  if (!overlay) return ROOT;
  rmSync(STAGE, { recursive: true, force: true });
  mkdirSync(STAGE, { recursive: true });
  for (const p of TREE) cpSync(join(ROOT, p), join(STAGE, p), { recursive: true });
  for (const f of filesUnder(overlay)) {
    const to = join(STAGE, f);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(overlay, f), to);
  }
  if (existsSync(join(ROOT, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(STAGE, 'node_modules'), 'dir');
  writeFound(STAGE);
  return STAGE;
}

/** web/src/games/found.ts for the merged tree, as build.rs `write_found` writes it: the overlay may add games. */
function writeFound(root) {
  const games = join(root, 'web', 'src', 'games');
  const ids = readdirSync(games, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(games, e.name, 'index.ts')))
    .map((e) => e.name)
    .sort();
  const s = [
    '// Every game folder that has an index.ts, written by build.rs from the folders under web/src/games (so a new',
    '// game needs no registration). Do not edit: `cargo build` rewrites it, and tests/web/games/registry.test.ts checks it.',
    "import type { GameDef } from './types.ts';",
    '',
    'export const FOUND: Record<string, () => Promise<{ default: GameDef }>> = {',
    ...ids.map((id) => `  './${id}/index.ts': () => import('./${id}/index.ts'),`),
    '};',
    '',
  ].join('\n');
  const path = join(games, 'found.ts');
  if (readFileSync(path, 'utf8') !== s) writeFileSync(path, s);
}

function run(command, cwd) {
  const r = spawnSync(command, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, PATH: `${join(ROOT, 'node_modules', '.bin')}:${process.env.PATH}` } });
  return r.status ?? 1;
}

if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  const overlay = personalDir();
  switch (cmd) {
    case 'dir':
      if (overlay) console.log(overlay);
      break;
    case 'stage':
      console.log(stage(overlay));
      break;
    case 'run': {
      const pub = args[0] === '--public';
      const rest = pub ? args.slice(1) : args;
      const where = pub ? ROOT : stage(overlay);
      if (!pub) console.error(overlay ? `personal overlay: ${overlay} (merged tree ${where})` : 'no personal overlay: public content');
      process.exit(run(rest.join(' '), where));
      break;
    }
    case 'fixtures': {
      const where = stage(overlay);
      const status = run('node tools/fixtures.ts', where);
      if (status) process.exit(status);
      if (overlay) {
        mkdirSync(join(overlay, 'tests', 'fixtures'), { recursive: true });
        for (const f of ['curriculum.json', 'events.json', 'rebuild.json']) cpSync(join(where, 'tests', 'fixtures', f), join(overlay, 'tests', 'fixtures', f));
        console.log(`copied into ${join(overlay, 'tests', 'fixtures')}`);
      }
      break;
    }
    case 'files':
      if (!overlay) {
        console.log('no personal overlay');
        break;
      }
      for (const f of filesUnder(overlay)) console.log(`${existsSync(join(ROOT, f)) ? 'replaces' : 'adds    '} ${f}`);
      break;
    default:
      console.error('usage: node tools/personal.mjs dir | stage | run [--public] <command> | fixtures | files');
      process.exit(2);
  }
}
