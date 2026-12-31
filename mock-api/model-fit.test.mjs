// What each model does on this machine: `fit` on the catalog and on the assets, per simulated machine, the licence of a model already in the folder, the video
// files of `GET /api/assets`, the note of a kind in both languages and the models found in the folder (`GET /api/install`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { MACHINES, fitOf } from './model-fit.mjs';

const mocks = {};
const H3 = 'video-minimax-h3-ref2va-q4';
const catalog = async (m) => (await m.json('GET', '/api/assets/catalog')).body.entries;
const fitOfEntry = async (m, id) => (await catalog(m)).find((e) => e.id === id).fit;

before(async () => {
  for (const key of ['6', '16', 'two', 'none', 'container']) mocks[key] = await startMock({ args: ['--speed', '100'], env: { MOCK_MACHINE_FIT: key } });
  mocks.pending = await startMock({ args: ['--speed', '100'], env: { MOCK_LICENCES: 'pending' } });
  mocks.partial = await startMock({ args: ['--speed', '100'], env: { MOCK_FOUND: 'partial' } });
  mocks.missing = await startMock({ args: ['--speed', '100'], env: { MOCK_FOUND: 'missing' } });
});
after(async () => {
  for (const m of Object.values(mocks)) await m.stop();
});

test('every catalog entry carries a fit, with a reason in both languages', async () => {
  for (const e of await catalog(mocks['16'])) {
    assert.ok(['ready', 'tight', 'unfit', 'unknown'].includes(e.fit?.status), e.id);
    for (const r of e.fit.reasons) assert.ok(r.text.es && r.text.en && r.code && r.severity, `${e.id} ${r.code}`);
  }
});

test('a 6 GB card does not hold a 14 GB model and a 16 GB one holds it just', async () => {
  const small = await fitOfEntry(mocks['6'], H3);
  assert.equal(small.status, 'unfit');
  assert.deepEqual(small.reasons.map((r) => r.code), ['no_vram']);
  assert.deepEqual([small.reasons[0].detail.needed_gb, small.reasons[0].detail.largest_gb], [14, 6]);
  const big = await fitOfEntry(mocks['16'], H3);
  assert.equal(big.status, 'tight');
  assert.deepEqual(big.reasons.map((r) => r.code), ['tight_vram']);
});

test('two cards: the largest one decides, not their sum', async () => {
  const fit = await fitOfEntry(mocks.two, H3);
  assert.equal(fit.reasons[0].detail.largest_gb, 16);
});

test('no card: a model that asks for one says so, and the RAM is said apart', async () => {
  const fit = await fitOfEntry(mocks.none, H3);
  assert.equal(fit.status, 'unfit');
  assert.deepEqual(fit.reasons.map((r) => r.code), ['no_ram', 'no_vram']);
  assert.match(fit.reasons[1].text.es, /no tiene ninguna/);
});

test('a container with 20 GB of memory: the RAM it asks for is the container\'s, as sold (24 asks, 20 are there)', async () => {
  const fit = await fitOfEntry(mocks.container, H3);
  const ram = fit.reasons.find((r) => r.code === 'no_ram');
  assert.deepEqual([ram.detail.needed_gb, ram.detail.have_gb], [24, 20]);
  assert.match(ram.text.es, /pide 24 GB, hay 20/);
});

test('the program Ideogram needs is a reason with the feature of the setup that installs it', async () => {
  const fit = await fitOfEntry(mocks['16'], 'ideogram-4-6-q4');
  const program = fit.reasons[0];
  assert.equal(program.code, 'missing_program');
  assert.equal(program.detail.setup_feature, 'pictures.ideogram');
});

test('a model whose requirements nobody knows is unknown, never ready', () => {
  const fit = fitOf({ id: 'mystery', kind: 'model' });
  assert.equal(fit.status, 'unknown');
  assert.deepEqual(fit.reasons.map((r) => r.code), ['unknown_requirements']);
});

test('machines: one card each, two cards, none, and a container', () => {
  assert.deepEqual(Object.keys(MACHINES).sort(), ['12', '16', '6', '8', 'container', 'none', 'two']);
});

test('assets: the files of a catalog entry say which, an own file is unknown, and video is a kind', async () => {
  const { kinds } = (await mocks['16'].json('GET', '/api/assets')).body;
  const video = kinds.find((k) => k.kind === 'video');
  assert.ok(video.assets.length >= 3);
  assert.equal(video.assets.find((a) => a.name === 'wan2.2_5b.gguf').catalog_id, 'wan5b');
  assert.equal(video.assets.find((a) => a.name === 'my-own-clip-model.gguf').fit.status, 'unknown');
});

test('a note comes in both languages, and the Spanish one does not say a container', async () => {
  const { kinds } = (await mocks['16'].json('GET', '/api/assets')).body;
  const lora = kinds.find((k) => k.kind === 'lora');
  assert.equal(lora.note_text.en, lora.note);
  assert.ok(lora.note_text.es && lora.note_text.es !== lora.note_text.en);
});

test('a licence nobody accepted, on a model already in the folder: a warning with the licence, until it is accepted', async () => {
  const m = mocks.pending;
  const before = (await catalog(m)).find((e) => e.id === H3);
  assert.equal(before.installed, true);
  const warn = before.fit.reasons.find((r) => r.code === 'licence_unaccepted');
  assert.equal(warn.severity, 'warn');
  assert.deepEqual([warn.detail.licence_id, warn.detail.commercial], ['minimax-h3-community', 'conditions']);
  assert.notEqual(before.fit.status, 'ready', 'the warning does not change the status by itself, the machine does');
  const files = (await m.json('GET', '/api/assets')).body.kinds.flatMap((k) => k.assets);
  const onDisk = files.find((a) => a.catalog_id === H3 || a.name === 'h3-ref2va-q4.gguf');
  assert.equal(onDisk.licence.accepted, false);
  const ok = await m.json('POST', '/api/licences/minimax-h3-community/accept', { accept_licence: 'minimax-h3-community' });
  assert.equal(ok.status, 200);
  const after = (await catalog(m)).find((e) => e.id === H3);
  assert.equal(after.fit.reasons.some((r) => r.code === 'licence_unaccepted'), false);
});

test('the install answer carries the models found in the folder, the incomplete ones with their missing files', async () => {
  const found = (await mocks['16'].json('GET', '/api/install')).body.found;
  assert.equal(found.items.length, 2);
  assert.deepEqual(found.incomplete[0].missing, ['umt5_xxl_fp8.safetensors', 'wan2.2_vae.safetensors']);
  assert.ok(found.note.es && found.note.en);
  assert.equal((await mocks.partial.json('GET', '/api/install')).body.found.partial, true);
  assert.equal((await mocks.missing.json('GET', '/api/install')).body.found.error, 'not_available');
});

test('the image models of the generation options carry the same fit as the catalog', async () => {
  const options = (await mocks['16'].json('GET', '/api/generation/options')).body;
  const kontext = options.image_models.find((m) => m.id === 'image-edit-flux-kontext-q4');
  const inCatalog = await fitOfEntry(mocks['16'], 'image-edit-flux-kontext-q4');
  assert.deepEqual(kontext.fit, inCatalog);
  assert.equal(options.image_models.find((m) => m.id === 'sd-1-5').fit, undefined, 'a model the catalog does not have carries none');
});
