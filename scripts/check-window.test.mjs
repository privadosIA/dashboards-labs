import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { checkWindows } from './check-window.mjs';

const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const withRoot = (fn) => {
  const root = mkdtempSync(join(tmpdir(), 'window-check-'));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};
const allow = (root, entries) => put(root, 'scripts/window-attention.json', JSON.stringify({ entries }));

test('a Material dialog template and the call that opens a component are findings, with file and line', () => {
  withRoot((root) => {
    put(root, 'apps/a/src/app/x/x.html', '<h2 mat-dialog-title>x</h2>');
    put(root, 'apps/a/src/app/y.ts', "import { MatDialog } from '@angular/material/dialog';\nclass Y {\n  go() { this.dialog.open(XDialog, { width: '40rem' }); }\n}");
    const r = checkWindows(root);
    assert.deepEqual(r.findings.map((f) => `${f.kind}:${f.file}:${f.line}:${f.id}`), ['template:apps/a/src/app/x/x.html:1:mat-dialog-title', 'opens:apps/a/src/app/y.ts:3:XDialog']);
  });
});

test('a bare native dialog is a finding; the two homes, the specs and a snack bar are not', () => {
  withRoot((root) => {
    put(root, 'libs/k/src/lib/n.html', '<dialog class="modal"></dialog>');
    put(root, 'libs/window-ui/src/lib/w.html', '<dialog></dialog>');
    put(root, 'libs/confirm-ui/src/lib/c.html', '<dialog></dialog>');
    put(root, 'libs/k/src/lib/z.spec.ts', "import { MatDialog } from '@angular/material/dialog';\ndialog.open(Z);");
    put(root, 'libs/k/src/lib/s.ts', "import { MatDialog } from '@angular/material/dialog';\nthis.snack.open('hi');");
    assert.deepEqual(checkWindows(root).findings.map((f) => f.file), ['libs/k/src/lib/n.html']);
  });
});

test('a listed modal passes, by its file or by its component', () => {
  withRoot((root) => {
    put(root, 'apps/a/src/app/x/x.html', '<h2 mat-dialog-title>x</h2>');
    put(root, 'apps/a/src/app/y.ts', "import { MatDialog } from '@angular/material/dialog';\nthis.dialog.open(XDialog);");
    allow(root, [
      { file: 'apps/a/src/app/x/x.html', kind: 'fits', reason: 'one field' },
      { component: 'XDialog', kind: 'fits', reason: 'opener' },
    ]);
    const r = checkWindows(root);
    assert.deepEqual(r.findings, []);
    assert.deepEqual(r.problems, []);
  });
});

test('an entry with no reason, with another kind, or that matches nothing fails', () => {
  withRoot((root) => {
    put(root, 'apps/a/src/app/x/x.html', '<h2 mat-dialog-title>x</h2>');
    allow(root, [
      { file: 'apps/a/src/app/x/x.html', kind: 'fits', reason: '  ' },
      { file: 'apps/a/src/app/gone.html', kind: 'attention', reason: 'it left' },
      { component: 'Other', kind: 'later', reason: 'r' },
    ]);
    const r = checkWindows(root);
    assert.equal(r.problems.length, 4);
    assert.match(r.problems.join('\n'), /no reason/);
    assert.match(r.problems.join('\n'), /matches no modal/);
    assert.match(r.problems.join('\n'), /attention, fits or fullscreen/);
  });
});
