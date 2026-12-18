// The library of reference voices, the service that speaks them and the cloned voices of a story.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
let none;
let qwen;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
  none = await startMock({ args: ['--speed', '100'], env: { MOCK_CHATBOX: 'none' } });
  qwen = await startMock({ args: ['--speed', '100'], env: { MOCK_CHATBOX: 'qwen3' } });
});
after(async () => {
  await mock.stop();
  await none.stop();
  await qwen.stop();
});

/** A clip as the mock reads it: `LEN=<seconds>` in its first bytes, padded to look like a file. */
const clip = (seconds = 10, size = 4096) => Buffer.concat([Buffer.from(`RIFF....LEN=${seconds}`), Buffer.alloc(size)]);
const put = async (m, id, over = {}, file = clip()) => {
  const form = new FormData();
  const fields = { name: 'Marta', language: 'es', engine: 'qwen3', transcript: 'Hola, soy Marta.', consent: 'true', ...over };
  for (const [k, v] of Object.entries(fields)) if (v !== null) form.set(k, v);
  if (file) form.set('clip', new Blob([file], { type: 'audio/wav' }), 'marta.wav');
  const res = await fetch(`${m.base}/api/voices/chatbox/${id}`, { method: 'PUT', body: form });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const library = (m) => m.json('GET', '/api/voices/chatbox');
const start = (m) => m.json('POST', '/api/music/engines/chatbox/start');
const read = (m, id) => m.json('GET', `/api/projects/${id}/story`);

test('the library starts empty, with the engines that have models and the service stopped, and starts nothing when read', async () => {
  const res = await library(mock);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.voices, []);
  assert.deepEqual(res.body.engines, [{ name: 'chatterbox', installed: true }, { name: 'qwen3', installed: true }]);
  assert.equal(res.body.service.available, false);
  assert.equal(res.body.service.reason, 'not_running');
  assert.equal(res.body.service.container.state, 'stopped');
  assert.equal((await library(mock)).body.service.container.state, 'stopped');
});

test('a voice is refused with 503 not_running while the service is stopped: the server never starts it by itself', async () => {
  const res = await put(mock, 'marta');
  assert.equal(res.status, 503);
  assert.equal(res.body.error.reason, 'not_running');
  assert.match(res.body.error.message, /start it from the Environment screen/);
  assert.deepEqual((await library(mock)).body.voices, []);
  assert.equal((await library(mock)).body.service.container.state, 'stopped');
});

test('a voice is added (201) once the service runs, is listed without its clip, and is replaced (200) keeping one row', async () => {
  assert.equal((await start(mock)).status, 202);
  const created = await put(mock, 'marta');
  assert.equal(created.status, 201);
  assert.equal(created.body.id, 'marta');
  assert.equal(created.body.has_transcript, true);
  assert.equal(created.body.valid, true);
  assert.ok(created.body.consent_at);
  const lib = await library(mock);
  assert.equal(lib.body.service.available, true);
  assert.equal(lib.body.service.container.state, 'running');
  assert.deepEqual(lib.body.voices.map((v) => v.id), ['marta']);
  assert.equal(JSON.stringify(lib.body).includes('clip'), false);
  const replaced = await put(mock, 'marta', { name: 'Marta B', transcript: '' });
  assert.equal(replaced.status, 200);
  const after = (await library(mock)).body.voices;
  assert.equal(after.length, 1);
  assert.deepEqual([after[0].name, after[0].has_transcript], ['Marta B', false]);
});

test('a voice is refused with the server\'s words: no consent, a bad id, a clip that is too short, too long or not audio, a bad engine or language, no clip', async () => {
  for (const [what, id, over, file, status, words] of [
    ['no consent', 'v-a', { consent: 'false' }, undefined, 422, /consent/],
    ['consent left out', 'v-a', { consent: null }, undefined, 422, /consent/],
    ['a bad id', 'Bad_Id', {}, undefined, 422, /not an id/],
    ['too short', 'v-b', {}, clip(2), 422, /lasts 2 seconds and must last 3 to 30/],
    ['too long', 'v-c', {}, clip(45), 422, /lasts 45 seconds/],
    ['not audio', 'v-d', {}, Buffer.from('x'), 422, /not audio/],
    ['a bad engine', 'v-e', { engine: 'bark' }, undefined, 422, /chatterbox or qwen3/],
    ['a bad language', 'v-f', { language: '12' }, undefined, 422, /language code/],
    ['no name', 'v-g', { name: ' ' }, undefined, 422, /name/],
    ['no clip', 'v-h', {}, null, 422, /clip/],
  ]) {
    const res = await put(mock, id, over, file === undefined ? clip() : file);
    assert.equal(res.status, what === 'no clip' ? 422 : status, what);
    assert.match(res.body.error.message, words, what);
  }
  const big = await put(mock, 'v-big', {}, Buffer.concat([Buffer.from('LEN=10'), Buffer.alloc(33 * 1024 * 1024)]));
  assert.equal(big.status, 413);
  assert.deepEqual((await library(mock)).body.voices.map((v) => v.id), ['marta'], 'nothing was added');
});

