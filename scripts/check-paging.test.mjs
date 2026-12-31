import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { checkPaging } from './check-paging.mjs';

const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const withRoot = (fn) => {
  const root = mkdtempSync(join(tmpdir(), 'paging-check-'));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test('a list that gives its total pages against the server', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/a.html', '<lab-paged-list listId="a" [data]="page()" [total]="total()" [index]="i()" (pageChange)="go($event)"></lab-paged-list>');
    const r = checkPaging(root);
    assert.equal(r.lists, 1);
    assert.deepEqual(r.findings, []);
  });
});

test('a list with no total is a finding with its file and line, even when its tag spans several lines', () => {
  withRoot((root) => {
    put(root, 'apps/y/src/app/b.html', '<p></p>\n<lab-paged-list\n  listId="b"\n  [data]="all()"\n  [filter]="keep()"\n>\n</lab-paged-list>');
    const r = checkPaging(root);
    assert.equal(r.findings.length, 1);
    assert.equal(r.findings[0].file, 'apps/y/src/app/b.html');
    assert.equal(r.findings[0].line, 2);
  });
});

test('the library of the paged list is not checked, and neither is anything that is not a template', () => {
  withRoot((root) => {
    put(root, 'libs/paged-list/src/lib/paged-list/paged-list.html', '<lab-paged-list [data]="x"></lab-paged-list>');
    put(root, 'libs/x/src/lib/a.ts', "const t = '<lab-paged-list [data]=\"x\">';");
    assert.deepEqual(checkPaging(root).findings, []);
  });
});

test('a declared exception is allowed, and one that waits for the server is reported as pending', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/plan.html', '<lab-paged-list listId="plan" [data]="items"></lab-paged-list>');
    put(root, 'libs/x/src/lib/songs.html', '<lab-paged-list listId="songs" [data]="songs()"></lab-paged-list>');
    const r = checkPaging(root, {
      exceptions: [
        { file: 'libs/x/src/lib/plan.html', reason: 'computed in the browser from a file' },
        { file: 'libs/x/src/lib/songs.html', reason: 'waits for group=track', pending: '4.1' },
      ],
    });
    assert.deepEqual(r.findings, []);
    assert.deepEqual(r.pending, [{ file: 'libs/x/src/lib/songs.html', line: 1, task: '4.1' }]);
    assert.deepEqual(r.exceptionProblems, []);
  });
});

test('an exception with no reason, or that matches nothing any more, is a problem', () => {
  withRoot((root) => {
    put(root, 'libs/x/src/lib/plan.html', '<lab-paged-list listId="plan" [data]="items"></lab-paged-list>');
    const r = checkPaging(root, { exceptions: [{ file: 'libs/x/src/lib/plan.html', reason: ' ' }, { file: 'libs/x/src/lib/gone.html', reason: 'old' }] });
    assert.equal(r.exceptionProblems.length, 2);
    assert.match(r.exceptionProblems.join('\n'), /gone\.html matches nothing/);
    assert.match(r.exceptionProblems.join('\n'), /plan\.html has no reason/);
  });
});
