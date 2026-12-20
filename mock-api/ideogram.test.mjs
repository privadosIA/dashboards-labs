// Ideogram 4.6, the third Retouch engine of the mock: its catalog entries and licence, the download that needs the acceptance, the options that list it
// first and take it by default when it is ready, and the videoclip project that can ask for it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

const S = '/api/projects/demo-musica/songs/track-1/0';
const TREATMENT = { logline: 'Two friends in the rain', look: { palette: 'blue, pink' }, arc: 'apart, then together', cast: [{ name: 'Ana', description: 'a girl in a blue dress', singer: true }, { name: 'Luis', description: 'a man in a dark shirt' }], approved: true };
const DRY = { yaml: 'project: x\n', dry_run: true, lyrics: 'none' };

let m;
const post = (path, body) => m.json('POST', `${S}${path}`, body);
const ideogram = async () => (await m.json('GET', '/api/assets/catalog')).body.entries.filter((e) => e.family === 'ideogram4');
const options = async () => (await m.json('GET', '/api/generation/options')).body.image_models;

before(async () => {
  // MOCK_VIDEOCLIP_GROUP_SHOT: the director names the whole cast in the first piece
  m = await startMock({ args: ['--speed', '100'], env: { MOCK_VIDEOCLIP_GROUP_SHOT: '1' } });
});
after(() => m.stop());

test('the catalog lists the two Ideogram entries with their files and a licence that is not accepted yet', async () => {
  const [q4, q8] = await ideogram();
  assert.deepEqual([q4.id, q8.id], ['ideogram-4-6-q4', 'ideogram-4-6-q8']);
  assert.deepEqual(q4.files.map((f) => f.role), ['model', 'llm', 'vae']);
  assert.equal(q4.edit, true);
  assert.equal(q4.installed, false);
  assert.equal(q4.licence_id, 'ideogram-non-commercial');
  assert.equal(q4.licence.commercial, 'no');
  assert.equal(q4.licence.accepted, false);
  assert.equal(q4.preset.steps, 12);
});

test('Ideogram is listed first in the options and it is not taken while it is not installed', async () => {
  const models = await options();
  assert.equal(models[0].id, 'image-edit-ideogram-4-6-q4');
  assert.equal(models[0].family, 'ideogram4');
  assert.equal(models.slice(1).some((x) => x.family !== undefined), false);
  assert.equal(models[0].available, false);
  assert.equal(models[0].model_missing, true);
  assert.equal(models[0].default, false);
  assert.equal(models.find((x) => x.default).id, 'image-edit-flux-kontext-q4');
});

test('the project asks for an engine by name and is refused with the reason while Ideogram is not usable', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await post('/chop/treatment', {});
  await m.json('PUT', `${S}/chop/treatment`, TREATMENT);
  await post('/chop/cast/Ana/reference', {});
  await post('/chop/cast/Luis/reference', {});
  await post('/chop/cast/approve');
  const refusal = async (body) => (await post('/chop/project', { ...DRY, continuity: 'cast', ...body })).body.error?.message;
  assert.equal(await refusal({ retouch_engine: 'flux' }), 'retouch_engine "flux" is not empty, ideogram or kontext');
  assert.equal(await refusal({ retouch_engine: 'ideogram' }), 'Ideogram 4.6 is not installed: add it in Models');
  assert.equal((await post('/chop/project', { ...DRY, continuity: 'cast', retouch_engine: 'kontext' })).status, 200);
  assert.equal((await post('/chop/project', { ...DRY, continuity: 'cast', retouch_engine: '' })).status, 200);
});

test('a download of Ideogram without the acceptance is a 422 and nothing is installed; any other entry downloads as before', async () => {
  const refused = await m.json('POST', '/api/downloads', { id: 'ideogram-4-6-q4' });
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /ideogram-non-commercial/);
  assert.equal((await ideogram())[0].installed, false);
  const other = await m.json('POST', '/api/downloads', { id: 'sd15' });
  assert.equal(other.status, 202);
  assert.equal((await ideogram())[0].licence.accepted, false);
});

