// A lyric video over a video of the person's: the route, its refusals, the piece it makes and the lock of its video item.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
let bare;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
  bare = await startMock({ args: ['--speed', '100'], env: { MOCK_OWN_VIDEO: 'noffmpeg' } });
});
after(async () => {
  await mock.stop();
  await bare.stop();
});

const clip = (m, project, name) => fetch(`${m.base}/api/projects/${project}/sources/${name}?as=clip`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.from('mp4 bytes') });
const make = (m, project, body) => m.json('POST', `/api/projects/${project}/songs/own-video`, body);
const ok = { rights_confirmed: true, client: 'dashboard-full' };
/** Makes the lyric video once the run of the one before has ended (a project takes one run at a time). */
const makeWhenFree = async (m, project, body) => {
  for (let i = 0; i < 100; i++) {
    const res = await make(m, project, body);
    if (res.status !== 409) return res;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('the project stayed busy');
};

test('an uploaded clip is listed as a video among the sources of a music project, and a name is not taken twice', async () => {
  assert.equal((await clip(mock, 'demo-musica', 'banda.mp4')).status, 201);
  assert.equal((await clip(mock, 'demo-musica', 'banda.mp4')).status, 409);
  const list = (await mock.json('GET', '/api/projects/demo-musica/sources')).body.sources;
  assert.deepEqual(list.filter((s) => s.name === 'banda.mp4').map((s) => s.kind), ['video']);
});

test('the rights have to be the JSON true, and nothing is written without them', async () => {
  for (const rights of [undefined, 'true', 1, false]) {
    const res = await make(mock, 'demo-musica', { clip: 'banda.mp4', ...(rights === undefined ? {} : { rights_confirmed: rights }) });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.reason, 'rights_confirmation_required');
  }
  assert.ok(!JSON.stringify((await mock.json('GET', '/api/projects/demo-musica')).body).includes('own_video'));
});

test('the other refusals: no project, not a music project, no clip, a style, a veil, a style of music that is not there, no sound', async () => {
  assert.equal((await make(mock, 'nope', { clip: 'banda.mp4', ...ok })).status, 404);
  assert.equal((await make(mock, 'demo', { clip: 'banda.mp4', ...ok })).status, 422);
  assert.equal((await make(mock, 'demo-musica', { clip: 'ausente.mp4', ...ok })).status, 422);
  assert.equal((await make(mock, 'demo-musica', { clip: 'banda.mp4', verse_style: 'neon', ...ok })).status, 422);
  assert.equal((await make(mock, 'demo-musica', { clip: 'banda.mp4', scrim: 0.9, ...ok })).status, 422);
  assert.equal((await make(mock, 'demo-musica', { clip: 'banda.mp4', preset: 'nunca', ...ok })).status, 422);
  await clip(mock, 'demo-musica', 'mudo.mp4');
  const mute = await make(mock, 'demo-musica', { clip: 'mudo.mp4', ...ok });
  assert.equal(mute.status, 422);
  assert.match(mute.body.error.message, /has no sound: there is nothing to time the words on/);
});

test('without ffmpeg the answer is 503', async () => {
  await clip(bare, 'demo-musica', 'banda.mp4');
  assert.equal((await make(bare, 'demo-musica', { clip: 'banda.mp4', ...ok })).status, 503);
});

let piece;
let locked;
test('a lyric video: the answer, the piece over the video and its locked item', async () => {
  const res = await make(mock, 'demo-musica', { clip: 'banda.mp4', title: 'La banda', lyrics: '[verse]\nuna linea\notra linea', transcribe: false, scrim: 0.3, ...ok });
  assert.equal(res.status, 202);
  assert.deepEqual(Object.keys(res.body).sort(), ['piece_id', 'run_id', 'track_id']);
  assert.equal(res.body.track_id, 'la-banda');
  piece = (await mock.json('GET', `/api/music-motion/pieces/${res.body.piece_id}`)).body;
  assert.equal(piece.own_video, 'banda.mp4');
  assert.equal(piece.song_map.words_estimated, true);
  locked = piece.script.video;
  assert.equal(locked.length, 1);
  assert.deepEqual({ ...locked[0], end: 0 }, { id: 'own-video', clip: 'banda.mp4', start: 0, end: 0, clip_start: 0, clip_speed: 1, scrim: 0.3, locked: true });
  assert.ok(locked[0].end > 0);
  const sources = (await mock.json('GET', '/api/projects/demo-musica/sources')).body.sources.map((s) => s.name);
  assert.ok(sources.includes('banda.wav'));
});

