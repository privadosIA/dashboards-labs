// The videoclip of the mock: the chop, the director, the cast, the project with its continuity and the cache, with the server's refusals.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { configProblems, sample } from './videoclip.mjs';

let m;
before(async () => {
  m = await startMock({ args: ['--speed', '100'] });
});
after(() => m.stop());

const S = '/api/projects/demo-musica/songs/track-1/0';
const post = (path, body) => m.json('POST', `${S}${path}`, body);
const put = (path, body) => m.json('PUT', `${S}${path}`, body);
const TREATMENT = { logline: 'A runner in the rain', look: { palette: 'blue, pink' }, arc: 'alone, then joined', cast: [{ name: 'Evan', description: 'tall, silver jacket', singer: true }, { name: 'Mara', description: 'red coat' }] };

test('a song of the library is chopped; the project must be a music one and the pair must exist', async () => {
  assert.equal((await m.json('POST', '/api/projects/nope/songs/track-1/0/chop', {})).status, 404);
  await m.json('POST', '/api/projects', { id: 'plain' });
  const notMusic = await m.json('POST', '/api/projects/plain/songs/track-1/0/chop', {});
  assert.equal(notMusic.status, 422);
  assert.equal(notMusic.body.error.message, 'project plain is not a music project');
  const wrong = await m.json('POST', '/api/projects/demo-musica/songs/other/0/chop', {});
  assert.equal(wrong.body.error.message, 'track other has no version 0 among the songs of the project');
});

test('the chop answers the manifest, trims a silent end by default and keeps it as an outro on request', async () => {
  const trim = await post('/chop', {});
  assert.equal(trim.status, 200);
  assert.equal(trim.body.folder, 'out/chop/track-1_v1');
  const { cut, pieces, seconds } = trim.body.manifest;
  assert.equal(cut.silence.trimmed, true);
  assert.equal(cut.silence.song_samples, 48 * 44100);
  assert.ok(seconds < 48);
  assert.ok(pieces.every((p) => !p.outro));
  assert.ok(pieces.every((p) => p.frames === Math.round(p.seconds * 25)));
  const outro = await post('/chop', { tail: 'outro' });
  const last = outro.body.manifest.pieces.at(-1);
  assert.equal(last.outro, true);
  assert.equal(last.section, 'outro');
  assert.equal(outro.body.manifest.cut.silence.trimmed, false);
  assert.equal(outro.body.manifest.seconds, 48);
});

test('a song with no silent end reports none, and a chop with bad choices is a 422', async () => {
  const quiet = await m.json('POST', '/api/projects/morning-light/songs/track-1/0/chop', {});
  assert.equal(quiet.body.manifest.cut.silence, undefined);
  assert.equal((await post('/chop', { way: 'fixed' })).status, 422);
  assert.equal((await post('/chop', { audio: 'flac' })).status, 422);
  assert.equal((await post('/chop', { tail: 'cut' })).status, 422);
});

test('the pieces.json is served from the artifacts with what the director wrote', async () => {
  await post('/chop', {});
  const r = await m.json('GET', '/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json');
  assert.equal(r.status, 200);
  assert.ok(r.body.pieces.length > 1);
  assert.equal((await m.json('GET', '/api/projects/morning-light/artifacts/out/chop/track-1_v9/pieces.json')).status, 404);
});

test('the treatment is written, saved and approved; the prompts need it approved', async () => {
  await post('/chop', {});
  assert.equal((await post('/chop/prompts', {})).status, 422);
  const written = await post('/chop/treatment', { idea: 'a runner', provider: 'p', model: 'x' });
  assert.equal(written.body.direction.treatment.approved, false);
  assert.equal(written.body.direction.treatment.provider, 'p');
  assert.equal((await put('/chop/treatment', { ...TREATMENT, look: {} })).body.error.message, 'a treatment needs a logline, a palette and an arc');
  const saved = await put('/chop/treatment', { ...TREATMENT, approved: true });
  assert.equal(saved.body.direction.treatment.by, 'user');
  const prompts = await post('/chop/prompts', {});
  assert.equal(prompts.status, 200);
  assert.equal(prompts.body.written, prompts.body.pieces);
  const one = await m.json('PUT', `${S}/chop/prompts/2`, { image_prompt: 'a new picture' });
  assert.equal(one.body.direction.pieces[1].image_prompt, 'a new picture');
  assert.equal(one.body.direction.pieces[1].by, 'user');
  assert.equal((await m.json('PUT', `${S}/chop/prompts/2`, { image_prompt: '' })).status, 422);
  assert.equal((await m.json('PUT', `${S}/chop/prompts/99`, { image_prompt: 'x' })).status, 404);
  const again = await m.json('POST', `${S}/chop/prompts/3/rewrite`, { instruction: 'darker' });
  assert.match(again.body.direction.pieces[2].image_prompt, /darker/);
  const long = await m.json('POST', `${S}/chop/prompts/3/rewrite`, { instruction: 'x'.repeat(601) });
  assert.equal(long.status, 400);
});

