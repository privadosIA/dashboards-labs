import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { checkDeletes } from './check-delete-confirm.mjs';

const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const withRoot = (fn) => {
  const root = mkdtempSync(join(tmpdir(), 'delete-check-'));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};
const kinds = (r) => r.findings.map((f) => `${f.kind}:${f.id}`);

test('a button that deletes and asks nothing is a finding, with its file and line', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/row.html', '<ul>\n  <li><button type="button" (click)="remove(item)">x</button></li>\n</ul>');
    put(root, 'libs/x/src/lib/row.ts', 'export class Row { remove(i: number) {} }');
    const r = checkDeletes(root);
    assert.deepEqual(kinds(r), ['unconfirmed:remove']);
    assert.equal(r.findings[0].file, 'libs/x/src/lib/row.html');
    assert.equal(r.findings[0].line, 2);
  });
});

test('a button with the directive, or in a component that asks through the service, passes', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/a.html', '<button type="button" [labConfirmDelete]="{ thing: name }" (confirmed)="remove()">x</button>');
    put(root, 'libs/x/src/lib/b.html', '<button type="button" (click)="deleteSong(s)">x</button>');
    put(root, 'libs/x/src/lib/b.ts', "import { ConfirmService } from '@lab/confirm-ui';\nexport class B { private confirm = inject(ConfirmService); async deleteSong() { await this.confirm.ask({}); } }");
    assert.deepEqual(checkDeletes(root).findings, []);
  });
});

test('names are read in English and Spanish, by handler and by test id, and plain actions are left alone', () => {
  withRoot((root) => {
    put(root, 'apps/y/src/app/p.html', '<button (click)="borrarCancion(c)">a</button><button data-testid="quitar-fila" (click)="go()">b</button><button (click)="save()">c</button><button (click)="open(x)">d</button>');
    assert.deepEqual(kinds(checkDeletes(root)).sort(), ['unconfirmed:borrarCancion', 'unconfirmed:quitar-fila']);
  });
});

test('the native confirm is a finding, a method named confirm is not, and a spec is ignored', () => {
  withRoot((root) => {
    put(root, 'apps/y/src/app/p.ts', "if (!confirm('Sure?')) return;\nprotected async confirm(): Promise<void> {}\nthis.confirm(x);\nconfirm(item: Item) {}");
    put(root, 'apps/y/src/app/p.spec.ts', "confirm('x');");
    assert.deepEqual(kinds(checkDeletes(root)), ['native:confirm(']);
  });
});

test('a listed exception passes; one with no reason, or that matches nothing, fails', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/row.html', '<button (click)="removeChip(c)">x</button>');
    const ok = checkDeletes(root, { exceptions: [{ file: 'libs/x/src/lib/row.html', id: 'removeChip', reason: 'a chip of a form selection: nothing is stored' }] });
    assert.deepEqual(ok.findings, []);
    assert.deepEqual(ok.exceptionProblems, []);
    const noReason = checkDeletes(root, { exceptions: [{ file: 'libs/x/src/lib/row.html', id: 'removeChip', reason: ' ' }] });
    assert.equal(noReason.exceptionProblems.length, 1);
    assert.match(noReason.exceptionProblems[0], /no reason/);
    const stale = checkDeletes(root, { exceptions: [{ file: 'libs/x/src/lib/gone.html', id: 'x', reason: 'old' }] });
    assert.match(stale.exceptionProblems[0], /matches nothing/);
  });
});

test('a use of a retired confirmation (a kit copy of ConfirmDialog) is a finding, and the shared service is not', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/old.ts', "import { ConfirmDialog } from './confirm.dialog';\nexport class Old { ask() { return ConfirmDialog; } }");
    put(root, 'libs/x/src/lib/new.ts', "import { ConfirmService } from '@lab/confirm-ui';\nexport class New { private confirm = inject(ConfirmService); }");
    assert.deepEqual(kinds(checkDeletes(root)), ['retired:\\bConfirmDialog\\b']);
  });
});
