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

// A ComfyUI workflow saved as .json is read by its content, with the codes and the words of the server
const GRAPH = { 3: { class_type: 'KSampler', inputs: { seed: 1, steps: 20 } }, 4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'sd15.safetensors' } } };
const json = (doc) => Buffer.from(typeof doc === 'string' ? doc : JSON.stringify(doc));

test('a workflow in the API format opens like a picture of ComfyUI, by its content', async () => {
  const { status, body } = await answer(await open(json(GRAPH)));
  assert.equal(status, 200);
  assert.equal(body.source, 'comfyui');
  assert.equal(body.differs, true);
  assert.equal(body.report.length, 3);
  assert.deepEqual(body.inputs, [{ role: 'init_image', name: 'cat-reference.png' }]);
  assert.match(body.again, /scenes:/);
  assert.ok(body.dataset);
  // wrapped as {"prompt": graph} with the editor graph beside it
  const wrapped = await answer(await open(json({ prompt: GRAPH, workflow: { nodes: [], links: [] } })));
  assert.equal(wrapped.status, 200);
  assert.equal(wrapped.body.source, 'comfyui');
  // the part of a form opens the same way
  const form = new FormData();
  form.set('file', new Blob([json(GRAPH)], { type: 'application/json' }), 'workflow.json');
  assert.equal((await fetch(`${mock.base}/api/import/file`, { method: 'POST', body: form })).status, 200);
});

test('a workflow in the editor format is 422 and says to save it again in the API format', async () => {
  const { status, body } = await answer(await open(json({ nodes: [{ id: 1, type: 'KSampler' }], links: [] })));
  assert.equal(status, 422);
  assert.equal(body.error.code, 'validation_failed');
  assert.match(body.error.message, /editor format/);
  assert.match(body.error.message, /Save \(API format\)/);
});

test('any other JSON is 415 and says it is not a workflow, and a graph over 4 MiB is 422', async () => {
  for (const doc of [[1, 2], { dataset: [] }, '{"broken": ', { 3: { inputs: {} } }, {}]) {
    const { status, body } = await answer(await open(json(doc)));
    assert.equal(status, 415, JSON.stringify(doc));
    assert.equal(body.error.code, 'invalid_request');
    assert.match(body.error.message, /not a ComfyUI workflow/);
  }
  const big = json({ ...GRAPH, 5: { class_type: 'Note', inputs: { text: 'x'.repeat(4 * 1024 * 1024) } } });
  const huge = await answer(await open(big));
  assert.equal(huge.status, 422);
  assert.match(huge.body.error.message, /4 MiB/);
});

test('opening a workflow creates nothing', async () => {
  const before = (await mock.json('GET', '/api/projects')).body;
  await open(json(GRAPH));
  assert.deepEqual((await mock.json('GET', '/api/projects')).body, before);
});

// An editor-format workflow that names models with an address is a plan to download them, each under the licence read from its page
const model = (name, url, directory = 'checkpoints') => ({ name, url, directory });
const EDITOR = (models, sub = []) => ({ nodes: [{ id: 1, type: 'CheckpointLoaderSimple', properties: { models } }], links: [], ...(sub.length ? { definitions: { subgraphs: [{ id: 's', nodes: [{ id: 2, properties: { models: sub } }] }] } } : {}) });
const HF = (repo, file) => `https://huggingface.co/${repo}/resolve/main/${file}`;

test('an editor-format workflow with models is 200, kind workflow, refused, with the models and the plan to download them', async () => {
  const doc = EDITOR(
    [model('open-checkpoint.safetensors', HF('acme/open', 'open-checkpoint.safetensors')), model('style-lora.safetensors', HF('acme/styles', 'style-lora.safetensors'), 'loras')],
    [model('vae.safetensors', 'https://models.example.org/vae.safetensors', 'vae'), model('gated-text.safetensors', HF('acme/gated', 'gated-text.safetensors'), 'text_encoders')],
  );
  const { status, body } = await answer(await open(json(doc)));
  assert.equal(status, 200);
  assert.equal(body.source, 'comfyui');
  assert.equal(body.kind, 'workflow');
  assert.match(body.refused, /editor format/);
  assert.equal(body.again, '');
  assert.equal(body.dataset, undefined);
  assert.deepEqual(body.models.map((m) => [m.file, m.role, m.state]), [['open-checkpoint.safetensors', 'checkpoint', 'missing'], ['style-lora.safetensors', 'lora', 'licence'], ['vae.safetensors', 'vae', 'licence'], ['gated-text.safetensors', 'text_encoder', 'licence']]);
  const items = Object.fromEntries(body.install.install.map((i) => [i.name, i]));
  assert.deepEqual([items['open-checkpoint.safetensors'].licence_name, items['open-checkpoint.safetensors'].licence], ['Apache-2.0', undefined]);
  assert.equal(items['style-lora.safetensors'].role, 'lora');
  assert.equal(items['style-lora.safetensors'].licence, 'hf:acme/styles');
  assert.equal(items['style-lora.safetensors'].licence_url, 'https://huggingface.co/acme/styles');
  assert.equal(items['vae.safetensors'].licence, 'outside:models.example.org');
  assert.equal(items['vae.safetensors'].licence_name, undefined);
  assert.equal(items['gated-text.safetensors'].token, 'huggingface');
  assert.deepEqual(body.install.tokens, ['huggingface']);
  assert.deepEqual(body.install.licences.map((l) => l.id).sort(), ['hf:acme/gated', 'hf:acme/styles', 'outside:models.example.org']);
  assert.equal(body.install.licences.find((l) => l.id === 'outside:models.example.org').terms.name, 'outside:models.example.org', 'a licence that cannot be read has only its id as name');
  assert.ok(body.install_id);
});

test('an editor-format workflow with no model address is 422 and says to save it again in the API format', async () => {
  for (const doc of [{ nodes: [{ id: 1, properties: { models: [{ name: 'x.safetensors' }] } }], links: [] }, { nodes: [], links: [] }]) {
    const { status, body } = await answer(await open(json(doc)));
    assert.equal(status, 422);
    assert.match(body.error.message, /Save \(API format\)/);
  }
});

test('the models of a workflow are installed under the licences that were accepted, and a refused one is skipped with its reason', async () => {
  const doc = EDITOR([model('open-a.safetensors', HF('acme/open', 'open-a.safetensors')), model('b.safetensors', HF('acme/b', 'b.safetensors'), 'loras')]);
  const plan = (await answer(await open(json(doc)))).body;
  const confirm = plan.install.install.flatMap((i) => i.files.map((f) => f.url));
  const refused = await mock.json('POST', '/api/import/install', { install_id: plan.install_id, confirm_urls: confirm });
  assert.equal(refused.status, 202);
  assert.deepEqual(refused.body.downloads.map((d) => d.item), ['open-a.safetensors']);
  assert.deepEqual(refused.body.skipped.map((s) => s.item), ['b.safetensors']);
  assert.match(refused.body.skipped[0].reason, /hf:acme\/b/);
  const again = (await answer(await open(json(doc)))).body;
  assert.deepEqual(again.models.map((m) => [m.file, m.state]), [['open-a.safetensors', 'present'], ['b.safetensors', 'licence']]);
  const accepted = await mock.json('POST', '/api/import/install', { install_id: again.install_id, accept_licences: ['hf:acme/b'], confirm_urls: confirm });
  assert.deepEqual(accepted.body.downloads.map((d) => d.item), ['b.safetensors']);
  const done = (await answer(await open(json(doc)))).body;
  assert.equal(done.install, undefined);
  assert.ok(done.models.every((m) => m.state === 'present'));
});
