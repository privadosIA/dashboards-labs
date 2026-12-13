#!/usr/bin/env node
// Checks that every deletion asks through the shared confirmation (`@lab/confirm-ui`): spec `confirm-ui-kit`, change `add-generic-delete-confirm`.
//
//   node scripts/check-delete-confirm.mjs [--strict] [--no-exceptions] [ROOT]    (--no-exceptions: a generated dashboard has none)
//
// It reads the templates and sources of `apps/*/src`, `libs/*/src` and `templates/` and reports:
//   - a call of the browser's native `confirm(`;
//   - a use of a retired confirmation (the three kit copies `ConfirmDialog` and `openConfirm` of `dashboard-full`) once its group is migrated (`RETIRED` below);
//   - a REMOVAL ACTION (an element whose `(click)` handler or `data-testid` is named like a deletion: delete, remove, borrar, quitar, eliminar, discard) that carries no `labConfirmDelete` and whose component does not ask
//     through `ConfirmService` itself.
// It is a heuristic on purpose: it cannot prove that every deletion asks, it catches the new button that forgot. A deletion that really should not ask is listed in `scripts/delete-confirm.exceptions.json` with
// its file, its identifier (the handler or the test id) and a written REASON; an exception with no reason, or that matches nothing any more, fails the check.
// Without `--strict` the findings are warnings; with it they fail. `npm run delete:check` runs strict since the last group of the change.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** The deletion words of a handler or a test id, in English and Spanish. */
const WORD = /(delete|remove|borrar|quitar|eliminar|discard)/i;
/** Names that look like a deletion but are not one: removing a chip from a form selection is not asked either way, but these are never a removal of data. */
const NOT_A_DELETION = /^(removeEventListener|removeChild|removeAttribute|removeItem|deleteContents)$/;

/**
 * Retired confirmations: a use of one is a finding. The three kit copies of a Material `ConfirmDialog` (`music-studio-kit`, `music-motion`, `video-studio-kit`) and the `ConfirmDialogComponent` of
 * `dashboard-full` are gone: every deletion asks through `@lab/confirm-ui`.
 */
export const RETIRED = [/\bConfirmDialog\b/, /\bConfirmDialogComponent\b/, /confirm-dialog\/confirm\.dialog/, /app-confirm-dialog/];

const SKIP_DIRS = new Set(['node_modules', 'dist', '.angular', 'generated', 'locale']);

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

/** The tags of a template that have a `(click)` handler, with their text. */
function clickTags(html) {
  const tags = [];
  const re = /<([a-zA-Z][\w-]*)\b([^<>]*?\(click\)\s*=\s*"[^"]*"[^<>]*?)>/gs;
  for (let m = re.exec(html); m; m = re.exec(html)) tags.push({ index: m.index, tag: m[1], attrs: m[2] });
  return tags;
}

/** The first function name of a handler expression ("store.removeSong(song)" gives "removeSong"). */
function handlerName(expression) {
  const m = /([A-Za-z_$][\w$]*)\s*\(/.exec(expression.replace(/^\s*\$event\s*,?/, ''));
  return m ? m[1] : '';
}

/** Whether the TypeScript of a component asks through the shared confirmation itself. */
const asksItself = (ts) => /\bConfirmService\b|confirm\.ask\(|\.ask\(\s*\{/.test(ts) || /\bconfirmAndDelete\b/.test(ts);

export function checkDeletes(root, { exceptions = [] } = {}) {
  const findings = [];
  const used = new Set();
  const roots = [...readdirOr(join(root, 'apps')).map((a) => join(root, 'apps', a, 'src')), ...readdirOr(join(root, 'libs')).map((l) => join(root, 'libs', l, 'src')), join(root, 'templates')];
  const exception = (file, id) => {
    const hit = exceptions.findIndex((e) => e.file === file && e.id === id);
    if (hit >= 0) used.add(hit);
    return hit >= 0;
  };

  for (const base of roots) {
    for (const file of walk(base)) {
      const rel = relative(root, file);
      if (/\.spec\.ts$/.test(file) || /\/testing\//.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      if (file.endsWith('.ts')) {
        const re = /(?<![\w.$])confirm\(\s*(?!\))(?!\w+\??\s*:)/g;
        for (let m = re.exec(text); m; m = re.exec(text)) {
          const before = text.slice(Math.max(0, m.index - 14), m.index);
          if (/(protected|private|public|async|function)\s+$/.test(before)) continue;
          if (!exception(rel, 'confirm(')) findings.push({ kind: 'native', file: rel, line: lineOf(text, m.index), id: 'confirm(' });
        }
        for (const retired of RETIRED) {
          if (retired.test(text) && !exception(rel, retired.source)) findings.push({ kind: 'retired', file: rel, line: 1, id: retired.source });
        }
      } else if (file.endsWith('.html')) {
        const ts = file.replace(/\.html$/, '.ts');
        const code = existsSync(ts) ? readFileSync(ts, 'utf8') : '';
        for (const { index, attrs } of clickTags(text)) {
          const click = /\(click\)\s*=\s*"([^"]*)"/.exec(attrs)?.[1] ?? '';
          const testid = /data-testid\s*=\s*"([^"]*)"/.exec(attrs)?.[1] ?? '';
          const name = handlerName(click);
          const removal = (name && WORD.test(name) && !NOT_A_DELETION.test(name)) || WORD.test(testid);
          if (!removal) continue;
          if (/\blabConfirmDelete\b/.test(attrs) || asksItself(code)) continue;
          const id = name && WORD.test(name) ? name : testid;
          if (!exception(rel, id)) findings.push({ kind: 'unconfirmed', file: rel, line: lineOf(text, index), id });
        }
      }
    }
  }
  const stale = exceptions.map((e, i) => ({ e, i })).filter(({ e, i }) => !used.has(i)).map(({ e }) => `the exception ${e.file} / ${e.id} matches nothing any more: remove it`);
  const reasonless = exceptions.filter((e) => !String(e.reason ?? '').trim()).map((e) => `the exception ${e.file} / ${e.id} has no reason`);
  return { findings, exceptionProblems: [...stale, ...reasonless] };
}

function readdirOr(dir) {
  return existsSync(dir) ? readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory()) : [];
}

export function loadExceptions(file = join(here, 'delete-confirm.exceptions.json')) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const strict = process.argv.includes('--strict');
  const root = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(here, '..'));
  const { findings, exceptionProblems } = checkDeletes(root, { exceptions: process.argv.includes('--no-exceptions') ? [] : loadExceptions() });
  const label = { native: 'uses the browser confirm', retired: 'uses a retired confirmation', unconfirmed: 'is a deletion that does not ask through the shared confirmation' };
  for (const f of findings) console.log(`delete:check ${strict ? 'FAIL' : 'warn'}: ${f.file}:${f.line} ${f.id} ${label[f.kind]}`);
  for (const p of exceptionProblems) console.log(`delete:check FAIL: ${p}`);
  console.log(`delete:check: ${findings.length} deletion(s) not confirmed through the shared modal${strict ? '' : ' (warnings: the adoption is made group by group)'}`);
  process.exit(exceptionProblems.length > 0 || (strict && findings.length > 0) ? 1 : 0);
}