test('a voice is deleted (204) and a missing one is 404', async () => {
  await start(mock);
  await put(mock, 'temp');
  assert.equal((await mock.json('DELETE', '/api/voices/chatbox/temp')).status, 204);
  assert.equal((await mock.json('DELETE', '/api/voices/chatbox/temp')).status, 404);
  assert.equal((await library(mock)).body.voices.some((v) => v.id === 'temp'), false);
});

test('with no engine that has models the upload is 503 with what to fetch, the engines say so and the service cannot start', async () => {
  const res = await put(none, 'marta');
  assert.equal(res.status, 503);
  assert.equal(res.body.error.reason, 'no_weights');
  assert.match(res.body.error.message, /fetch_models\.sh/);
  const lib = (await library(none)).body;
  assert.deepEqual(lib.engines.map((e) => e.installed), [false, false]);
  assert.equal(lib.service.reason, 'no_weights');
  assert.equal(lib.voices.length, 0);
  assert.equal((await none.json('POST', '/api/music/engines/chatbox/start')).status, 422);
});

test('the service is one more engine: it shows in the engines, starts and stops', async () => {
  const stopped = (await mock.json('GET', '/api/music/engines')).body.engines.chatbox;
  assert.ok(stopped);
  await mock.json('POST', '/api/music/engines/chatbox/stop');
  assert.equal((await mock.json('GET', '/api/music/engines')).body.engines.chatbox.container.state, 'stopped');
  const started = await mock.json('POST', '/api/music/engines/chatbox/start');
  assert.equal(started.status, 202);
  assert.equal(started.body.container.state, 'running');
  assert.equal((await mock.json('GET', '/api/music/engines')).body.engines.chatbox.available, true);
  assert.equal((await mock.json('POST', '/api/music/engines/chatbox/stop')).body.container.state, 'stopped');
});

const TEXT = 'Luna (female) finds a letter under the door and goes to the pier with Teo.';
/** A story with its cast approved, in Spanish: the step Voices is the one the server asks for. */
async function atVoices(m, id) {
  await m.json('POST', '/api/projects', { id });
  const g = await m.json('POST', `/api/projects/${id}/story`, { text: TEXT, mode: 'narrative', language: 'es' });
  await m.json('PUT', `/api/projects/${id}/story/treatment`, { ...g.body.treatment, approved: true });
  const b = await m.json('POST', `/api/projects/${id}/story/beats`, {});
  await m.json('PUT', `/api/projects/${id}/story/beats`, { beats: b.body.plan.beats, approved: true });
  for (const n of ['Luna', 'Teo', 'Pier']) await m.json('POST', `/api/projects/${id}/story/cast/${n}/reference`, {});
  await m.json('POST', `/api/projects/${id}/story/costumes`, {});
  const done = await m.json('POST', `/api/projects/${id}/story/cast/approve`, {});
  assert.equal(done.body.next, 'voices');
}
const choose = (m, id, voices) => m.json('PUT', `/api/projects/${id}/story/voices`, { voices });

test('the voices of the library are offered for the story\'s language, one for each engine with models, and never chosen by the server', async () => {
  await start(mock);
  await put(mock, 'marta');
  await put(mock, 'john', { name: 'John', language: 'en' });
  await atVoices(mock, 'c-offer');
  const view = (await mock.json('GET', '/api/projects/c-offer/story/voices')).body;
  assert.deepEqual(view.offered.chatbox.map((c) => c.voice), ['chatbox:marta@chatterbox', 'chatbox:marta@qwen3']);
  assert.deepEqual(view.offered.chatbox.map((c) => c.engine), ['chatterbox', 'qwen3']);
  assert.equal(view.offered.chatbox[1].label, 'Marta (Qwen3-TTS)');
  assert.equal(view.offered.chatbox[0].gender, undefined);
  const given = (await mock.json('POST', '/api/projects/c-offer/story/voices')).body;
  assert.ok(given.members.every((m) => !m.voice || !m.voice.voice.startsWith('chatbox:')));
  const only = (await qwen.json('GET', '/api/voices/chatbox')).body;
  assert.equal(only.engines.find((e) => e.name === 'chatterbox').installed, false);
});

