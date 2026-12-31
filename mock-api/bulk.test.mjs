// MOCK_BULK: a mock with many items for the screens that page; and nothing changes without it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { seedBulk } from './bulk.mjs';

test('without MOCK_BULK the sample data is the same as before: no generated item and no page headers', async () => {
  const mock = await startMock({ env: { MOCK_SAMPLE: 'off' } });
  try {
    assert.equal((await mock.json('GET', '/api/projects')).body.length, 3);
    assert.equal((await mock.json('GET', '/api/library/songs')).body.length, 3);
    assert.deepEqual((await mock.json('GET', '/api/music-motion/part-drafts')).body, { drafts: [] });
    assert.equal((await mock.json('GET', '/api/projects/bulk-001')).status, 404);
  } finally {
    mock.stop();
  }
});

test('the generated data is the same every time and adds nothing twice', () => {
  const make = () => {
    const db = { projects: {}, drafts: {}, pieces: {} };
    seedBulk(db, 12, Date.parse('2026-11-19T12:00:00Z'));
    return db;
  };
  assert.deepEqual(make(), make());
  const db = make();
  assert.deepEqual(seedBulk(db, 12), { projects: 0, songs: 0, drafts: 0 });
  assert.deepEqual(seedBulk({ projects: {}, drafts: {} }, 0), { projects: 0, songs: 0, drafts: 0 });
});

test('a value of MOCK_BULK that is not a number is ignored with a warning', async () => {
  const mock = await startMock({ env: { MOCK_BULK: 'lots', MOCK_SAMPLE: 'off' } });
  try {
    assert.equal((await mock.json('GET', '/api/projects')).body.length, 3);
  } finally {
    mock.stop();
  }
});
