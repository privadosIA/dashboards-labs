// A song of the person's own: the route and its refusals, the uploads it needs, the track it writes, and the song in the manifest and the library once the run ends.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
});
after(() => mock.stop());

const upload = (project, name) => fetch(`${mock.base}/api/projects/${project}/sources/${name}`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.from('ID3 a song') });
const add = (project, body) => mock.json('POST', `/api/projects/${project}/songs/own`, body);
const wait = async (fn) => {
  for (let i = 0; i < 100; i++) {
    const v = await fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('timed out');
};

test('an uploaded song is listed among the sources of a music project', async () => {
  assert.equal((await upload('demo-musica', 'mi-cancion.mp3')).status, 201);
  const list = (await mock.json('GET', '/api/projects/demo-musica/sources')).body.sources;
  assert.deepEqual(list.filter((s) => s.name === 'mi-cancion.mp3').map((s) => s.kind), ['audio']);
  assert.equal((await upload('demo-musica', 'mi-cancion.mp3')).status, 409);
});

test('the rights have to be the JSON true, and nothing is written without them', async () => {
  for (const rights of [undefined, 'true', 1, false]) {
    const res = await add('demo-musica', { source: 'mi-cancion.mp3', title: 'Mi canción', ...(rights === undefined ? {} : { rights_confirmed: rights }) });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.reason, 'rights_confirmation_required');
  }
  const yaml = (await mock.json('GET', '/api/projects/demo-musica')).body;
  assert.ok(!JSON.stringify(yaml).includes('own_song'));
});

test('the other refusals: no project, not a music project, no source, not an MP3 or WAV, an id in use', async () => {
  const ok = { title: 'x', rights_confirmed: true };
  assert.equal((await add('nope', { ...ok, source: 'a.mp3' })).status, 404);
  assert.equal((await add('demo', { ...ok, source: 'a.mp3' })).status, 422);
  assert.equal((await add('demo-musica', { ...ok, source: 'missing.mp3' })).status, 422);
  await upload('demo-musica', 'disco.flac');
  const flac = await add('demo-musica', { ...ok, source: 'disco.flac' });
  assert.equal(flac.status, 422);
  assert.match(flac.body.error.message, /convert/i);
  assert.equal((await add('demo-musica', { ...ok, source: 'mi-cancion.mp3', track_id: 'tema1' })).status, 409);
});

test('adding it writes the track, starts a run of only that track and lists the song when the run ends', async () => {
  const res = await add('demo-musica', { source: 'mi-cancion.mp3', title: 'Mi canción', lyrics: '[Verse]\nHola', vocal_language: 'es', rights_confirmed: true, client: 'dashboard-full' });
  assert.equal(res.status, 202);
  assert.equal(res.body.track_id, 'mi-cancion');
  assert.equal(res.body.variant, 0);
  const run = (await mock.json('GET', `/api/runs/${res.body.run_id}`)).body.run;
  assert.equal(run.only, 'mi-cancion');
  assert.equal((await add('demo-musica', { source: 'mi-cancion.mp3', title: 'Mi canción', rights_confirmed: true })).status, 409, 'a run is active or the song is already there');
  await wait(async () => (await mock.json('GET', `/api/runs/${res.body.run_id}`)).body.run.state === 'succeeded');
  const manifest = (await mock.json('GET', '/api/projects/demo-musica/artifacts/out/demo-musica/manifest.json')).body;
  const entry = manifest.tracks.find((t) => t.track_id === 'mi-cancion');
  assert.equal(entry.origin, 'own');
  assert.equal(entry.lyrics_sung, '[Verse]\nHola');
  const library = (await mock.json('GET', '/api/library/songs?page_size=100')).body;
  const song = library.find((s) => s.key === 'demo-musica/mi-cancion/0');
  assert.equal(song.origin, 'own');
  assert.equal(song.generator, '');
});

test('a second song with the same title gets another id', async () => {
  await upload('demo-musica', 'otra.wav');
  await wait(async () => !(await mock.json('GET', '/api/runs')).body.some((r) => ['queued', 'running'].includes(r.state)));
  const res = await add('demo-musica', { source: 'otra.wav', title: 'Mi canción', rights_confirmed: true });
  assert.equal(res.status, 202);
  assert.equal(res.body.track_id, 'mi-cancion-2');
});

test('a video made on an own song is opened with the song to bring', async () => {
  const bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42'), Buffer.from('VERITMO-MOCK:ownsong')]);
  const res = await fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: bytes });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(body.sources.map((s) => [s.kind, s.title, s.state]), [['song', 'Mi canción', 'bring']]);
  assert.ok(body.report.some((l) => /cannot download|nobody can download/.test(l)));
  const plain = await fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('VERITMO-MOCK:picture')]) });
  assert.equal((await plain.json()).sources, undefined);
});