const DRY = { yaml: 'project: x\n', dry_run: true, lyrics: 'none' };

test('the cast: a picture each, approval, and any change takes the approval back', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await put('/chop/treatment', { ...TREATMENT, approved: true });
  const none = await post('/chop/cast/approve');
  assert.equal(none.body.error.message, 'the cast member "Evan" has no reference picture yet: generate it or upload yours');
  const drawn = await post('/chop/cast/Evan/reference', {});
  assert.equal(drawn.body.direction.treatment.cast[0].reference_source, 'generated');
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const up = await m.send('PUT', `${S}/chop/cast/Mara/reference`, png).then(() => fetch(`${m.base}${S}/chop/cast/Mara/reference`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png }));
  assert.equal(up.status, 200);
  assert.equal((await up.json()).direction.treatment.cast[1].reference_source, 'own');
  const bad = await fetch(`${m.base}${S}/chop/cast/Mara/reference`, { method: 'PUT', headers: { 'content-type': 'image/gif' }, body: png });
  assert.equal(bad.status, 422);
  const picture = await fetch(`${m.base}${S}/chop/cast/Evan%20/reference`);
  assert.equal(picture.status, 404);
  const seen = await fetch(`${m.base}${S}/chop/cast/Evan/reference`);
  assert.equal(seen.headers.get('content-type'), 'image/png');
  assert.equal((await post('/chop/cast/approve')).body.direction.treatment.cast_approved, true);
  assert.equal((await post('/chop/cast/Evan/reference', {})).body.direction.treatment.cast_approved, undefined);
  const kept = await put('/chop/treatment', { ...TREATMENT, approved: true });
  assert.equal(kept.body.direction.treatment.cast[0].reference, 'cast-evan.png');
});

test('the project is refused with the server texts while the continuity lacks what it needs', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  const refusal = async (body) => (await post('/chop/project', { ...DRY, ...body })).body.error?.message;
  assert.equal(await refusal({ continuity: 'sideways' }), 'continuity "sideways" is not look, cast, continuous or keyframes');
  assert.equal(await refusal({ continuity: 'cast' }), 'the cast member "Evan" has no reference picture yet: generate it or upload yours');
  await post('/chop/cast/Evan/reference', {});
  await post('/chop/cast/Mara/reference', {});
  assert.equal(await refusal({ continuity: 'cast' }), 'the reference pictures of the cast are not approved yet: look at them and approve them');
  assert.equal(await refusal({ pieces: { 1: { kind: 'picture', clip_audio: true } } }), 'piece 1: clip_audio only applies to a piece of kind clip');
  await post('/chop/cast/approve');
  assert.equal((await post('/chop/project', { ...DRY, continuity: 'cast' })).status, 200);
});

test('without a treatment the cast and continuous are refused', async () => {
  await m.json('POST', '/api/projects/morning-light/songs/track-1/0/chop', {});
  const r = await m.json('POST', '/api/projects/morning-light/songs/track-1/0/chop/project', { ...DRY, continuity: 'continuous' });
  assert.equal(r.body.error.message, 'continuity continuous needs the treatment of the video: write it and its cast first');
});

test('continuous: pieces that show the cast start a chain, the others go on from the last clip, like the real sample', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await post('/chop/cast/Evan/reference', {});
  await post('/chop/cast/Mara/reference', {});
  await post('/chop/cast/approve');
  const r = await post('/chop/project', { ...DRY, continuity: 'continuous', chain_clips: 20 });
  assert.equal(r.status, 200);
  const real = sample().project;
  assert.deepEqual(Object.keys(r.body).filter((k) => k !== 'warnings').sort(), Object.keys(real).sort());
  assert.ok(r.body.warnings.some((w) => /treatment is not approved/.test(w)));
  // the sample predates `chain_clips`: a piece of a continuous project says how many clips its chain has after it
  assert.deepEqual(Object.keys(r.body.pieces[0]).filter((k) => k !== 'chain_clips').sort(), Object.keys(real.pieces[0]).sort());
  assert.equal(r.body.pieces[0].chain_clips, r.body.pieces[0].scenes.length);
  assert.equal(r.body.pieces[1].chain_clips, r.body.pieces[0].scenes.length + r.body.pieces[1].scenes.length);
  const [p1, p2, p3, p4] = r.body.pieces;
  assert.equal(p1.cast, 'Evan');
  assert.equal(p1.continues, undefined);
  assert.equal(p2.continues, p1.scenes.at(-1));
  assert.equal(p3.continues, p2.scenes.at(-1));
  assert.equal(p4.cast, 'Evan');
  assert.equal(p4.continues, undefined);
  assert.ok(r.body.shots.every((s) => s.scene && s.piece && s.end > s.start));
  assert.match(r.body.yaml, /retouch: "cast-evan.png"/);
  assert.match(r.body.yaml, /depends_on: "p001a"/);
});

