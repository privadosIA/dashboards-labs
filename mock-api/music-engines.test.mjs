// The six song generators: the machine's verdict for each, what is installed, the licences of the three audio.cpp ones accepted before their download, and
// what a music run is refused for.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
let small;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'], env: { MOCK_HOSTED: '1' } });
  small = await startMock({ args: ['--speed', '100'], env: { MOCK_MACHINE: 'small', MOCK_AUDIOCPP: 'missing' } });
});
after(() => {
  mock.stop();
  small.stop();
});

const verdicts = async (m) => Object.fromEntries((await m.json('GET', '/api/machine')).body.areas.find((a) => a.id === 'music').verdicts.map((v) => [v.id, v]));
const environment = async (m = mock) => (await m.json('GET', '/api/environment')).body;
const entry = async (id) => (await mock.json('GET', '/api/assets/catalog')).body.entries.find((e) => e.id === id);
const song = (generator, track, id) => ({ id, yaml: `output:\n  mode: music\ndefaults:\n  music:\n    generator: ${generator}\ntracks:\n  - ${JSON.stringify({ id: 'a', title: 'A', prompt: 'x', ...track })}\n` });
const run = async (id, generator, track) => {
  assert.equal((await mock.json('POST', '/api/projects', { id })).status, 201);
  assert.equal((await mock.json('PUT', `/api/projects/${id}/config`, { yaml: song(generator, track, id).yaml })).status, 200);
  return mock.json('POST', `/api/projects/${id}/runs`, { mode: 'music' });
};

test('the machine says, for each of the six generators, whether it fits, with the reason in both languages', async () => {
  const rows = await verdicts(mock);
  assert.deepEqual(Object.keys(rows).sort(), ['music.ace-music', 'music.acestep', 'music.diffrhythm2', 'music.heartmula-3b', 'music.stable-audio', 'music.yue2']);
  assert.equal(rows['music.ace-music'].verdict, 'yes');
  const small8 = await verdicts(small);
  assert.equal(small8['music.ace-music'].verdict, 'no');
  assert.match(small8['music.ace-music'].reason.en, /needs 8.1 GB/);
  assert.match(small8['music.ace-music'].reason.es, /necesita 8.1 GB/);
  assert.equal(small8['music.yue2'].verdict, 'tight');
});

test('nothing of audio.cpp is installed at the start, and the program is present or missing', async () => {
  const env = await environment();
  assert.deepEqual(env.music_engines, { 'ace-music': [], yue2: [], 'stable-audio': [] });
  assert.equal(env.binaries.find((b) => b.name === 'audiocpp_cli').present, true);
  assert.equal((await environment(small)).binaries.find((b) => b.name === 'audiocpp_cli').present, false);
});

test('the six models are in the catalog with their licence, none accepted', async () => {
  const ids = ['music-ace-music-flash-q8', 'music-ace-music-flash-q4', 'music-yue2-3b-q8', 'music-stable-audio-3-small-music', 'music-stable-audio-3-small-sfx', 'music-stable-audio-3-medium'];
  for (const id of ids) {
    const e = await entry(id);
    assert.ok(e, id);
    assert.equal(e.installed, false);
    assert.equal(e.licence.accepted, false);
    assert.equal(e.licence.id, e.licence_id);
  }
  assert.equal((await entry('music-yue2-3b-q8')).licence.commercial, 'no');
});

test('a model is refused until the request carries its licence, and then it installs and shows in music_engines', async () => {
  const refused = await mock.json('POST', '/api/downloads', { id: 'music-yue2-3b-q8' });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error.reason, 'licence_acceptance_required');
  assert.equal((await mock.json('POST', '/api/downloads', { id: 'music-yue2-3b-q8', accept_licence: 'another' })).status, 400);
  assert.deepEqual((await environment()).music_engines.yue2, []);
  const ok = await mock.json('POST', '/api/downloads', { id: 'music-yue2-3b-q8', accept_licence: 'yue2-cc-by-nc' });
  assert.equal(ok.status, 202);
  assert.deepEqual((await environment()).music_engines.yue2.map((f) => f.name), ['yue2-3b-q8_0.gguf']);
  const installed = await entry('music-yue2-3b-q8');
  assert.equal(installed.installed, true);
  assert.equal(installed.licence.accepted, true);
});

