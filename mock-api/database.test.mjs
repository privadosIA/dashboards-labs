// The state the server keeps in its database, as the mock simulates it: a write changes the next read, and the documented errors answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startMock } from './testkit.mjs';
import { databaseHandlers } from './database.mjs';

test('every save that changes the definition keeps the text it replaces; a restore brings one back and keeps what it replaced', async () => {
  const mock = await startMock();
  try {
    const original = (await mock.json('GET', '/api/projects/demo/config')).body.yaml;
    assert.deepEqual((await mock.json('GET', '/api/projects/demo/versions')).body, []);

    const first = `${original}# first\n`;
    const second = `${first}# second\n`;
    assert.equal((await mock.json('PUT', '/api/projects/demo/config', { yaml: first })).status, 200);
    assert.equal((await mock.json('PUT', '/api/projects/demo/config', { yaml: second })).status, 200);
    // a save that changes nothing makes no version
    await mock.json('PUT', '/api/projects/demo/config', { yaml: second });

    const list = await mock.json('GET', '/api/projects/demo/versions');
    assert.deepEqual(list.body.map((v) => [v.version, v.reason]), [[2, 'save'], [1, 'save']]);
    assert.equal(list.body[0].yaml, undefined);
    assert.equal(list.body[1].bytes, Buffer.byteLength(original));

    const text = await mock.json('GET', '/api/projects/demo/versions/1');
    assert.equal(text.body.yaml, original);

    const restored = await mock.json('POST', '/api/projects/demo/versions/1/restore');
    assert.equal(restored.status, 200);
    // the contract's answer: which version, and the project as it is now
    assert.equal(restored.body.restored, 1);
    assert.equal(restored.body.project.id, 'demo');
    assert.equal((await mock.json('GET', '/api/projects/demo/config')).body.yaml, original);
    const after = await mock.json('GET', '/api/projects/demo/versions');
    assert.equal(after.body.length, 3);
    assert.deepEqual([after.body[0].version, after.body[0].reason], [3, 'restore']);
    assert.equal((await mock.json('GET', '/api/projects/demo/versions/3')).body.yaml, second);

    assert.equal((await mock.json('GET', '/api/projects/demo/versions/99')).status, 404);
    assert.equal((await mock.json('POST', '/api/projects/demo/versions/99/restore')).status, 404);
    assert.equal((await mock.json('GET', '/api/projects/nobody/versions')).status, 404);

    // paged, newest first by default and by `version`
    const page = await mock.json('GET', '/api/projects/demo/versions?limit=1&sort=version');
    assert.deepEqual(page.body.map((v) => v.version), [1]);
    assert.equal(page.headers.get('x-total-count'), '3');
  } finally {
    mock.stop();
  }
});

test('a project is read one by one and its name, client and adult label are changed with PATCH', async () => {
  const mock = await startMock();
  try {
    assert.equal((await mock.json('GET', '/api/projects/demo')).body.id, 'demo');
    assert.equal((await mock.json('GET', '/api/projects/nobody')).status, 404);

    const patched = await mock.json('PATCH', '/api/projects/demo', { name: 'Renamed.1', client: 'dashboard-full', adult: false });
    assert.equal(patched.status, 200);
    assert.deepEqual([patched.body.name, patched.body.client, patched.body.adult], ['Renamed.1', 'dashboard-full', false]);
    assert.equal((await mock.json('GET', '/api/projects/demo/versions')).body[0].reason, 'patch');
    const listed = (await mock.json('GET', '/api/projects')).body.find((p) => p.id === 'demo');
    assert.equal(listed.name, 'Renamed.1');

    const cleared = await mock.json('PATCH', '/api/projects/demo', { client: null, adult: null });
    assert.deepEqual([cleared.body.client, cleared.body.adult], ['embedded', undefined]);

    assert.equal((await mock.json('PATCH', '/api/projects/demo', { colour: 'red' })).status, 400);
    // the declared name follows the id's rule, as on the real server
    const spaced = await mock.json('PATCH', '/api/projects/demo', { name: 'Has spaces' });
    assert.equal(spaced.status, 422);
    assert.match(spaced.body.error.message, /letters, digits/);
    assert.equal((await mock.json('PATCH', '/api/projects/demo', { client: 'Not Valid!' })).status, 422);
    assert.equal((await mock.json('PATCH', '/api/projects/nobody', { name: 'x' })).status, 404);

    // a project with an active run is not changed
    await mock.json('POST', '/api/projects/demo/runs', {});
    assert.equal((await mock.json('PATCH', '/api/projects/demo', { name: 'again' })).status, 409);
    assert.equal((await mock.json('POST', '/api/projects/demo/versions/1/restore')).status, 409);
  } finally {
    mock.stop();
  }
});

test('an old --persist file, written before these keys existed, still loads', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'mock-')), 'state.json');
  writeFileSync(file, JSON.stringify({ projects: { old: 'project: old\noutput:\n  mode: video\nscenes: []\n' }, runs: [], downloads: [], settings: {}, providers: [] }));
  const mock = await startMock({ args: ['--persist', file], env: { MOCK_SAMPLE: 'off' } });
  try {
    assert.equal((await mock.json('GET', '/api/projects/old')).status, 200);
    assert.deepEqual((await mock.json('GET', '/api/projects/old/versions')).body, []);
    assert.equal((await mock.json('GET', '/api/library/playlists')).status, 200);
  } finally {
    mock.stop();
  }
});

test('parts=false leaves the separated parts of songs out of the page and of its total', () => {
  const song = { key: 'p/a/1', project: 'p', track_id: 'a', title: 'A', generated_at: '2026-12-27T10:00:00Z' };
  const part = { ...song, key: 'p/a-drums/1', track_id: 'a-drums', part_of: 'a', stem: 'drums' };
  const db = { bulk: { songs: [song, part] }, ratings: {}, playlists: [] };
  const listQuery = () => null;
  const handlers = databaseHandlers({ db, save: () => {}, clientOf: () => "", listQuery, wanted: () => () => true }).handlers;
  const ask = (query) => handlers['GET /api/library/songs']({ query: new URLSearchParams({ project: 'p', ...query }), page: (list) => [200, list.map((s) => s.key)] });
  assert.deepEqual(ask({})[1].sort(), ['p/a-drums/1', 'p/a/1']);
  assert.deepEqual(ask({ parts: 'false' })[1], ['p/a/1']);
  assert.equal(ask({ parts: 'no' })[0], 400);
});