test('creating the project keeps it, refuses a repeated id, and its config has depends_on and retouch', async () => {
  await post('/chop', {});
  const made = await post('/chop/project', { yaml: 'project: x\n', id: 'clip-1' });
  assert.equal(made.status, 201);
  assert.equal(made.body.id, 'clip-1');
  assert.equal((await post('/chop/project', { yaml: 'project: x\n', id: 'clip-1' })).status, 409);
  const cfg = await m.json('GET', '/api/projects/clip-1/config');
  assert.ok(cfg.body.parsed.scenes.length > 1);
  assert.ok(cfg.body.parsed.scenes.some((s) => s.depends_on));
});

test('the config of a project refuses what a chained scene cannot carry, one line per scene', async () => {
  const bad = (scenes) => configProblems(scenes);
  const base = [{ id: 'a', animate: true, prompt: 'x' }];
  assert.equal(bad([...base, { id: 'b', animate: true, depends_on: 'a', image: 'p.png' }]), 'config: scene "b": depends_on takes the first picture from the scene it goes on from: it cannot have image, clip, init_image, a motion graphic or a Blender scene');
  assert.equal(bad([...base, { id: 'b', animate: true, depends_on: 'a', end_image: 'p.png' }]), 'config: scene "b": depends_on cannot be combined with end_image or references');
  assert.equal(bad([...base, { id: 'b', animate: true, depends_on: 'a', retouch: 'c.png' }]), 'config: scene "b": retouch draws the first picture of the scene: it cannot have image, clip, init_image, depends_on, a motion graphic or a Blender scene');
  assert.equal(bad([{ id: 'a', animate: true, retouch: 'c.png', image: 'p.png' }]), 'config: scene "a": retouch draws the first picture of the scene: it cannot have image, clip, init_image, depends_on, a motion graphic or a Blender scene');
  assert.equal(bad([...base, { id: 'b', animate: true, depends_on: 'z' }]), 'config: scene "b": depends_on "z" is not a scene of the project');
  assert.equal(bad([{ id: 'b', animate: true, depends_on: 'a' }, ...base]), 'config: scene "b": depends_on "a" must be a scene before this one');
  assert.match(bad([{ id: 'a', animate: false }, { id: 'b', depends_on: 'a' }]), /must be an animated scene/);
  assert.equal(bad([{ id: 'p001a', animate: true, retouch: 'c.png' }, { id: 'p001b', animate: true, depends_on: 'p001a' }]), '');
  assert.equal(bad(sample().scenes.scenes.map((s) => ({ ...s, animate: true }))).split('\n').filter(Boolean).every((l) => l.startsWith('config: scene "')), true);
  const cfg = await m.json('GET', '/api/projects/clip-1/config');
  const broken = cfg.body.yaml.replace('depends_on: "p001a"', 'depends_on: "p001a"\n    image: "x.png"');
  const saved = await m.json('PUT', '/api/projects/clip-1/config', { yaml: broken });
  assert.equal(saved.status, 422);
  assert.match(saved.body.error.message, /^config: scene "p001b": depends_on takes the first picture/);
});

test('the config of a project refuses an end_from that breaks a rule, one line per scene', () => {
  const bad = (scenes) => configProblems(scenes);
  const a = { id: 'a', animate: true, prompt: 'x', end_from: 'b' };
  const b = { id: 'b', animate: true, prompt: 'y' };
  assert.equal(bad([a, b]), '');
  assert.equal(bad([b, { ...a, id: 'c', end_from: 'b' }]), 'config: scene "c": end_from "b" must be a scene after this one');
  assert.equal(bad([{ ...a, end_from: 'z' }, b]), 'config: scene "a": end_from "z" is not a scene of the project');
  assert.match(bad([a, { ...b, depends_on: 'a' }]), /^config: scene "a": end_from "b" must be a scene that draws its own picture/);
  assert.match(bad([{ ...a, animate: false }, b]), /end_from needs an animated scene/);
  assert.match(bad([{ ...a, end_image: 'p.png' }, b]), /end_from cannot be combined with end_image, references or depends_on/);
});