test('the ACE Music notice appears once it is installed and the server answers to other hosts', async () => {
  assert.deepEqual((await environment()).notices, []);
  assert.equal((await mock.json('POST', '/api/downloads', { id: 'music-ace-music-flash-q8', accept_licence: 'ace-music-v1-flash-community' })).status, 202);
  assert.match((await environment()).notices[0], /ACE Music/);
});

test('a run is refused for a generator with no model, and for what its generator does not do', async () => {
  const none = await run('t-none', 'stable-audio', {});
  assert.equal(none.status, 422);
  assert.match(none.body.error.message, /stable-audio has no model/);

  assert.equal((await run('t-yue-ok', 'yue2', { lyrics: '[Verse]\nla la' })).status, 202);
  const instrumental = await run('t-yue-inst', 'yue2', { instrumental: true });
  assert.equal(instrumental.status, 422);
  assert.match(instrumental.body.error.message, /tracks\[0\]\.lyrics: yue2 makes no instrumentals/);
  assert.match((await run('t-yue-ref', 'yue2', { lyrics: 'x', reference: 'a.mp3' })).body.error.message, /tracks\[0\]\.reference: yue2 does not make covers/);
  assert.match((await run('t-ace-long', 'ace-music', { duration_seconds: 700 })).body.error.message, /600 s at most/);
  assert.equal((await run('t-ace-ok', 'ace-music', { duration_seconds: 60 })).status, 202);
  assert.match((await run('t-bad', 'nope', {})).body.error.message, /is not one of/);
});

test('without the program a generator of audio.cpp is refused, and the others still run', async () => {
  const id = 't-small';
  await small.json('POST', '/api/projects', { id });
  await small.json('PUT', `/api/projects/${id}/config`, { yaml: song('ace-music', {}, id).yaml });
  const refused = await small.json('POST', `/api/projects/${id}/runs`, { mode: 'music' });
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /needs bin\/audiocpp_cli/);
  await small.json('POST', '/api/projects', { id: 't-heart' });
  await small.json('PUT', '/api/projects/t-heart/config', { yaml: song('heartmula', {}, 't-heart').yaml });
  assert.equal((await small.json('POST', '/api/projects/t-heart/runs', { mode: 'music' })).status, 202);
});

test('the music assistant writes a style and lyrics, only the style for an instrumental song, tags for the engines that read tags, and refuses what the model refuses', async () => {
  const sentence = await mock.json('POST', '/api/assist', { task: 'music', text: 'a calm song about the sea', generator: 'ace-step' });
  assert.equal(sentence.status, 200);
  assert.match(sentence.body.caption, /about a calm song about/);
  assert.match(sentence.body.lyrics, /^\[verse\]/);
  assert.equal(sentence.body.tags, undefined);

  const instrumental = await mock.json('POST', '/api/assist', { task: 'music', text: 'a calm song', generator: 'ace-step', instrumental: true });
  assert.equal(instrumental.body.lyrics, '');

  const tagged = await mock.json('POST', '/api/assist', { task: 'music', text: 'a calm song', generator: 'heartmula' });
  assert.match(tagged.body.tags, /, /);

  const refused = await mock.json('POST', '/api/assist', { task: 'music', text: 'please refuse this' });
  assert.equal(refused.status, 422);
  assert.equal(refused.body.error.code, 'assist_refused');
});

test('the recognisers say the words can always be read and the sound is a service that may be stopped; listening gives a style and what was measured', async () => {
  const { recognizers } = (await mock.json('GET', '/api/music/recognizers')).body;
  assert.deepEqual(recognizers.map((r) => [r.id, r.available]), [['whisper', true], ['clap', false], ['muq', true]]);
  assert.equal(recognizers[1].reason, 'not_running');

  const heard = await fetch(`${mock.base}/api/assist/listen?method=whisper`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: new Uint8Array([1, 2, 3]) });
  assert.equal(heard.status, 200);
  const body = await heard.json();
  assert.ok(body.style && body.bpm && body.keyscale);
  assert.deepEqual(body.heard, ['lo-fi', 'chill', 'piano']);
});
