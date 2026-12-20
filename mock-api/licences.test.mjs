// The licences accepted whole before a download (MiniMax H3, Krea 2, FLUX.1 Kontext): the terms in the catalog, the refusal without the acceptance,
// the acceptance recorded for every entry of the licence, and the options that name the reason until then.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let fresh;
let pending;
const catalog = async (m) => (await m.json('GET', '/api/assets/catalog')).body.entries;
const options = async (m) => (await m.json('GET', '/api/generation/options')).body;
const download = (m, body) => m.json('POST', '/api/downloads', body);
const edit = (m, request) => {
  const body = new FormData();
  body.set('image', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), 'a.png');
  body.set('request', JSON.stringify(request));
  return fetch(`${m.base}/api/image-edits`, { method: 'POST', body });
};

before(async () => {
  fresh = await startMock({ args: ['--speed', '100'] });
  pending = await startMock({ args: ['--speed', '100'], env: { MOCK_LICENCES: 'pending' } });
});
after(async () => {
  await fresh.stop();
  await pending.stop();
});

test('the catalog gives H3 the whole terms: version, territory, policy and the request that ends with the form', async () => {
  const h3 = (await catalog(fresh)).filter((e) => e.licence_id === 'minimax-h3-community');
  assert.deepEqual(h3.map((e) => e.id), ['video-minimax-h3-ref2va-q4', 'video-minimax-h3-fl2va-q4', 'video-minimax-h3-anime2realism-lora']);
  const licence = h3[0].licence;
  assert.equal(licence.id, 'minimax-h3-community');
  assert.equal(licence.version, '2026-08-02');
  assert.match(licence.territory, /European Union.*United Kingdom.*South Korea.*United States/);
  assert.ok(licence.policy && licence.policy_url);
  assert.match(licence.request, /https:\/\/platform\.minimax\.io\/h3-license\.$/);
  assert.equal(licence.accepted, false);
  assert.ok(h3.every((e) => !e.installed));
});

test('Krea 2 is no_adult and Kontext asks for its licence too', async () => {
  const entries = await catalog(fresh);
  const krea = entries.find((e) => e.id === 'krea2-turbo-q4');
  assert.equal(krea.no_adult, true);
  assert.equal(krea.licence_id, 'krea2-community');
  const kontext = entries.find((e) => e.id === 'image-edit-flux-kontext-q4');
  assert.equal(kontext.licence.id, 'flux-dev-non-commercial');
  assert.equal(kontext.licence.accepted, false);
});

test('a download without the acceptance is refused with the reason and the whole terms, and installs nothing', async () => {
  const res = await download(fresh, { id: 'video-minimax-h3-ref2va-q4' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.reason, 'licence_acceptance_required');
  assert.match(res.body.error.message, /2026-08-02/);
  assert.match(res.body.error.message, /European Union/);
  assert.match(res.body.error.message, /platform\.minimax\.io\/h3-license/);
  assert.equal((await download(fresh, { id: 'video-minimax-h3-ref2va-q4', accept_licence: 'another' })).status, 400);
  const h3 = (await catalog(fresh)).find((e) => e.id === 'video-minimax-h3-ref2va-q4');
  assert.equal(h3.installed, false);
});

test('with the acceptance it installs, and every entry of that licence shows it accepted', async () => {
  const res = await download(fresh, { id: 'video-minimax-h3-ref2va-q4', accept_licence: 'minimax-h3-community' });
  assert.equal(res.status, 202);
  const h3 = (await catalog(fresh)).filter((e) => e.licence_id === 'minimax-h3-community');
  assert.ok(h3.every((e) => e.licence.accepted === true));
  assert.deepEqual(h3.map((e) => e.installed), [true, false, false]);
  // already accepted: the next entry of the licence needs nothing
  assert.equal((await download(fresh, { id: 'video-minimax-h3-fl2va-q4' })).status, 202);
});

test('an entry of another licence is still refused, and an ordinary one downloads as before', async () => {
  assert.equal((await download(fresh, { id: 'krea2-turbo-q4' })).status, 400);
  assert.equal((await download(fresh, { id: 'sd15' })).status, 202);
});

test('with H3, Krea 2 and Kontext installed and not accepted the options name the reason and H3 is not the default', async () => {
  const o = await options(pending);
  const h3 = o.video.filter((v) => v.engine === 'minimax-h3');
  assert.equal(h3.length, 4);
  for (const v of h3) {
    assert.equal(v.available, false);
    assert.equal(v.default, false);
    assert.match(v.reason, /European Union/);
    assert.match(v.reason, /minimax-h3-community/);
  }
  assert.ok(o.video.find((v) => v.default).available);
  const kontext = o.image_models.find((m) => m.id === 'image-edit-flux-kontext-q4');
  assert.equal(kontext.available, false);
  assert.match(kontext.reason, /flux-dev-non-commercial/);
  const krea = o.image_models.find((m) => m.id === 'krea2-turbo-q4');
  assert.equal(krea.available, false);
  assert.match(krea.reason, /krea2-community/);
  assert.equal(krea.no_adult, true);
  assert.equal(o.image_models.find((m) => m.family === 'ideogram4').no_adult, true);
  assert.equal(kontext.no_adult, undefined);
  assert.ok(!o.image_models.some((m) => m.default && !m.available));
});

test('accepting a licence makes its models available and Kontext the default again', async () => {
  assert.equal((await download(pending, { id: 'image-edit-flux-kontext-q4', accept_licence: 'flux-dev-non-commercial' })).status, 202);
  const o = await options(pending);
  const kontext = o.image_models.find((m) => m.id === 'image-edit-flux-kontext-q4');
  assert.equal(kontext.available, true);
  assert.equal(o.image_models.filter((m) => m.default).length, 1);
  assert.equal(o.image_models.find((m) => m.default).id, 'image-edit-flux-kontext-q4');
  assert.ok(o.video.filter((v) => v.engine === 'minimax-h3').every((v) => !v.available));
});

test('without anything installed the options stay as they were, with Kontext the default', async () => {
  const o = await options(fresh);
  assert.ok(!o.image_models.some((m) => m.id === 'krea2-turbo-q4'));
  assert.equal(o.image_models.find((m) => m.default).id, 'image-edit-flux-kontext-q4');
});

test('Krea 2 is refused for a picture for adults, by name', async () => {
  assert.equal((await download(pending, { id: 'krea2-turbo-q4', accept_licence: 'krea2-community' })).status, 202);
  const res = await edit(pending, { prompt: 'a cat', adult: true, model: 'krea2-turbo-q4' });
  assert.equal(res.status, 422);
  assert.match((await res.json()).error.message, /adults/);
  const ok = await edit(pending, { prompt: 'a cat', model: 'krea2-turbo-q4' });
  assert.equal(ok.status, 202);
});