test('keyframes: every clip of a section ends on the picture of the next clip, across pieces, with no depends_on', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await post('/chop/cast/Evan/reference', {});
  await post('/chop/cast/Mara/reference', {});
  await post('/chop/cast/approve');
  const made = await post('/chop/project', { continuity: 'keyframes', id: 'kf-1', yaml: 'project: kf-1\n' });
  assert.equal(made.status, 201);
  const { pieces } = made.body;
  assert.ok(pieces.every((p) => p.chain_clips === undefined));
  const cfg = await m.json('GET', '/api/projects/kf-1/config');
  const scenes = cfg.body.parsed.scenes;
  assert.ok(scenes.length > 1);
  assert.ok(scenes.every((x) => !x.depends_on));
  const index = new Map(scenes.map((x, i) => [x.id, i]));
  for (const x of scenes) if (x.end_from) assert.ok(index.get(x.end_from) > index.get(x.id), `${x.id} ends on a later scene`);
  const generated = pieces.filter((p) => p.kind === 'generated');
  const first = generated[0];
  assert.equal(scenes.find((x) => x.id === first.scenes[0]).end_from, first.scenes[1] ?? first.ends_on);
  const linked = pieces.filter((p) => p.ends_on);
  assert.ok(linked.length > 0, 'a piece with another generated piece after it in its section ends on it');
  for (const p of linked) {
    const next = pieces[pieces.indexOf(p) + 1];
    assert.equal(p.ends_on, next.scenes[0]);
    assert.equal(next.continues, p.scenes.at(-1));
    assert.equal(scenes.find((x) => x.id === p.scenes.at(-1)).end_from, p.ends_on);
  }
  const last = pieces.filter((p) => p.kind === 'generated').at(-1);
  assert.equal(last.ends_on, undefined);
  assert.equal(scenes.find((x) => x.id === last.scenes.at(-1)).end_from, undefined);
  const broken = cfg.body.yaml.replace(/end_from: "?(\w+)"?/, 'end_from: "nope"');
  const saved = await m.json('PUT', '/api/projects/kf-1/config', { yaml: broken });
  assert.equal(saved.status, 422);
  assert.match(saved.body.error.message, /^config: scene "[^"]+": end_from "nope" is not a scene of the project/);
});

test('the cache is listed per project and freed one by one or all, never while a run is active', async () => {
  const list = await m.json('GET', '/api/projects');
  const row = list.body.find?.((p) => p.id === 'clip-1') ?? list.body.items?.find((p) => p.id === 'clip-1');
  assert.ok(row.cache_bytes > 0);
  const part = await m.json('POST', '/api/projects/clip-1/cache/clean', { unused: true });
  assert.equal(part.status, 200);
  assert.ok(part.body.cache_bytes > 0 && part.body.cache_bytes < row.cache_bytes);
  assert.equal((await m.json('POST', '/api/cache/clean', {})).status, 400);
  const all = await m.json('POST', '/api/cache/clean', { all: true });
  assert.equal(all.status, 200);
  assert.ok(all.body.freed_bytes > 0);
  assert.deepEqual(all.body.skipped, []);
  assert.equal((await m.json('POST', '/api/projects/nope/cache/clean', {})).status, 404);
});

