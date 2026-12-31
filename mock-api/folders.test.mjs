// The folders of the mock: the list, the check by path, a change as a job, the restart, the way back and the removal of the old folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { startMock } from './testkit.mjs';
const quick = { MOCK_FOLDERS_COPY_MS: '600' };

test('lists the two folders with their space, where they come from and nothing going on', async () => {
  const m = await startMock({ env: quick });
  try {
    const { status, body } = await m.json('GET', '/api/folders');
    assert.equal(status, 200);
    assert.deepEqual(body.folders.map((f) => [f.role, f.available, f.locked]), [['models', true, false], ['media', true, false]]);
    assert.equal(typeof body.folders[0].free_bytes, 'number');
    assert.deepEqual([body.restart.pending, body.restart.how], [false, 'none']);
    assert.equal(body.job, undefined);
    assert.equal((await m.json('GET', '/api/folders/job')).status, 404);
  } finally {
    m.stop();
  }
});

test('the demo scene fixes both folders and names no setting', async () => {
  const demo = await startMock({ env: { MOCK_FOLDERS: 'demo' } });
  try {
    const { body } = await demo.json('GET', '/api/folders');
    assert.deepEqual([body.locked, body.locked_by, body.folders.map((f) => f.locked), body.folders.map((f) => f.locked_by)], [true, undefined, [true, true], [undefined, undefined]]);
    assert.deepEqual(body.folders.map((f) => f.dir), ['/srv/veritmo/models', '/srv/demo/media']);
  } finally {
    demo.stop();
  }
});