test('a member takes a cloned voice mixed with Piper ones, shows its label, and goes back to Piper', async () => {
  await atVoices(mock, 'c-pick');
  const res = await choose(mock, 'c-pick', { Luna: { voice: 'chatbox:marta@qwen3', speaker: 0 }, Teo: { voice: 'voices/es_ES-sharvard-medium.onnx' } });
  assert.equal(res.status, 200);
  const luna = res.body.members.find((m) => m.name === 'Luna');
  assert.deepEqual(luna.voice, { voice: 'chatbox:marta@qwen3' });
  assert.equal(luna.label, 'Marta (Qwen3-TTS)');
  assert.equal(res.body.members.find((m) => m.name === 'Teo').voice.voice, 'voices/es_ES-sharvard-medium.onnx');
  const back = await choose(mock, 'c-pick', { Luna: { voice: 'voices/es_MX-ald-medium.onnx' }, Teo: { voice: 'voices/es_ES-sharvard-medium.onnx' } });
  assert.equal(back.body.members.find((m) => m.name === 'Luna').voice.voice, 'voices/es_MX-ald-medium.onnx');
});

test('a cloned voice that is not in the library, whose engine has no models or has a speaker it lacks is 422 and changes nothing', async () => {
  await atVoices(mock, 'c-bad');
  await choose(mock, 'c-bad', { Luna: { voice: 'voices/es_MX-ald-medium.onnx' } });
  assert.equal((await choose(mock, 'c-bad', { Luna: { voice: 'chatbox:nobody@qwen3' } })).status, 422);
  assert.equal((await choose(mock, 'c-bad', { Luna: { voice: 'chatbox:marta@qwen3', speaker: 1 } })).status, 422);
  await start(qwen);
  await put(qwen, 'marta');
  await atVoices(qwen, 'c-eng');
  const res = await choose(qwen, 'c-eng', { Luna: { voice: 'chatbox:marta@chatterbox' } });
  assert.equal(res.status, 422);
  assert.match(res.body.error.message, /no models/);
  assert.equal((await mock.json('GET', '/api/projects/c-bad/story/voices')).body.members[0].voice.voice, 'voices/es_MX-ald-medium.onnx');
});

test('a story that names a cloned voice the library no longer has lists it in missing_voices, says it in the faults and keeps asking for the voices', async () => {
  await start(mock);
  await put(mock, 'temp-voice');
  await atVoices(mock, 'c-gone');
  await choose(mock, 'c-gone', { Luna: { voice: 'chatbox:temp-voice@qwen3' }, Teo: { voice: 'voices/es_ES-sharvard-medium.onnx' } });
  assert.equal((await read(mock, 'c-gone')).body.missing_voices, undefined);
  await mock.json('DELETE', '/api/voices/chatbox/temp-voice');
  const story = (await read(mock, 'c-gone')).body;
  assert.deepEqual(story.missing_voices, ['temp-voice']);
  assert.equal(story.next, 'voices');
  const view = (await mock.json('GET', '/api/projects/c-gone/story/voices')).body;
  assert.match(view.faults[0], /Luna is not available/);
});

test('listening: a cloned voice answers a WAV while the service runs and 503 not_running while it is stopped; not in the library is 404, no models 503, a long text 400', async () => {
  await mock.json('POST', '/api/music/engines/chatbox/stop');
  const stopped = await mock.json('POST', '/api/tts/preview', { text: 'Hola.', voice: 'chatbox:marta@qwen3' });
  assert.equal(stopped.status, 503);
  assert.equal(stopped.body.error.reason, 'not_running');
  assert.equal((await library(mock)).body.service.container.state, 'stopped');
  await start(mock);
  const ok = await mock.send('POST', '/api/tts/preview', { text: 'Hola.', voice: 'chatbox:marta@qwen3' });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'audio/wav');
  assert.equal((await mock.json('POST', '/api/tts/preview', { text: 'Hola.', voice: 'chatbox:nobody' })).status, 404);
  assert.equal((await mock.json('POST', '/api/tts/preview', { text: 'x'.repeat(601), voice: 'chatbox:marta@qwen3' })).status, 400);
  assert.equal((await none.json('POST', '/api/tts/preview', { text: 'Hola.', voice: 'chatbox:marta@qwen3' })).status, 404);
  await start(qwen);
  await put(qwen, 'marta');
  assert.equal((await qwen.json('POST', '/api/tts/preview', { text: 'Hola.', voice: 'chatbox:marta@chatterbox' })).status, 503);
});
