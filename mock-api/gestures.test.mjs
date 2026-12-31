import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import * as yaml from 'js-yaml';
import { closeObjects } from './strict.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = closeObjects(yaml.load(readFileSync(resolve(here, '../contract/openapi.yaml'), 'utf8')));
const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });
const fits = (name, data) => {
  const validate = ajv.compile({ $ref: `#/components/schemas/${name}`, components: spec.components });
  assert.ok(validate(data), `${name}: ${ajv.errorsText(validate.errors)}`);
};

const JOBS = '/api/music-motion/gestures/jobs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let mock;
before(async () => (mock = await startMock({ args: ['--speed', '200'] })));
after(() => mock.stop());

const ask = (say, more = {}, on = mock) => on.json('POST', '/api/music-motion/gestures', { say, look: 'miniature', ...more });
/** The job once it has ended. */
async function ended(id) {
  for (let i = 0; i < 100; i++) {
    const { body } = await mock.json('GET', `${JOBS}/${id}`);
    if (['done', 'failed', 'cancelled'].includes(body.state)) return body;
    await sleep(20);
  }
  throw new Error('the job did not end');
}

test('a job goes by steps and ends with three attempts that move, as the contract says them', async () => {
  const slow = await startMock({ args: ['--speed', '4'] });
  try {
    const started = await ask('anda cojeando', { seconds: 4 }, slow);
    assert.equal(started.status, 202);
    fits('MusicGestureJob', started.body);
    assert.equal(started.body.state, 'waiting');
    assert.equal(started.body.understood, undefined);
    assert.deepEqual(started.body.attempts.map((a) => a.state), ['making', 'making', 'making']);
    assert.equal((await ask('salta', {}, slow)).status, 409, 'one job at a time');
    const seen = new Set();
    for (let i = 0; i < 100 && !seen.has('making'); i++) {
      seen.add((await slow.json('GET', `${JOBS}/${started.body.id}`)).body.state);
      await sleep(50);
    }
    assert.ok(seen.has('understanding') && seen.has('making'), [...seen].join());
  } finally {
    slow.stop();
  }
  const job = await ended((await ask('anda cojeando')).body.id);
  fits('MusicGestureJob', job);
  assert.equal(job.state, 'done');
  assert.equal(job.understood.you, 'anda cojeando');
  assert.deepEqual(job.there, []);
  assert.deepEqual(job.attempts.map((a) => a.state), ['ready', 'ready', 'ready']);
  const moving = await mock.get(job.attempts[2].preview);
  assert.equal(moving.headers.get('content-type'), 'video/mp4');
  assert.ok((await moving.arrayBuffer()).byteLength > 1000);
});

test('a movement there already is, a thing left out, one that comes out wrong and one that fails', async () => {
  const there = await ended((await ask('se sienta en la silla')).body.id);
  fits('MusicGestureJob', there);
  assert.deepEqual(there.there.map((m) => m.name), ['sit']);
  assert.equal((await mock.get(there.there[0].preview)).headers.get('content-type'), 'video/mp4');
  assert.deepEqual(there.without, ['silla']);
  const wrong = await ended((await ask('baila flamenco')).body.id);
  assert.deepEqual(wrong.attempts.map((a) => a.wrong ?? ''), ['', 'los pies resbalan', '']);
  const failed = await ended((await ask('salta y explota')).body.id);
  fits('MusicGestureJob', failed);
  assert.equal(failed.state, 'failed');
  assert.match(failed.error, /memory/);
  assert.deepEqual(failed.attempts, []);
  const corrected = await ended((await ask('anda', { understood: 'anda despacio con la cabeza baja' })).body.id);
  assert.equal(corrected.understood.you, 'anda despacio con la cabeza baja');
});

test('a job that is stopped keeps what was made, and a second delete forgets it', async () => {
  const slow = await startMock({ args: ['--speed', '50'] });
  try {
    const { id } = (await ask('aplaude', {}, slow)).body;
    // the first movement is made at 13 s of the job: a quarter of a second at this speed
    await sleep(320);
    const stopped = await slow.json('DELETE', `${JOBS}/${id}`);
    assert.equal(stopped.body.state, 'cancelled');
    assert.ok(stopped.body.attempts.length >= 1 && stopped.body.attempts.length < 3, String(stopped.body.attempts.length));
    assert.equal((await slow.json('POST', `${JOBS}/${id}/attempts/1/keep`, { title: 'Aplauso' })).status, 201);
    assert.equal((await slow.json('DELETE', `${JOBS}/${id}`)).status, 204);
    assert.equal((await slow.json('GET', `${JOBS}/${id}`)).status, 404);
  } finally {
    slow.stop();
  }
});

