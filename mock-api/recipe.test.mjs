// The recipe in every file: the import of a PNG or an MP4 (each case, the refusals, the multipart form), the metadata level and the copy without the recipe.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { startMock } from './testkit.mjs';

let mock;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
});
after(() => mock.stop());

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 16]), Buffer.from('ftypisom'), Buffer.alloc(4)]);
const file = (kind, kase) => Buffer.concat([kind === 'png' ? PNG : MP4, Buffer.from(kase ? `VERITMO-MOCK:${kase}` : '')]);
const open = (bytes, type = 'application/octet-stream') => fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': type }, body: bytes });
const answer = async (res) => ({ status: res.status, body: await res.json() });

test('a picture of Veritmo says how it was made and offers to make it again', async () => {
  const { status, body } = await answer(await open(file('png', 'picture')));
  assert.equal(status, 200);
  assert.equal(body.source, 'veritmo');
  assert.equal(body.kind, 'picture');
  assert.match(body.parameters, /Seed: 12345/);
  assert.equal(body.recipe.settings.seed, 12345);
  assert.equal(body.differs, false);
  assert.match(body.again, /scenes:/);
  assert.ok(body.dataset);
});

test('the same file as the part of a form opens the same way', async () => {
  const form = new FormData();
  form.set('file', new Blob([file('png', 'picture')], { type: 'image/png' }), 'cat.png');
  const res = await fetch(`${mock.base}/api/import/file`, { method: 'POST', body: form });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).source, 'veritmo');
});

test('what it says again and as an entry is what the import takes, and nothing is created by opening it', async () => {
  const before = (await mock.json('GET', '/api/projects')).body;
  const { body } = await answer(await open(file('png', 'picture')));
  const preview = await mock.json('POST', '/api/import/preview', { content: body.dataset, project: 'gato', output_mode: 'images' });
  assert.equal(preview.status, 200);
  const confirm = await mock.json('POST', '/api/import/confirm', { id: 'gato-otra-vez', yaml: body.again });
  assert.equal(confirm.status, 201);
  assert.equal((await mock.json('GET', '/api/projects')).body.length, before.length + 1);
});

test('the four states of a model, in one picture', async () => {
  const { body } = await answer(await open(file('png', 'states')));
  assert.deepEqual(body.models.map((m) => m.state), ['present', 'missing', 'unknown', 'licence']);
  assert.equal(body.models[1].catalog_id, 'wan5b');
  assert.equal(body.models[3].licence, 'minimax-h3-community');
});

test('a licence nobody accepted refuses making it again with the reason, and still gives the dataset entry; accepting it changes the answer', async () => {
  const m = await startMock({ args: ['--speed', '100'] });
  try {
    const open1 = async () => (await answer(await fetch(`${m.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file('mp4', 'licence') }))).body;
    const refused = await open1();
    assert.equal(refused.again, '');
    assert.match(refused.refused, /minimax-h3-community/);
    assert.ok(refused.dataset);
    assert.equal(refused.models[0].state, 'licence');
    assert.equal((await m.json('POST', '/api/downloads', { id: 'video-minimax-h3-ref2va-q4', accept_licence: 'minimax-h3-community' })).status, 202);
    const done = await open1();
    assert.equal(done.models[0].state, 'present');
    assert.match(done.again, /scenes:/);
    assert.equal(done.refused, undefined);
  } finally {
    await m.stop();
  }
});

test('a file of ComfyUI lists what differs and the pictures to give; a clip lists the picture it started from', async () => {
  const comfy = (await answer(await open(file('png', 'comfyui')))).body;
  assert.equal(comfy.source, 'comfyui');
  assert.equal(comfy.differs, true);
  assert.equal(comfy.report.length, 3);
  assert.deepEqual(comfy.inputs, [{ role: 'init_image', name: 'cat-reference.png' }]);
  const clip = (await answer(await open(file('mp4', 'clip')))).body;
  assert.equal(clip.kind, 'clip');
  assert.equal(clip.differs, true);
  assert.equal(clip.inputs[0].role, 'first_frame');
  assert.equal((await answer(await open(file('mp4', 'video')))).body.kind, 'video');
});

test('a file with less than usual has its prompt and no recipe', async () => {
  const { body } = await answer(await open(file('png', 'lowlevel')));
  assert.ok(body.parameters);
  assert.equal(body.recipe, undefined);
  assert.equal(body.again, '');
});

test('the refusals: no recipe is 422, another file is 415, a bad body is 400 and a file over 512 MB is 413', async () => {
  const none = await answer(await open(file('png')));
  assert.equal(none.status, 422);
  assert.equal(none.body.error.code, 'validation_failed');
  assert.equal((await open(Buffer.from('just some text'))).status, 415);
  assert.equal((await mock.json('POST', '/api/import/file', { nope: true })).status, 400);
  // the size is read from the headers: a body that says it is over the limit is refused without being sent
  const status = await new Promise((ok, no) => {
    const req = request(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'content-length': String(513 * 1024 * 1024) } }, (res) => {
      res.resume();
      ok(res.statusCode);
      req.destroy();
    });
    req.on('error', no);
    req.write(PNG);
  });
  assert.equal(status, 413);
});

test('the pictures and videos of a project open, and their copy without the recipe does not', async () => {
  const url = '/api/projects/demo/artifacts/out/demo/imagen_1.png';
  const plain = Buffer.from(await (await fetch(`${mock.base}${url}`)).arrayBuffer());
  assert.equal((await open(plain)).status, 200);
  for (const strip of ['true', 'all']) {
    const copy = await fetch(`${mock.base}${url}?strip=${strip}`);
    assert.equal(copy.headers.get('content-type'), 'image/png');
    assert.equal((await open(Buffer.from(await copy.arrayBuffer()))).status, 422);
  }
  const video = Buffer.from(await (await fetch(`${mock.base}/api/projects/demo/artifacts/out/demo.mp4`)).arrayBuffer());
  assert.equal((await answer(await open(video))).body.kind, 'clip');
  assert.equal((await mock.get(`${url}?strip=maybe`)).status, 400);
});

test('the level of the metadata is saved, removed and checked', async () => {
  assert.deepEqual((await mock.json('GET', '/api/settings')).body.metadata, { level: 'full', source: 'default' });
  const saved = await mock.json('PUT', '/api/settings', { metadata: 'basic' });
  assert.deepEqual(saved.body.metadata, { level: 'basic', source: 'setting' });
  assert.equal((await mock.json('PUT', '/api/settings', { metadata: 'everything' })).status, 400);
  assert.equal((await mock.json('GET', '/api/settings')).body.metadata.level, 'basic');
  assert.deepEqual((await mock.json('PUT', '/api/settings', { metadata: '' })).body.metadata, { level: 'full', source: 'default' });
});
