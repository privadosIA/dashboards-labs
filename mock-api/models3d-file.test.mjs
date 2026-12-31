// The file of a library model (`GET /api/models3d/models/{pack}/{name}/file`), as the mock serves it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { startMock } from './testkit.mjs';
import { parseGlb } from './models3d.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const P = '/api/models3d/packs';
// A library that starts with two packs installed and three generated models: nothing has to be installed first.
const full = { MOCK_PRELOADED_LIBRARY: '1' };
const file = (mock, id, query = '', headers = {}) => fetch(`${mock.base}/api/models3d/models/${id}/file${query}`, { headers });

test('the file of an installed model is a binary glTF with the model\'s clips and triangles, with an ETag', async () => {
  const mock = await startMock({ env: full });
  try {
    const model = (await mock.json('GET', '/api/models3d/models?pack=kenney-mini-characters&limit=100')).body.models.find((m) => m.name === 'character-female-a');
    const res = await file(mock, 'kenney-mini-characters/character-female-a');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'model/gltf-binary');
    assert.match(res.headers.get('etag'), /^"[0-9a-f]+"$/);
    assert.match(res.headers.get('cache-control'), /max-age/);
    const read = parseGlb(Buffer.from(await res.arrayBuffer()));
    assert.equal(read.ok, true);
    assert.deepEqual(read.clips, model.clips.slice(0, 8)); // the sample carries the first clips of a model with many
    assert.ok(Math.abs(read.triangles - model.triangles) <= 20, `a sample of ${read.triangles} triangles stands for the model's ${model.triangles}`);
  } finally {
    mock.stop();
  }
});

test('a second request with the ETag is a 304', async () => {
  const mock = await startMock({ env: full });
  try {
    const first = await file(mock, 'generated/wooden-chest');
    const again = await file(mock, 'generated/wooden-chest', '', { 'if-none-match': first.headers.get('etag') });
    assert.equal(again.status, 304);
  } finally {
    mock.stop();
  }
});

test('a model that is not in the library has no file: 404', async () => {
  const mock = await startMock({ env: full });
  try {
    assert.equal((await file(mock, 'kenney-food-kit/pizza')).status, 404, 'its pack is not installed');
    assert.equal((await file(mock, 'nope/nothing')).status, 404);
  } finally {
    mock.stop();
  }
});

test('MOCK_MODEL_FILE=missing is a server that does not serve the route yet: every file is a 404', async () => {
  const mock = await startMock({ env: { ...full, MOCK_MODEL_FILE: 'missing' } });
  try {
    const res = await file(mock, 'generated/wooden-chest');
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error.code, 'not_found');
  } finally {
    mock.stop();
  }
});

test('with a token the file needs it: a bearer or a ticket, and no credentials is a 401', async () => {
  const mock = await startMock({ env: full, args: ['--token', 's3cret'] });
  try {
    const auth = { authorization: 'Bearer s3cret' };
    assert.equal((await file(mock, 'generated/wooden-chest')).status, 401);
    assert.equal((await file(mock, 'generated/wooden-chest', '', auth)).status, 200);
    assert.equal((await file(mock, 'generated/wooden-chest', '?ticket=abc')).status, 200);
  } finally {
    mock.stop();
  }
});

test('a Range answers 206 with that part of the file and its Content-Range', async () => {
  const mock = await startMock({ env: full });
  try {
    const whole = Buffer.from(await (await file(mock, 'generated/wooden-chest')).arrayBuffer());
    const part = await file(mock, 'generated/wooden-chest', '', { range: 'bytes=0-19' });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-range'), `bytes 0-19/${whole.length}`);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), whole.subarray(0, 20));
    const tail = await file(mock, 'generated/wooden-chest', '', { range: 'bytes=-8' });
    assert.deepEqual(Buffer.from(await tail.arrayBuffer()), whole.subarray(whole.length - 8));
  } finally {
    mock.stop();
  }
});

test('the route is in the contract the mock is built from, with the ticket as its other way in', () => {
  const op = yaml.load(readFileSync(resolve(here, '../contract/openapi.yaml'), 'utf8')).paths['/api/models3d/models/{pack}/{name}/file']?.get;
  assert.ok(op, 'GET /api/models3d/models/{pack}/{name}/file is in contract/openapi.yaml');
  assert.deepEqual(op.security, [{ bearer: [] }, { ticket: [] }]);
  assert.deepEqual(Object.keys(op.responses).sort(), ['200', '206', '304', '401', '404']);
});

test('MOCK_PRELOADED_LIBRARY=1 starts with two packs installed and three generated models; without it the library is empty', async () => {
  const preloaded = await startMock({ env: full });
  try {
    const packs = (await preloaded.json('GET', P)).body;
    const installed = packs.packs.filter((p) => p.state === 'installed').map((p) => p.id).sort();
    assert.deepEqual(installed, ['generated', 'kenney-furniture-kit', 'kenney-mini-characters']);
    const chest = await file(preloaded, 'generated/wooden-chest');
    assert.equal(chest.status, 200);
  } finally {
    await preloaded.stop();
  }
  const empty = await startMock();
  try {
    const packs = (await empty.json('GET', P)).body;
    assert.equal(packs.packs.filter((p) => p.state === 'installed').length, 0);
  } finally {
    await empty.stop();
  }
});