test('what is kept is listed, renamed, exported, imported and deleted', async () => {
  const job = await ended((await ask('hace una reverencia')).body.id);
  assert.equal((await mock.json('POST', `${JOBS}/${job.id}/attempts/1/keep`, { title: ' ' })).status, 422);
  const made = await mock.json('POST', `${JOBS}/${job.id}/attempts/2/keep`, { title: 'Reverencia' });
  assert.equal(made.status, 201);
  fits('MusicGesture', made.body);
  assert.equal(made.body.does, `mine:${made.body.id}`);
  const list = await mock.json('GET', '/api/music-motion/gestures');
  fits('MusicGestureList', list.body);
  assert.equal(list.body.gestures[0].title, 'Reverencia');
  const kept = `/api/music-motion/gestures/kept/${made.body.id}`;
  assert.equal((await mock.json('PATCH', kept, { title: 'Saludo hondo' })).body.title, 'Saludo hondo');
  const file = await mock.json('GET', `${kept}/export`);
  fits('MusicGestureFile', file.body);
  assert.match(file.headers.get('content-disposition'), /attachment/);
  const imported = await mock.json('POST', '/api/music-motion/gestures/import', file.body);
  assert.equal(imported.status, 201, JSON.stringify(imported.body));
  for (const bad of [{ ...file.body, joints: 29 }, { ...file.body, extra: 1 }, { ...file.body, motion: 'AAAA' }, { kind: 'nothing' }]) {
    const refused = await mock.json('POST', '/api/music-motion/gestures/import', bad);
    assert.equal(refused.status, 422);
    assert.ok(refused.body.error.message);
  }
  assert.equal((await mock.get(`${kept}/preview`)).headers.get('content-type'), 'video/mp4');
  assert.equal((await mock.get('/api/music-motion/looks/diagram/gestures/sit/preview')).headers.get('content-type'), 'video/mp4');
  assert.equal((await mock.json('DELETE', kept)).status, 204);
  assert.equal((await mock.json('GET', kept)).status, 404);
});

test('a scene takes a movement of the person, and the film keeps it when it is deleted', async () => {
  const job = await ended((await ask('camina de puntillas')).body.id);
  const { body: kept } = await mock.json('POST', `${JOBS}/${job.id}/attempts/1/keep`, { title: 'De puntillas' });
  const route = '/api/music-motion/pieces/api-mm-drawn-diagram/film-plan';
  const plan = (await mock.json('GET', route)).body.film_plan;
  plan.scenes[0] = { ...plan.scenes[0], does: kept.does };
  const saved = await mock.json('PUT', route, plan);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.film_plan.moves[kept.does].title, 'De puntillas');
  fits('MusicFilmPlan', saved.body.film_plan);
  await mock.json('DELETE', `/api/music-motion/gestures/kept/${kept.id}`);
  const after = (await mock.json('GET', route)).body.film_plan;
  assert.equal(after.scenes[0].does, kept.does);
  assert.equal((await mock.json('PUT', route, after)).status, 200);
  plan.scenes[0] = { ...plan.scenes[0], does: 'mine:nobody' };
  assert.equal((await mock.json('PUT', route, plan)).status, 422);
});

test('a vague sentence is answered with a guess, and says so', async () => {
  const route = '/api/music-motion/pieces/api-mm-drawn-diagram/film-plan/scenes/2/suggest';
  const vague = await mock.json('POST', route, { say: 'más romántico' });
  fits('MusicFilmSuggestion', vague.body);
  assert.equal(vague.body.guessed, true);
  assert.equal((await mock.json('POST', route, { say: 'de noche' })).body.guessed, false);
  assert.equal((await mock.json('POST', route, { say: 'un dragón' })).body.guessed, false);
});

test('without the engine a movement is refused saying what is missing, and each licence is accepted on its own', async () => {
  const bare = await startMock({ env: { MOCK_NO_GESTURE_ENGINE: '1' } });
  try {
    const refused = await ask('anda cojeando', {}, bare);
    assert.equal(refused.status, 503);
    assert.match(refused.body.error.message, /kmd-generate/);
    assert.deepEqual((await bare.json('GET', '/api/environment')).body.gestures, []);
    const entries = (await bare.json('GET', '/api/assets/catalog')).body.entries.filter((e) => e.kind === 'gesture');
    assert.deepEqual(entries.map((e) => [e.installed, e.licence.accepted]), [[false, false], [false, false]]);
    for (const entry of entries) {
      assert.equal((await bare.json('POST', '/api/downloads', { id: entry.id })).status, 400);
      assert.equal((await bare.json('POST', '/api/downloads', { id: entry.id, accept_licence: entry.licence_id })).status, 202);
    }
    assert.equal((await bare.json('GET', '/api/environment')).body.gestures.length, 3);
    assert.equal((await ask('anda cojeando', {}, bare)).status, 202);
  } finally {
    bare.stop();
  }
});

test('a file of the two models is deleted, and then movements cannot be written', async () => {
  const fresh = await startMock();
  try {
    assert.equal((await fresh.json('DELETE', '/api/assets/gesture/kimodo-soma-rp-v1.1-f32.gguf')).status, 204);
    assert.equal((await fresh.json('POST', '/api/music-motion/gestures', { say: 'walks', look: 'miniature' })).status, 503);
  } finally {
    fresh.stop();
  }
});

test('an older server has none of it', async () => {
  const old = await startMock({ env: { MOCK_NO_GESTURES: '1' } });
  try {
    assert.ok(!(await old.json('GET', '/api/music-motion/catalog')).body.features.includes('written-gestures'));
    for (const route of ['gestures', 'gestures/kept/x/preview', 'looks/diagram/gestures/sit/preview']) assert.equal((await old.get(`/api/music-motion/${route}`)).status, 404);
  } finally {
    old.stop();
  }
});