test('with the acceptance it installs, the licence is accepted and Ideogram becomes the default engine', async () => {
  const ok = await m.json('POST', '/api/downloads', { id: 'ideogram-4-6-q4', accept_licence: 'ideogram-non-commercial' });
  assert.equal(ok.status, 202);
  assert.equal(ok.body.download.state, 'succeeded');
  const [q4, q8] = await ideogram();
  assert.equal(q4.installed, true);
  assert.equal(q8.installed, false);
  assert.equal(q4.licence.accepted, true);
  const models = await options();
  assert.equal(models.find((x) => x.default).id, 'image-edit-ideogram-4-6-q4');
  assert.equal(models.filter((x) => x.default).length, 1);
  // the licence stays accepted: the other size installs without sending it again
  assert.equal((await m.json('POST', '/api/downloads', { id: 'ideogram-4-6-q8' })).status, 202);
});

test('the project with Ideogram shows every member of a shot, writes the Ideogram set and extra references; Kontext leaves the others out and says so', async () => {
  await m.json('POST', `${S}/chop/prompts`, {});
  const ideo = (await post('/chop/project', { ...DRY, continuity: 'cast', retouch_engine: 'ideogram' })).body;
  const first = ideo.pieces.find((p) => p.n === 1);
  assert.equal(first.cast, 'Ana, Luis');
  assert.match(ideo.yaml, /ideogram: true/);
  assert.match(ideo.yaml, /retouch_refs:\n\s+- "cast-luis.png"/);
  assert.equal(ideo.warnings?.some((w) => /left out/.test(w)) ?? false, false);
  const automatic = (await post('/chop/project', { ...DRY, continuity: 'cast' })).body;
  assert.equal(automatic.pieces.find((p) => p.n === 1).cast, 'Ana, Luis');
  const kontext = (await post('/chop/project', { ...DRY, continuity: 'cast', retouch_engine: 'kontext' })).body;
  assert.equal(kontext.pieces.find((p) => p.n === 1).cast, 'Ana');
  assert.ok(kontext.warnings.some((w) => /piece 1 shows Ana, Luis .* Luis left out/.test(w)));
  assert.doesNotMatch(kontext.yaml, /ideogram|retouch_refs/);
});

test('continuous keeps Kontext by default and with Ideogram says the chained frames are not refreshed', async () => {
  const auto = (await post('/chop/project', { ...DRY, continuity: 'continuous' })).body;
  assert.doesNotMatch(auto.yaml, /ideogram/);
  const ideo = (await post('/chop/project', { ...DRY, continuity: 'continuous', retouch_engine: 'ideogram' })).body;
  assert.match(ideo.yaml, /ideogram: true/);
  assert.ok(ideo.warnings.some((w) => /not refreshed/.test(w)));
});

test('an image edit for adults takes Kontext by default and refuses Ideogram by name', async () => {
  const form = (request) => {
    const body = new FormData();
    body.set('image', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), 'a.png');
    body.set('request', JSON.stringify(request));
    return fetch(`${m.base}/api/image-edits`, { method: 'POST', body });
  };
  const byDefault = await form({ prompt: 'put a red cap on him', adult: true });
  assert.equal(byDefault.status, 202);
  assert.equal((await byDefault.json()).request.model, 'image-edit-flux-kontext-q4');
  const byName = await form({ prompt: 'put a red cap on him', adult: true, model: 'image-edit-ideogram-4-6-q4' });
  assert.equal(byName.status, 422);
  assert.match((await byName.json()).error.message, /adults/);
  const plain = await form({ prompt: 'put a red cap on him' });
  assert.equal((await plain.json()).request.model, 'image-edit-ideogram-4-6-q4');
});
