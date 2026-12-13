#!/usr/bin/env node
// Checks that every modal goes through the shared window (`@lab/window-ui`) unless it is on the list of modals left out: spec `window-ui-kit`, change `unify-window-modals`.
//
//   node scripts/check-window.mjs [--strict] [--list] [ROOT]
//
// It reads the templates and sources of `apps/*/src`, `libs/*/src` and `templates/` (not the specs, not `libs/window-ui` nor `libs/confirm-ui`, which are the two modals' own homes) and reports:
//   - a template that draws a bare `<dialog>` or uses `mat-dialog-title`, `mat-dialog-content` or `mat-dialog-actions` (kind `template`);
//   - a source that opens a component with a Material dialog (`<something>dialog.open(Component`), in a file that imports `@angular/material/dialog` (kind `opens`).
// A modal that really stays as it is (a question the person must answer: `attention`; a short one whose content always fits: `fits`) is listed in `scripts/window-attention.json` with its file or its
// component and a written REASON (`attention`, `fits` or `fullscreen`: the phone's picture viewer, which fills the screen and is driven by gestures); an entry with no reason, with another kind, or that matches nothing any more, fails the check.
// Without `--strict` the findings are warnings (exit 0); with it they fail. `--list` prints every modal found (the inventory of `docs/WINDOWS.md`).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(['node_modules', 'dist', '.angular', 'generated', 'locale']);
/** The homes of the two modals themselves. */
const HOMES = ['libs/window-ui/', 'libs/confirm-ui/'];
const KINDS = new Set(['attention', 'fits', 'fullscreen']);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Every modal the sources draw or open, as `{ kind, file, line, id }`. */
export function findModals(root) {
  const found = [];
  const files = ['apps', 'libs', 'templates'].flatMap((d) => walk(join(root, d)));
  for (const full of files) {
    const rel = relative(root, full).split('\\').join('/');
    if (HOMES.some((h) => rel.startsWith(h)) || /\.spec\.ts$/.test(rel) || !/(^|\/)src\//.test(rel) && !rel.startsWith('templates/')) continue;
    if (rel.endsWith('.html')) {
      const text = readFileSync(full, 'utf8');
      const bare = /<dialog\b/.exec(text);
      const mat = /mat-dialog-(title|content|actions)/.exec(text);
      const hit = bare ?? mat;
      if (hit) found.push({ kind: 'template', file: rel, line: lineOf(text, hit.index), id: bare ? '<dialog>' : mat[0] });
    } else if (rel.endsWith('.ts')) {
      const text = readFileSync(full, 'utf8');
      if (!/@angular\/material\/dialog/.test(text)) continue;
      const re = /\b\w*[dD]ialog\w*\s*\.open(?:<[^>()]*>)?\(\s*([A-Z]\w*)/g;
      for (let m = re.exec(text); m; m = re.exec(text)) found.push({ kind: 'opens', file: rel, line: lineOf(text, m.index), id: m[1] });
    }
  }
  return found;
}

/** The findings that are not on the list, and the problems of the list itself. */
export function checkWindows(root, allowPath = join(root, 'scripts', 'window-attention.json')) {
  const entries = existsSync(allowPath) ? (JSON.parse(readFileSync(allowPath, 'utf8')).entries ?? []) : [];
  const modals = findModals(root);
  const used = new Set();
  const findings = [];
  for (const m of modals) {
    const i = entries.findIndex((e) => (m.kind === 'template' ? e.file === m.file : e.component === m.id));
    if (i >= 0) used.add(i);
    else findings.push(m);
  }
  const problems = [];
  entries.forEach((e, i) => {
    const name = e.file ?? e.component ?? `#${i}`;
    if (!e.reason || !String(e.reason).trim()) problems.push(`the entry ${name} has no reason`);
    if (!KINDS.has(e.kind)) problems.push(`the entry ${name} has kind "${e.kind}": it must be attention, fits or fullscreen`);
    if (!used.has(i)) problems.push(`the entry ${name} matches no modal any more: remove it`);
  });
  return { modals, findings, problems };
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const rest = args.filter((a) => !a.startsWith('--'));
  const root = resolve(rest[0] ?? join(here, '..'));
  const r = checkWindows(root);
  if (args.includes('--list')) {
    for (const m of r.modals) console.log(`${m.kind}\t${m.file}:${m.line}\t${m.id}`);
    return;
  }
  for (const f of r.findings) console.log(`check-window: ${f.file}:${f.line}: ${f.kind === 'template' ? `draws ${f.id}` : `opens ${f.id} with a Material dialog`}: use @lab/window-ui, or list it in scripts/window-attention.json with its reason`);
  for (const p of r.problems) console.log(`check-window: scripts/window-attention.json: ${p}`);
  const bad = r.problems.length > 0 || (strict && r.findings.length > 0);
  if (r.findings.length === 0 && r.problems.length === 0) console.log(`check-window: every modal goes through the window or is on the list (${r.modals.length} found)`);
  else console.log(`check-window: ${r.findings.length} modal(s) outside the window${strict ? '' : ' (warning: not strict yet)'}`);
  if (bad) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