test('an estimate of a draft counts its scenes, and the clips of a made project go in the track of a piece of the same song', async () => {
  const est = await m.json('POST', '/api/estimate', { yaml: 'project: x\nscenes:\n  - {id: a, prompt: x}\n  - {id: b, prompt: y}\n' });
  assert.equal(est.status, 200);
  assert.deepEqual([est.body.seconds, est.body.source, est.body.cached_phases], [80, 'table', 0]);
  assert.equal((await m.json('POST', '/api/estimate', {})).status, 400);

  const created = await m.json('POST', '/api/music-motion/pieces', { project: 'demo-musica', track_id: 'track-1', variant: 0 });
  assert.equal(created.status, 201);
  const piece = { id: created.body.id ?? created.body.piece?.id };
  assert.ok(piece.id, 'a piece made from the song');
  const use = (body) => m.json('POST', `/api/music-motion/pieces/${piece.id}/video/from-project`, body);
  assert.equal((await use({})).status, 400);
  assert.equal((await use({ project: 'nope' })).status, 404);
  await post('/chop', {});
  const made = await post('/chop/project', { id: 'clip-use', yaml: 'project: x\n' });
  assert.equal(made.status, 201);
  const early = await use({ project: 'clip-use' });
  assert.equal(early.status, 422);
  assert.match(early.body.error.message, /^the clips of some scenes are not made yet: p001a/);
  const run = await m.json('POST', '/api/projects/clip-use/runs', {});
  assert.equal(run.status, 202);
  for (let i = 0; i < 100; i++) {
    const r = await m.json('GET', `/api/runs/${run.body.run.id}`);
    if (r.body.run.state === 'succeeded') break;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  const done = await use({ project: 'clip-use' });
  assert.equal(done.status, 200);
  const ids = done.body.video.map((x) => x.id);
  assert.ok(ids.includes('p001a'));
  assert.ok(done.body.video.every((x) => x.clip.startsWith('clip-use-')));
  const again = await use({ project: 'clip-use' });
  assert.equal(again.status, 200, 'it can be repeated: an item with the same id is replaced');
  assert.equal(again.body.video.length, done.body.video.length);
});

test('without chain_clips a chain has 4 clips (the server default): a piece is never cut in the middle, and then the next piece starts again from its own picture, with a warning', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await post('/chop/cast/Evan/reference', {});
  await post('/chop/cast/Mara/reference', {});
  await post('/chop/cast/approve');
  const r = await post('/chop/project', { ...DRY, continuity: 'continuous' });
  const [p1, p2] = r.body.pieces;
  assert.equal(p1.chain_clips, p1.scenes.length);
  assert.equal(p2.continues, p1.chain_clips < 4 ? p1.scenes.at(-1) : undefined);
  if (p1.chain_clips >= 4) assert.ok(r.body.warnings.some((w) => w.startsWith('piece 2 starts again from its own picture')));
  assert.ok(r.body.pieces.every((p) => !p.chain_clips || p.chain_clips >= 0));
});

test('chain_clips: a chain restarts at the next piece once it has that many clips, with a warning; a negative number is refused naming it', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  await post('/chop/cast/Evan/reference', {});
  await post('/chop/cast/Mara/reference', {});
  await post('/chop/cast/approve');
  assert.equal((await post('/chop/project', { ...DRY, continuity: 'continuous', chain_clips: -1 })).status, 422);
  const bad = await post('/chop/project', { ...DRY, continuity: 'continuous', chain_clips: -1 });
  assert.match(bad.body.error.message, /chain_clips/);
  const short = await post('/chop/project', { ...DRY, continuity: 'continuous', chain_clips: 1 });
  assert.equal(short.status, 200);
  assert.ok(short.body.warnings.some((w) => /^piece \d+ starts again from its own picture: the chain before it had \d+ clips/.test(w)));
  const goesOn = short.body.pieces.filter((p) => p.continues);
  const wide = await post('/chop/project', { ...DRY, continuity: 'continuous', chain_clips: 0 });
  assert.ok(wide.body.pieces.filter((p) => p.continues).length >= goesOn.length, 'zero is the default (4), which chains more than 1');
  const look = await post('/chop/project', { ...DRY, continuity: 'look' });
  assert.ok(look.body.pieces.every((p) => p.chain_clips === undefined));
});

test('a chop is edited by hand: move, split, join and delete a cut, with the contract rules, and nothing is written on a refusal', async () => {
  assert.equal((await m.json('POST', '/api/projects/demo-musica/songs/track-1/1/chop/edit', { op: 'join', piece: 1 })).status, 404);
  const first = await post('/chop', { way: 'fixed', every_seconds: 6 });
  const n = first.body.manifest.pieces.length;
  assert.ok(n >= 4);
  const edit = (body) => post('/chop/edit', body);
  const moved = await edit({ op: 'move', piece: 2, at: 7.3, no_snap: true });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.manifest.cut.edited, true);
  const p2 = moved.body.manifest.pieces[1];
  assert.equal(p2.start, 7.32);
  assert.equal(p2.cut, 'hand');
  assert.equal(p2.snapped, false);
  assert.equal(moved.body.manifest.pieces[0].end, 7.32);
  assert.ok(moved.body.wrote.length >= 2);
  const split = await edit({ op: 'split', piece: 3, at: 14, no_snap: true });
  assert.equal(split.body.manifest.pieces.length, n + 1);
  assert.deepEqual(split.body.manifest.pieces.map((p) => p.n), Array.from({ length: n + 1 }, (_, i) => i + 1));
  const joined = await edit({ op: 'join', piece: 3 });
  assert.equal(joined.body.manifest.pieces.length, n);
  const deleted = await edit({ op: 'delete_cut', piece: 3 });
  assert.equal(deleted.body.manifest.pieces.length, n - 1);
  const pieces = deleted.body.manifest.pieces;
  for (let i = 1; i < pieces.length; i++) assert.equal(pieces[i].start, pieces[i - 1].end);
  assert.ok(pieces.every((p) => p.frames === Math.round(p.seconds * 25)));
  // The refusals say why and change nothing.
  const before = JSON.stringify((await m.json('GET', `/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json`)).body);
  for (const [body, words] of [[{ op: 'move', piece: 1, at: 1 }, /first cut cannot be moved/], [{ op: 'delete_cut', piece: 1 }, /first cut cannot be deleted/], [{ op: 'join', piece: pieces.length }, /last piece cannot be joined/], [{ op: 'move', piece: 2, at: 0.001 }, /must stay between/], [{ op: 'split', piece: 2, at: 999 }, /must be inside it/], [{ op: 'join', piece: 99 }, /no piece 99/], [{ op: 'nothing', piece: 1 }, /op "nothing"/], [{ op: 'move', piece: 2 }, /at \(seconds\) is required/]]) {
    const r = await edit(body);
    assert.equal(r.status, 422);
    assert.match(r.body.error.message, words);
  }
  const after = JSON.stringify((await m.json('GET', `/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json`)).body);
  assert.equal(after, before);
  // A chop that keeps the hand cuts leaves them, and another one replaces them.
  const kept = await post('/chop', { keep_edits: true });
  assert.equal(kept.body.manifest.cut.edited, true);
  const replaced = await post('/chop', {});
  assert.equal(replaced.body.manifest.cut.edited, undefined);
});