test('with transcribe the words are heard before the answer, and a noisy video says they were not', async () => {
  await clip(mock, 'demo-musica', 'otra.mp4');
  const heard = await makeWhenFree(mock, 'demo-musica', { clip: 'otra.mp4', title: 'Otra', lyrics: 'hola mundo', ...ok });
  assert.equal(heard.status, 202);
  const p = (await mock.json('GET', `/api/music-motion/pieces/${heard.body.piece_id}`)).body;
  assert.equal(p.song_map.words_estimated, false);
  await clip(mock, 'demo-musica', 'noisy.mp4');
  const noisy = await makeWhenFree(mock, 'demo-musica', { clip: 'noisy.mp4', title: 'Ruido', lyrics: 'hola mundo', ...ok });
  assert.equal(noisy.status, 202);
  assert.match(noisy.body.words_note, /no words were heard/);
});

const put = (script) => mock.json('PUT', `/api/music-motion/pieces/${piece.id}/script`, script);
const withItem = (change) => ({ ...piece.script, video: [{ ...locked[0], ...change }] });

test('the locked item cannot be moved, lengthened, unlocked, replayed or removed; its end can come in and its veil change', async () => {
  const moved = await put(withItem({ start: 2, end: locked[0].end }));
  assert.equal(moved.status, 422);
  assert.equal(moved.body.error.message, 'video item "own-video" is locked: it cannot be moved (it starts at 0.00 s)');
  assert.equal((await put(withItem({ end: locked[0].end + 5 }))).status, 422);
  assert.equal((await put(withItem({ locked: false }))).status, 422);
  assert.equal((await put(withItem({ clip_speed: 2 }))).status, 422);
  assert.equal((await put({ ...piece.script, video: [] })).status, 422);
  assert.equal((await put(withItem({ end: locked[0].end - 4, scrim: 0.5 }))).status, 200);
  const now = (await mock.json('GET', `/api/music-motion/pieces/${piece.id}`)).body.script.video[0];
  assert.equal(now.scrim, 0.5);
  assert.equal(now.locked, true);
});

test('nothing may overlap the locked item, and a client cannot lock an item', async () => {
  const end = (await mock.json('GET', `/api/music-motion/pieces/${piece.id}`)).body.script.video[0].end;
  const over = await put({ ...piece.script, video: [{ ...locked[0], end }, { id: 'extra', clip: 'banda.mp4', start: end - 1, end: end + 2 }] });
  assert.equal(over.status, 422);
  assert.match(over.body.error.message, /overlaps "own-video"/);
  const after = await put({ ...piece.script, video: [{ ...locked[0], end }, { id: 'extra', clip: 'banda.mp4', start: end, end: end + 2 }] });
  assert.equal(after.status, 200);
  const forged = await put({ ...piece.script, video: [{ ...locked[0], end }, { id: 'extra', clip: 'banda.mp4', start: end, end: end + 2, locked: true }] });
  assert.equal(forged.status, 422);
});

test('a run carries the memory mode: low for the marker project, normal for the rest', async () => {
  await mock.json('POST', '/api/projects', { id: 'lowmem-demo' });
  const low = await mock.json('POST', '/api/projects/lowmem-demo/runs', {});
  assert.equal(low.status, 202);
  assert.equal(low.body.run.memory, 'low');
  const list = (await mock.json('GET', '/api/runs')).body.runs ?? (await mock.json('GET', '/api/runs')).body;
  assert.equal(list.find((r) => r.id === low.body.run.id).memory, 'low');
  assert.ok(list.filter((r) => r.project !== 'lowmem-demo').every((r) => r.memory === undefined || r.memory === 'normal'));
});
