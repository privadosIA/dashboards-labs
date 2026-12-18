// A window of dashboard-full that narrows projects or runs by mode (`visibleProjects`, `visibleRuns`) must offer the Kind selector too and apply the kinds: the selector is drawn
// inside `app-mode-select`, so a window that draws the modes has it; this fails when a window filters without drawing it, or draws it and forgets to pass the chosen kinds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../apps/dashboard-full/src/app/', import.meta.url).pathname;

function* sources(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) yield path;
  }
}

const windows = [...sources(ROOT)].filter((f) => !f.includes('/core/') && /\bvisible(Projects|Runs)\(/.test(readFileSync(f, 'utf8')));

test('the windows that narrow projects by mode are the ones this test knows', () => {
  const names = windows.map((f) => f.replace(ROOT, '')).sort();
  assert.deepEqual(names, ['gallery/gallery-page/gallery-page.component.ts', 'projects/projects-list/projects-list.component.ts', 'runs/runs-page/runs-page.component.ts']);
});

for (const file of windows) {
  const name = file.replace(ROOT, '');
  test(`${name} draws the mode selector, which carries the Kind selector, and applies the chosen kinds`, () => {
    const html = file.replace(/\.ts$/, '.html');
    assert.ok(existsSync(html), `${name} has its template`);
    assert.match(readFileSync(html, 'utf8'), /<app-mode-select\b/, `${name} draws app-mode-select`);
    const ts = readFileSync(file, 'utf8');
    assert.match(ts, /KindFilterStore/, `${name} reads the chosen kinds`);
    // a call without the kinds is fine where it counts what the kinds hide; each function the window calls must also be called with them
    for (const fn of new Set([...ts.matchAll(/\bvisible(Projects|Runs)\(/g)].map((m) => `visible${m[1]}`))) {
      const calls = [...ts.matchAll(new RegExp(`\\b${fn}\\(([^;]*)\\)`, 'g'))].map((m) => m[1]);
      assert.ok(calls.some((c) => /kinds/i.test(c)), `${name}: no call of ${fn} passes the chosen kinds`);
    }
  });
}