test('the words of a chop come from a heard piece of the song: beats with none, every fourth piece badged after one hearing, clear after a second', async () => {
  const song = { project: 'demo-musica', track_id: 'track-1', variant: 0 };
  const chop = (body = {}) => post('/chop', body);
  const none = await chop({ way: 'fixed', every_seconds: 4 });
  assert.equal(none.body.manifest.cut.by, 'beats');
  assert.equal(none.body.words_piece, undefined);
  assert.match(none.body.manifest.cut.notes[0], /not heard/);
  assert.ok(none.body.manifest.pieces.every((p) => !p.doubtful && p.lines.length === 0));
  // A piece made from the song has its words estimated, which the chop does not read.
  const made = await m.json('POST', '/api/music-motion/pieces', { ...song, client: 'test' });
  assert.equal(made.status, 201);
  const id = made.body.id;
  const estimated = await chop({ way: 'fixed', every_seconds: 4 });
  assert.equal(estimated.body.manifest.cut.by, 'beats');
  const first = await m.json('POST', `/api/music-motion/pieces/${id}/transcribe`);
  assert.equal(first.status, 200);
  const once = await chop({ way: 'fixed', every_seconds: 4 });
  assert.equal(once.body.words_piece, id);
  assert.equal(once.body.manifest.cut.by, 'song_map');
  const badged = once.body.manifest.pieces.filter((p) => p.doubtful).map((p) => p.n);
  assert.deepEqual(badged, once.body.manifest.pieces.filter((p) => p.n % 4 === 0).map((p) => p.n));
  assert.ok(once.body.manifest.pieces.filter((p) => p.doubtful).every((p) => p.lines[0].heard === 'doubtful'));
  await m.json('POST', `/api/music-motion/pieces/${id}/transcribe`);
  const twice = await chop({ way: 'fixed', every_seconds: 4 });
  assert.equal(twice.body.words_piece, id);
  assert.ok(twice.body.manifest.pieces.every((p) => !p.doubtful && p.lines[0].heard === 'yes'));
});

test('the manifest keeps the options of the chop as the real server does: the limits only for the automatic way, and the size, frames and sound format always', async () => {
  const auto = await post('/chop', { way: 'auto', min_seconds: 3, max_seconds: 6, size: '1024x576', fps: 24, audio: 'pcm' });
  const a = auto.body.manifest;
  assert.deepEqual([a.cut.way, a.cut.min_seconds, a.cut.max_seconds, a.size, a.fps, a.container, a.audio_codec], ['auto', 3, 6, '1024x576', 24, 'mov', 'pcm_s16le']);
  for (const way of ['line', 'section', 'fixed']) {
    const made = await post('/chop', { way, every_seconds: 6 });
    assert.equal(made.body.manifest.cut.way, way);
    assert.equal(made.body.manifest.cut.min_seconds, 0);
    assert.equal(made.body.manifest.cut.max_seconds, 0);
    assert.equal(made.body.manifest.cut.every_seconds, undefined);
  }
  await post('/chop', {});
});

