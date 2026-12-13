#!/usr/bin/env node
// Checks that every list drawn with `<lab-paged-list>` pages against the server: spec `paged-list-kit`, change `paginate-all-lists-on-server`.
//
//   node scripts/check-paging.mjs [--strict] [--no-exceptions] [ROOT]
//
// A list pages against the server when its tag carries `[total]` (the host gives the page, the total and its index and answers `(pageChange)`). A `<lab-paged-list>` with no `[total]` is
// a list read whole and cut in the browser, and is a finding. The only list that has no server is declared in `scripts/paging.exceptions.json` with its file and a written REASON.
// An exception may also carry `pending: "<task>"`: a list that waits for a route of the server, named by the task of the change that migrates it and removes the exception; it is
// reported as pending, not as a finding, and the check does not call the work done while any is left (`--strict` fails on them too: it is what the last task runs).
// An exception with no reason, or that matches nothing any more, fails the check.
// It reads the `.html` of `apps/*/src`, `libs/*/src` and `templates/`, skipping the library of the paged list itself.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(['node_modules', 'dist', '.angular', 'generated', 'locale', 'coverage']);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (full.endsWith('.html')) out.push(full);
  }
  return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** The `<lab-paged-list …>` opening tags of a template, with their attributes. */
function pagedLists(html) {
  const tags = [];
  const re = /<lab-paged-list\b([^>]*)>/gs;
  for (let m = re.exec(html); m; m = re.exec(html)) tags.push({ index: m.index, attrs: m[1] });
  return tags;
}

/** Whether the tag gives the server's total. */
const hasTotal = (attrs) => /\[total\]\s*=/.test(attrs);

export function checkPaging(root, { exceptions = [] } = {}) {
  const files = ['apps', 'libs', 'templates'].flatMap((top) => walk(join(root, top)));
  const used = new Set();
  const findings = [];
  const pending = [];
  let lists = 0;
  for (const full of files) {
    const file = relative(root, full).split('\\').join('/');
    if (file.startsWith('libs/paged-list/')) continue;
    const html = readFileSync(full, 'utf8');
    for (const tag of pagedLists(html)) {
      lists++;
      if (hasTotal(tag.attrs)) continue;
      const hit = exceptions.findIndex((e) => e.file === file);
      const line = lineOf(html, tag.index);
      if (hit >= 0) {
        used.add(hit);
        if (exceptions[hit].pending) pending.push({ file, line, task: exceptions[hit].pending });
        continue;
      }
      findings.push({ file, line, message: 'a <lab-paged-list> with no [total]: the list is read whole and cut in the browser; page it against the server (ServerPager) or declare it in scripts/paging.exceptions.json' });
    }
  }
  const exceptionProblems = [
    ...exceptions.filter((e, i) => !used.has(i)).map((e) => `the exception ${e.file} matches nothing any more: remove it`),
    ...exceptions.filter((e) => !String(e.reason ?? '').trim()).map((e) => `the exception ${e.file} has no reason`),
  ];
  return { lists, findings, pending, exceptionProblems };
}

export function loadExceptions(file = join(here, 'paging.exceptions.json')) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const strict = process.argv.includes('--strict');
  const root = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(here, '..'));
  const { lists, findings, pending, exceptionProblems } = checkPaging(root, { exceptions: process.argv.includes('--no-exceptions') ? [] : loadExceptions() });
  for (const f of findings) console.error(`paging:check ${f.file}:${f.line}: ${f.message}`);
  for (const p of exceptionProblems) console.error(`paging:check ${p}`);
  for (const p of pending) console.warn(`paging:check pending (${p.task}): ${p.file}:${p.line} waits for the server`);
  const failed = findings.length > 0 || exceptionProblems.length > 0 || (strict && pending.length > 0);
  console.log(`paging:check ${lists} lists, ${findings.length} findings, ${pending.length} pending, ${exceptionProblems.length} exception problems`);
  process.exit(failed ? 1 : 0);
}
