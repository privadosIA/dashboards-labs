// Ideogram 4.6, the third Retouch engine of the mock: its catalog entries and licence, the download that needs the acceptance, the options that list it
// first and take it by default when it is ready, and the videoclip project that can ask for it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let m;
const ideogram = async () => (await m.json('GET', '/api/assets/catalog')).body.entries.filter((e) => e.family === 'ideogram4');
const options = async () => (await m.json('GET', '/api/generation/options')).body.image_models;

before(async () => {
  m = await startMock({ args: ['--speed', '100'] });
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