test('the lines of a chop are corrected, deleted and added by hand with the contract rules; chop/edit keeps them, keep_edits puts them back and a chop without it does not', async () => {
  const song = { project: 'demo-musica', track_id: 'track-1', variant: 0 };
  const lines = (body) => post('/chop/lines', body);
  const made = await m.json('POST', '/api/music-motion/pieces', { ...song, client: 'test' });
  assert.equal((await m.json('POST', `/api/music-motion/pieces/${made.body.id}/transcribe`)).status, 200);
  const first = await post('/chop', { way: 'fixed', every_seconds: 4 });
  const doubtful = first.body.manifest.pieces.find((p) => p.doubtful);
  assert.ok(doubtful, 'one hearing leaves a badged piece');
  const n = doubtful.n;
  const original = first.body.manifest.pieces.map((p) => p.lines);

  const fixed = await lines({ op: 'edit', piece: n, line: 1, text: '  What   was sung ' });
  assert.equal(fixed.status, 200);
  assert.deepEqual(fixed.body.wrote, ['pieces.json', 'lines.json']);
  const p = fixed.body.manifest.pieces[n - 1];
  assert.deepEqual(p.lines[0], { text: 'What was sung', start: doubtful.lines[0].start, end: doubtful.lines[0].end, heard: 'yes', edited: true });
  assert.equal(p.doubtful, undefined);
  assert.equal(fixed.body.manifest.cut.lines_edited, true);
  assert.equal(fixed.body.manifest.cut.edited, undefined);
  assert.equal((await m.json('GET', `/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json`)).body.pieces[n - 1].lines[0].text, 'What was sung');

  const added = await lines({ op: 'add', piece: 1, after: 1, text: 'In the gap' });
  assert.equal(added.status, 200);
  const one = added.body.manifest.pieces[0];
  assert.equal(one.lines[1].text, 'In the gap');
  assert.equal(one.lines[1].start, original[0][0].end);
  assert.equal(one.lines[1].end, one.end);
  const timed = await lines({ op: 'add', piece: 2, after: 0, text: 'With times', start: doubtful.start === 0 ? 0 : first.body.manifest.pieces[1].start, end: first.body.manifest.pieces[1].start + 0.4 });
  assert.equal(timed.status, 200);
  assert.equal(timed.body.manifest.pieces[1].lines[0].text, 'With times');
  const deleted = await lines({ op: 'delete', piece: 1, line: 2 });
  assert.equal(deleted.body.manifest.pieces[0].lines.length, 1);
  assert.equal(deleted.body.manifest.pieces[0].end, first.body.manifest.pieces[0].end, 'the piece keeps its length');

  // The refusals say why and change nothing.
  const before = JSON.stringify((await m.json('GET', `/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json`)).body);
  for (const [body, words] of [
    [{ op: 'edit', piece: 99, line: 1, text: 'x' }, /no piece 99/],
    [{ op: 'delete', piece: 1, line: 9 }, /no line 9/],
    [{ op: 'edit', piece: 1, line: 1, text: '   ' }, /empty/],
    [{ op: 'edit', piece: 1, line: 1, text: 'x'.repeat(301) }, /up to 300 letters/],
    [{ op: 'add', piece: 1, after: 7, text: 'x' }, /cannot go after 7/],
    [{ op: 'add', piece: 1, after: 0, text: 'x', start: 1 }, /come together/],
    [{ op: 'add', piece: 1, after: 0, text: 'x', start: -1, end: 1 }, /inside the piece/],
    [{ op: 'nothing', piece: 1 }, /op "nothing"/],
  ]) {
    const r = await lines(body);
    assert.equal(r.status, 422);
    assert.match(r.body.error.message, words);
  }
  assert.equal(JSON.stringify((await m.json('GET', `/api/projects/demo-musica/artifacts/out/chop/track-1_v1/pieces.json`)).body), before);
  await lines({ op: 'edit', piece: 1, line: 1, text: 'x' });
  const edge = first.body.manifest.pieces[0].end;
  assert.equal((await lines({ op: 'add', piece: 1, after: 1, text: 'fills the rest', start: edge - 0.2, end: edge })).status, 200);
  // less than 0.3 s is left between the first line and the one that was just added
  const nr = await lines({ op: 'add', piece: 1, after: 1, text: 'no room' });
  assert.equal(nr.status, 422);
  assert.match(nr.body.error.message, /give its start and its end/);

  // A cut moved by hand keeps the corrected lines; a chop that keeps the edits puts them back; one without does not.
  const moved = await post('/chop/edit', { op: 'move', piece: 2, at: 4.4, no_snap: true });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.manifest.cut.lines_edited, true);
  assert.ok(moved.body.manifest.pieces.some((q) => q.lines.some((l) => l.edited)));
  const kept = await post('/chop', { keep_edits: true });
  assert.equal(kept.body.manifest.cut.lines_edited, true);
  assert.equal(kept.body.manifest.pieces[0].lines[0].text, 'x');
  const fresh = await post('/chop', {});
  assert.equal(fresh.body.manifest.cut.lines_edited, undefined);
  assert.ok(fresh.body.manifest.pieces.every((q) => q.lines.every((l) => !l.edited)));
  assert.equal((await m.json('POST', '/api/projects/demo-musica/songs/track-1/1/chop/lines', { op: 'delete', piece: 1, line: 1 })).status, 404);
});

test('the project completes what the base leaves empty and lists each field it completed; what the base writes wins', async () => {
  await post('/chop', {});
  await post('/chop/treatment', {});
  const empty = (await post('/chop/project', { ...DRY, yaml: 'defaults:\n  animate:\n    engine: ltx-2.3\n' })).body;
  assert.deepEqual(
    empty.warnings.filter((w) => w.includes('was not set')),
    [
      'output.file was not set: out/preview.mp4',
      'defaults.animate.diffusion_model was not set: models/video/ltx-2.3-22b-distilled_transformer.safetensors',
      'defaults.animate.llm was not set: models/text/gemma-3-12b-it-qat.safetensors',
      'defaults.animate.vae was not set: models/video/ltx-2.3-22b-distilled_video_vae.safetensors',
      'defaults.animate.audio_vae was not set: models/video/ltx-2.3-22b-distilled_audio_vae.safetensors',
      'defaults.animate.connectors was not set: models/video/ltx-2.3-22b-distilled_embeddings_connectors.safetensors',
    ],
  );
  assert.match(empty.yaml, /file: out\/preview\.mp4/);
  assert.match(empty.yaml, /vae: models\/video\/ltx-2\.3-22b-distilled_video_vae\.safetensors/);
  const own = (await post('/chop/project', { ...DRY, yaml: 'output:\n  file: out/mine.mp4\ndefaults:\n  animate:\n    engine: ltx-2.3\n    vae: models/mine/vae.safetensors\n' })).body;
  assert.ok(!own.warnings.some((w) => w.startsWith('output.file') || w.startsWith('defaults.animate.vae')));
  assert.match(own.yaml, /file: out\/mine\.mp4/);
  assert.match(own.yaml, /vae: models\/mine\/vae\.safetensors/);
  assert.ok(own.warnings.some((w) => w.startsWith('defaults.animate.llm was not set')));
});

test('a project made from a song is a videoclip: the kind and the song on its row, the filter, the story that wins, and it goes with the project', async () => {
  await post('/chop', {});
  const made = await post('/chop/project', { yaml: 'project: x\n', id: 'vk-kind' });
  assert.equal(made.status, 201);
  await m.json('POST', '/api/projects', { id: 'vk-plain' });
  const rows = async (query = '') => (await m.json('GET', `/api/projects${query}`)).body;
  const ids = (list) => list.map((p) => p.id);
  const row = (await rows()).find((p) => p.id === 'vk-kind');
  assert.equal(row.kind, 'videoclip');
  assert.deepEqual(row.song, { project: 'demo-musica', track: 'track-1', variant: 0 });
  assert.equal((await rows()).find((p) => p.id === 'vk-plain').kind, undefined);
  assert.equal((await rows()).find((p) => p.id === 'vk-plain').song, undefined);

  const only = await rows('?kind=videoclip');
  assert.ok(only.every((p) => p.kind === 'videoclip') && ids(only).includes('vk-kind') && !ids(only).includes('vk-plain'));
  assert.ok(ids(await rows('?kind=story,videoclip')).includes('vk-kind'));
  assert.ok(!ids(await rows('?kind=story')).includes('vk-kind'));
  const bad = await m.json('GET', '/api/projects?kind=nope');
  assert.equal(bad.status, 400);
  assert.match(bad.body.error.message, /videoclip/);

  const storage = (await m.json('GET', '/api/storage')).body.projects;
  assert.equal(storage.find((p) => p.id === 'vk-kind').kind, 'videoclip');

  // a project that also has a story is a story, and keeps the song
  assert.equal((await m.json('POST', '/api/projects/vk-kind/story', { text: 'A runner in the rain. She waits for the bus and sees a stranger.', mode: 'narrative', language: 'en' })).status, 200);
  const both = (await rows()).find((p) => p.id === 'vk-kind');
  assert.equal(both.kind, 'story');
  assert.equal(both.song.track, 'track-1');

  // thrown away, it leaves nothing behind: a new project with the same id is an ordinary one
  assert.equal((await m.json('DELETE', '/api/projects/vk-kind')).status, 204);
  await m.json('POST', '/api/projects', { id: 'vk-kind' });
  const again = (await rows()).find((p) => p.id === 'vk-kind');
  assert.equal(again.kind, undefined);
  assert.equal(again.song, undefined);
});
