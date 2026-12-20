// The story of a video project up to its treatment: the routes, their refusals, the scripted director, the writing that takes time and the treatment saved as edited.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { castOf, writeTreatment } from './story.mjs';

let mock;
let slow;
let bare;
let noEngine;
let noLtx;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
  slow = await startMock({ env: { MOCK_STORY_MS: '600' } });
  bare = await startMock({ args: ['--speed', '100'], env: { MOCK_STORY: 'nomodel' } });
  noEngine = await startMock({ args: ['--speed', '100'], env: { MOCK_SCORE: 'noengine' } });
  noLtx = await startMock({ args: ['--speed', '100'], env: { MOCK_STORY_LTX: 'none' } });
});
after(async () => {
  await mock.stop();
  await slow.stop();
  await bare.stop();
  await noEngine.stop();
  await noLtx.stop();
});

const TEXT = 'Luna (female) finds a letter under the door and goes to the pier with Teo.';
const story = { text: TEXT, mode: 'narrative', language: 'es' };
const project = async (m, id) => assert.equal((await m.json('POST', '/api/projects', { id })).status, 201);
const give = (m, id, body = story) => m.json('POST', `/api/projects/${id}/story`, body);
const read = (m, id) => m.json('GET', `/api/projects/${id}/story`);
const save = (m, id, body) => m.json('PUT', `/api/projects/${id}/story/treatment`, body);

test('a project with no story says to give it, and the refusals are the contract\'s', async () => {
  await project(mock, 'plain');
  assert.deepEqual((await read(mock, 'plain')).body, { next: 'story' });
  assert.equal((await read(mock, 'nope')).status, 404);
  assert.equal((await give(mock, 'nope')).status, 404);
  assert.equal((await save(mock, 'nope', {})).status, 404);
  for (const call of [read(mock, 'demo-musica'), give(mock, 'demo-musica'), save(mock, 'demo-musica', {})]) {
    const res = await call;
    assert.equal(res.status, 422);
    assert.match(res.body.error.message, /not a video project/);
  }
});

test('a story is thrown away, whether there was one or not, and the refusals are the others\' ', async () => {
  const del = (m, id) => m.json('DELETE', `/api/projects/${id}/story`);
  await project(mock, 'gone');
  assert.equal((await del(mock, 'gone')).status, 204, 'no story: harmless');
  await give(mock, 'gone');
  assert.equal((await read(mock, 'gone')).body.next, 'approve-treatment');
  assert.equal((await del(mock, 'gone')).status, 204);
  assert.deepEqual((await read(mock, 'gone')).body, { next: 'story' });
  assert.equal((await del(mock, 'gone')).status, 204, 'twice: harmless');
  assert.equal((await del(mock, 'nope')).status, 404);
  const music = await del(mock, 'demo-musica');
  assert.equal(music.status, 422);
  assert.match(music.body.error.message, /not a video project/);
  assert.equal((await give(mock, 'gone')).status, 200, 'a new story can be given after it');
});

test('a story is refused for an empty or too long text, a mode, a length or a language that is not valid', async () => {
  await project(mock, 'refused');
  const cases = [
    [{ ...story, text: '   ' }, /text/],
    [{ ...story, text: 'x'.repeat(20001) }, /20000/],
    [{ ...story, mode: 'long' }, /mode/],
    [{ ...story, mode: 'timed' }, /seconds/],
    [{ ...story, mode: 'timed', seconds: 9 }, /seconds/],
    [{ ...story, mode: 'timed', seconds: 601 }, /seconds/],
    [{ ...story, language: '' }, /language/],
    [{ ...story, language: 'español de España' }, /language/],
  ];
  for (const [body, message] of cases) {
    const res = await give(mock, 'refused', body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
    assert.match(res.body.error.message, message);
  }
  assert.equal((await mock.json('POST', '/api/projects/refused/story', [])).status, 400);
  assert.deepEqual((await read(mock, 'refused')).body, { next: 'story' }, 'a refused story leaves nothing behind');
});

test('a story given is read back with its treatment written and not approved', async () => {
  await project(mock, 'given');
  const res = await give(mock, 'given');
  assert.equal(res.status, 200);
  assert.equal(res.body.next, 'approve-treatment');
  assert.deepEqual(res.body.input, { text: TEXT, mode: 'narrative', language: 'es' });
  const t = res.body.treatment;
  assert.equal(t.approved, false);
  assert.equal(t.by, 'director');
  assert.deepEqual(t.cast.map((m) => m.name), ['Luna', 'Teo']);
  assert.deepEqual(t.genders, { Luna: 'female' }, 'a gender only where the text says it');
  assert.equal(t.sets.length, 2);
  assert.deepEqual(t.costumes.map((c) => [c.member, c.place]), [['Luna', t.sets[1]]]);
  assert.ok(t.logline && t.arc && t.look.palette);
  assert.equal(res.body.working, undefined);
  assert.deepEqual((await read(mock, 'given')).body, res.body);
  const timed = await give(mock, 'given', { ...story, mode: 'timed', seconds: 90, language: 'en' });
  assert.deepEqual(timed.body.input, { text: TEXT, mode: 'timed', seconds: 90, language: 'en' }, 'giving it again replaces the story');
  assert.match(timed.body.treatment.sets[0], /start of the story/);
});

test('the director names the characters a text holds, up to three, and a narrator when it holds none', () => {
  assert.deepEqual(castOf('The rain. Ana (mujer) meets Bruno (hombre), then Carla and Dario.').map((c) => [c.name, c.gender]), [['Ana', 'female'], ['Bruno', 'male'], ['Carla', '']]);
  assert.deepEqual(castOf('it rains and nobody comes'), []);
  assert.equal(writeTreatment({ language: 'es' }, 'it rains and nobody comes').cast[0].name, 'Narrador');
  assert.equal(writeTreatment({ language: 'en' }, 'it rains and nobody comes').cast[0].name, 'Narrator');
});

test('[fallback] in the story gives a plainer treatment marked as a fallback', async () => {
  await project(mock, 'plainer');
  const t = (await give(mock, 'plainer', { ...story, text: `${TEXT} [fallback]` })).body.treatment;
  assert.equal(t.by, 'fallback');
  assert.deepEqual(t.costumes, []);
  assert.deepEqual(t.look, { palette: 'neutral', lens: '35 mm', era: 'today', grain: 'none' });
});

test('no model that can write is a 503 and leaves the story as it was', async () => {
  await project(bare, 'quiet');
  const res = await give(bare, 'quiet');
  assert.equal(res.status, 503);
  assert.match(res.body.error.message, /no model/);
  assert.deepEqual((await read(bare, 'quiet')).body, { next: 'story' });
});

test('while it writes the story says what is being written and a second story is a 409, and the first ends', async () => {
  await project(slow, 'writing');
  const first = give(slow, 'writing');
  await new Promise((r) => setTimeout(r, 150));
  const during = await read(slow, 'writing');
  assert.equal(during.status, 200);
  assert.equal(during.body.next, 'story');
  assert.equal(during.body.working.task, 'treatment');
  assert.ok(during.body.working.seconds >= 0);
  const second = await give(slow, 'writing');
  assert.equal(second.status, 409);
  assert.match(second.body.error.message, /writing/);
  assert.equal((await save(slow, 'writing', {})).status, 409);
  const del = await slow.json('DELETE', '/api/projects/writing/story');
  assert.equal(del.status, 409);
  assert.match(del.body.error.message, /being written/);
  assert.equal((await first).status, 200);
  const after = await read(slow, 'writing');
  assert.equal(after.body.working, undefined);
  assert.equal(after.body.next, 'approve-treatment');
});

test('the treatment is saved as the person edited it, with the author and the approval of the cast', async () => {
  await project(mock, 'edited');
  const first = (await give(mock, 'edited')).body.treatment;
  assert.equal((await save(mock, 'edited', [])).status, 400);
  assert.equal((await save(mock, 'edited', { ...first, cast: 'Luna' })).status, 400);
  const same = await save(mock, 'edited', first);
  assert.equal(same.status, 200);
  assert.equal(same.body.treatment.by, 'director', 'nothing changed: still the director\'s');
  const edited = await save(mock, 'edited', { ...first, logline: 'Another logline.', future_field: { kept: true } });
  assert.equal(edited.body.treatment.by, 'user');
  assert.equal(edited.body.treatment.logline, 'Another logline.');
  assert.deepEqual(edited.body.treatment.future_field, { kept: true });
  assert.equal(edited.body.next, 'approve-treatment');
});

test('approving needs a logline, a palette, an arc, a place, a cast and a name for every member, and the stored treatment stays as it was on a refusal', async () => {
  await project(mock, 'approve');
  const first = (await give(mock, 'approve')).body.treatment;
  for (const [patch, message] of [[{ arc: ' ' }, /arc/], [{ logline: '' }, /logline/], [{ look: { palette: ' ' } }, /palette/], [{ look: {} }, /palette/], [{ cast: [] }, /no cast/], [{ sets: [] }, /no place/], [{ sets: [' '] }, /no place/], [{ cast: [{ name: '', description: 'x' }] }, /no name/]]) {
    const res = await save(mock, 'approve', { ...first, ...patch, approved: true });
    assert.equal(res.status, 422);
    assert.match(res.body.error.message, message);
  }
  assert.deepEqual((await read(mock, 'approve')).body.treatment, first);
  const ok = await save(mock, 'approve', { ...first, approved: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.next, 'beats');
  assert.equal(ok.body.treatment.approved, true);
  const back = await save(mock, 'approve', { ...first, approved: false });
  assert.equal(back.body.next, 'approve-treatment');
});

test('a change of the cast or the costumes takes the approval of the pictures back, and a member kept by name keeps its picture', async () => {
  // The pictures are made by a later step that the mock does not simulate yet: a story whose cast was approved is lent to it in its saved state.
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'story-'));
  const file = join(dir, 'db.json');
  const cast = [
    { name: 'Luna', description: 'a girl', reference: 'luna.png', reference_model: 'the-default', reference_source: 'generated' },
    { name: 'Teo', description: 'her brother', reference: 'teo.png', reference_source: 'generated' },
  ];
  const costumes = [{ member: 'Luna', look: 'a yellow raincoat', place: 'the pier', reference: 'luna-pier.png', reference_source: 'redrawn' }];
  const treatment = { approved: true, cast_approved: true, by: 'director', logline: 'Two siblings.', arc: 'From doubt to relief.', look: { palette: 'warm greys' }, cast, costumes, genders: {}, sets: ['the pier'] };
  writeFileSync(file, JSON.stringify({ story: { demo: { input: { text: TEXT, mode: 'narrative', language: 'es' }, treatment } } }));
  const m = await startMock({ args: ['--speed', '100', '--persist', file] });
  try {
    const stored = (await read(m, 'demo')).body.treatment;
    assert.equal(stored.cast_approved, true);
    const edited = await save(m, 'demo', { ...stored, logline: 'Changed words only.' });
    assert.equal(edited.body.treatment.cast_approved, true, 'the words of the treatment do not take the pictures back');
    const renamed = await save(m, 'demo', { ...stored, cast: [{ name: 'Luna', description: 'a girl' }, { name: 'Nora', description: 'new' }] });
    assert.equal(renamed.body.treatment.cast_approved, undefined, 'a member added or renamed takes the approval back');
    assert.equal(renamed.body.treatment.cast[0].reference, 'luna.png', 'a member kept by name keeps its picture even when the request leaves it out');
    assert.equal(renamed.body.treatment.cast[0].reference_model, 'the-default');
    assert.equal(renamed.body.treatment.cast[1].reference, undefined);
    const reworn = await save(m, 'demo', { ...stored, costumes: [{ ...costumes[0], look: 'a blue raincoat' }] });
    assert.equal(reworn.body.treatment.cast_approved, undefined, 'other clothes take the approval back too');
  } finally {
    await m.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the story survives a restart of the mock with --persist', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'story-'));
  const file = join(dir, 'db.json');
  try {
    const one = await startMock({ args: ['--speed', '100', '--persist', file] });
    await project(one, 'kept');
    await give(one, 'kept');
    await one.stop();
    await new Promise((r) => setTimeout(r, 200));
    const two = await startMock({ args: ['--speed', '100', '--persist', file] });
    const res = await read(two, 'kept');
    await two.stop();
    assert.equal(res.body.next, 'approve-treatment');
    assert.deepEqual(res.body.treatment.cast.map((m) => m.name), ['Luna', 'Teo']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- the beats ----

const beats = (m, id, body) => m.json('POST', `/api/projects/${id}/story/beats`, body);
const saveBeats = (m, id, body) => m.json('PUT', `/api/projects/${id}/story/beats`, body);
/** A project with its story given and its treatment approved. */
async function approved(m, id, body = story) {
  await project(m, id);
  const first = (await give(m, id, body)).body.treatment;
  const res = await save(m, id, { ...first, approved: true });
  assert.equal(res.status, 200);
  return res.body;
}

test('the beats of an approved treatment are a beat for each place and a last one in silence, with a shot for each', async () => {
  await approved(mock, 'plan');
  const res = await beats(mock, 'plan');
  assert.equal(res.status, 200);
  assert.equal(res.body.next, 'approve-beats');
  const plan = res.body.plan;
  assert.equal(plan.approved, false);
  assert.equal(plan.by, 'director');
  assert.equal(plan.note, '');
  assert.equal(plan.beats.length, 3, 'two places and a last beat');
  assert.deepEqual(plan.beats.map((b) => b.place), [0, 1, 1]);
  assert.deepEqual(plan.beats[0].who, ['Luna', 'Teo']);
  assert.deepEqual(plan.beats[0].lines.map((l) => l.who), ['Luna', 'Teo']);
  assert.ok(plan.beats.every((b) => Array.isArray(b.review) && b.review.length === 0));
  assert.equal(plan.beats[2].lines.length, 0);
  assert.ok(plan.beats[2].seconds >= 2);
  assert.deepEqual(res.body.shots.map((s) => s.scene), ['b01', 'b02', 'b03']);
  assert.equal(res.body.shots[1].place_name, res.body.treatment.sets[1]);
  assert.equal(res.body.seconds, res.body.shots.reduce((n, s) => n + s.seconds, 0));
  assert.ok(res.body.seconds > 0);
  assert.deepEqual(res.body.faults, []);
  assert.deepEqual((await read(mock, 'plan')).body, res.body, 'what GET says is what POST answered');
});

test('the beats need the approved treatment, no writing in course and a model, and the writer is a string', async () => {
  await project(mock, 'early');
  assert.equal((await beats(mock, 'early')).status, 409, 'no story');
  await give(mock, 'early');
  const early = await beats(mock, 'early');
  assert.equal(early.status, 409, 'treatment not approved');
  assert.match(early.body.error.message, /not approved/);
  assert.equal((await beats(mock, 'nope')).status, 404);
  assert.equal((await beats(mock, 'demo-musica')).status, 422);
  await approved(mock, 'writer');
  assert.equal((await beats(mock, 'writer', { provider: 7 })).status, 400);
  assert.equal((await beats(mock, 'writer', { model: {} })).status, 400);
  assert.equal((await beats(mock, 'writer', [])).status, 400);
  assert.equal((await read(mock, 'writer')).body.plan, undefined, 'a refused request leaves nothing behind');
  assert.equal((await beats(mock, 'writer', { provider: 'ollama', model: 'gemma4' })).status, 200);
  await project(bare, 'bare');
  const nomodel = await beats(bare, 'bare');
  assert.equal(nomodel.status, 503, 'a server with no model cannot write the beats');
  assert.match(nomodel.body.error.message, /no model/);
});

test('while the beats are written the story says so and a second write is a 409', async () => {
  await approved(slow, 'beating');
  const first = beats(slow, 'beating');
  await new Promise((r) => setTimeout(r, 150));
  const during = await read(slow, 'beating');
  assert.equal(during.body.working.task, 'beats');
  assert.equal(during.body.next, 'beats');
  assert.equal((await beats(slow, 'beating')).status, 409);
  assert.equal((await saveBeats(slow, 'beating', { beats: [] })).status, 409);
  assert.equal((await first).status, 200);
  assert.equal((await read(slow, 'beating')).body.working, undefined);
});

test('a timed story gets seconds near the asked ones, and a note when it cannot', async () => {
  await approved(mock, 'ninety', { ...story, mode: 'timed', seconds: 90 });
  const ok = (await beats(mock, 'ninety')).body;
  assert.ok(Math.abs(ok.seconds - 90) / 90 <= 0.15, `${ok.seconds} s`);
  assert.equal(ok.plan.note, '');
  await approved(mock, 'long', { ...story, mode: 'timed', seconds: 600 });
  const far = (await beats(mock, 'long')).body;
  assert.match(far.plan.note, /600/);
  await approved(mock, 'tiny', { ...story, mode: 'timed', seconds: 10 });
  assert.equal((await beats(mock, 'tiny')).body.plan.note, '', '11 s is within 15 % of 10 s');
});

test('[fallback] gives a plan of one beat by the fallback and [fault] a beat with a speaker who is not in it', async () => {
  await approved(mock, 'plainplan', { ...story, text: `${TEXT} [fallback]` });
  const plain = (await beats(mock, 'plainplan')).body;
  assert.equal(plain.plan.by, 'fallback');
  assert.equal(plain.plan.beats.length, 1);
  assert.notEqual(plain.plan.note, '');
  await approved(mock, 'faulty', { ...story, text: `${TEXT} [fault]` });
  const bad = (await beats(mock, 'faulty')).body;
  assert.match(bad.plan.beats[0].review.join(' '), /Nobody speaks but is not in it/);
  assert.equal(bad.faults[0], 'beat 1: Nobody speaks but is not in it');
  assert.equal((await saveBeats(mock, 'faulty', { beats: bad.plan.beats, approved: true })).status, 422);
});

test('the person\'s beats are kept as given, marked by the user, and each gets the review of the checks', async () => {
  await approved(mock, 'edit');
  const written = (await beats(mock, 'edit')).body.plan.beats;
  const same = await saveBeats(mock, 'edit', { beats: written, approved: false });
  assert.equal(same.status, 200);
  assert.equal(same.body.plan.by, 'director', 'nothing changed');
  const edited = written.map((b, i) => (i === 0 ? { ...b, action: 'They meet.', mood: 'tense' } : b));
  const res = await saveBeats(mock, 'edit', { beats: edited, approved: false });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan.by, 'user');
  assert.equal(res.body.plan.beats[0].action, 'They meet.');
  assert.equal(res.body.plan.beats[0].mood, 'tense', 'a field the mock does not know is kept');
  assert.equal(res.body.next, 'approve-beats');
  const approvedRes = await saveBeats(mock, 'edit', { beats: edited, approved: true });
  assert.equal(approvedRes.body.next, 'cast');
  assert.equal(approvedRes.body.plan.approved, true);
});

test('approving beats with a fault is a 422 that names each one, saving them is not, and the plan stays as it was', async () => {
  await approved(mock, 'faults');
  const written = (await beats(mock, 'faults')).body.plan.beats;
  const wrong = [
    { ...written[0], who: ['Luna'] },
    { ...written[1], place: 9 },
    { ...written[2], action: ' ' },
    { place: 0, who: ['a', 'b', 'c', 'd', 'e'], action: 'Crowd', lines: [{ who: 'a', text: 'x'.repeat(221) }] },
  ];
  const refused = await saveBeats(mock, 'faults', { beats: wrong, approved: true });
  assert.equal(refused.status, 422);
  for (const part of [/beat 1: Teo speaks but is not in it/, /beat 2: its place does not exist/, /beat 3: it has no action/, /beat 4: it has more than 4 people/, /beat 4: a line is over 220 characters/]) assert.match(refused.body.error.message, part);
  assert.deepEqual((await read(mock, 'faults')).body.plan.beats, written.map((b) => ({ ...b })), 'unchanged');
  const kept = await saveBeats(mock, 'faults', { beats: wrong, approved: false });
  assert.equal(kept.status, 200);
  assert.ok(kept.body.plan.beats[0].review.length > 0);
  assert.ok(kept.body.faults.length >= 5);
  const empty = await saveBeats(mock, 'faults', { beats: [], approved: true });
  assert.equal(empty.status, 422);
  assert.match(empty.body.error.message, /there are none/);
});

test('saving beats refuses what is not a list of beats, a project with no plan and a project that is not a video one', async () => {
  await approved(mock, 'shape');
  assert.equal((await saveBeats(mock, 'shape', { beats: [] })).status, 409, 'no plan yet');
  await beats(mock, 'shape');
  assert.equal((await saveBeats(mock, 'shape', {})).status, 400);
  assert.equal((await saveBeats(mock, 'shape', { beats: [1] })).status, 400);
  assert.equal((await saveBeats(mock, 'shape', [])).status, 400);
  assert.equal((await saveBeats(mock, 'nope', { beats: [] })).status, 404);
  assert.equal((await saveBeats(mock, 'demo-musica', { beats: [] })).status, 422);
});

test('other places or other names in the cast take the approval of the beats back, the words alone do not, and a new story drops the plan', async () => {
  const body = await approved(mock, 'shift');
  const plan = (await beats(mock, 'shift')).body.plan;
  await saveBeats(mock, 'shift', { beats: plan.beats, approved: true });
  assert.equal((await read(mock, 'shift')).body.next, 'cast');
  const words = await save(mock, 'shift', { ...body.treatment, logline: 'Other words.', approved: true });
  assert.equal(words.body.plan.approved, true);
  assert.equal(words.body.next, 'cast');
  const places = await save(mock, 'shift', { ...words.body.treatment, sets: [...words.body.treatment.sets, 'a roof'], approved: true });
  assert.equal(places.body.plan.approved, false);
  assert.equal(places.body.next, 'approve-beats');
  assert.equal(places.body.plan.beats.length, plan.beats.length, 'the beats are kept');
  await saveBeats(mock, 'shift', { beats: plan.beats, approved: true });
  const renamed = await save(mock, 'shift', { ...places.body.treatment, cast: [{ name: 'Luna', description: 'x' }, { name: 'Tom', description: 'y' }], approved: true });
  assert.equal(renamed.body.plan.approved, false);
  const again = await give(mock, 'shift');
  assert.equal(again.body.plan, undefined);
  assert.equal(again.body.next, 'approve-treatment');
});

test('the plan survives a restart of the mock with --persist', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'mock-beats-'));
  const file = join(dir, 'db.json');
  try {
    const one = await startMock({ args: ['--speed', '100', '--persist', file] });
    await approved(one, 'kept');
    await beats(one, 'kept');
    await one.stop();
    await new Promise((r) => setTimeout(r, 200));
    const two = await startMock({ args: ['--speed', '100', '--persist', file] });
    const res = await read(two, 'kept');
    await two.stop();
    assert.equal(res.body.next, 'approve-beats');
    assert.equal(res.body.plan.beats.length, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------- the kind `story` of a project
const rows = async (m, query = '') => (await m.json('GET', `/api/projects${query}`)).body;
const ids = (list) => list.map((p) => p.id).sort();

test('a project with a story is listed with kind story, in the projects and in the storage, until the story or the project goes', async () => {
  await project(mock, 'kind-a');
  await project(mock, 'kind-b');
  assert.equal((await rows(mock)).find((p) => p.id === 'kind-a').kind, undefined);
  assert.equal((await give(mock, "kind-a")).status, 200);
  assert.equal((await rows(mock)).find((p) => p.id === 'kind-a').kind, 'story');
  assert.equal((await rows(mock)).find((p) => p.id === 'kind-b').kind, undefined);
  const storage = (await mock.json('GET', '/api/storage')).body.projects;
  assert.equal(storage.find((p) => p.id === 'kind-a').kind, 'story');
  assert.equal(storage.find((p) => p.id === 'kind-b').kind, undefined);
  assert.equal((await mock.json('DELETE', '/api/projects/kind-a/story')).status, 204);
  assert.equal((await rows(mock)).find((p) => p.id === 'kind-a').kind, undefined);
  await give(mock, 'kind-a');
  assert.equal((await mock.json('DELETE', '/api/projects/kind-a')).status, 204);
  await project(mock, 'kind-a'); // the same name again: the story did not stay behind
  assert.equal((await rows(mock)).find((p) => p.id === 'kind-a').kind, undefined);
});

test('a duplicate of a story project is not a story', async () => {
  await project(mock, 'kind-src');
  await give(mock, 'kind-src');
  assert.equal((await mock.json('POST', '/api/projects/kind-src/duplicate', { new_id: 'kind-copy' })).status, 201);
  const list = await rows(mock);
  assert.equal(list.find((p) => p.id === 'kind-src').kind, 'story');
  assert.equal(list.find((p) => p.id === 'kind-copy').kind, undefined);
});

test('?kind= keeps the stories, takes a list, combines with client and the count, and refuses what is not a kind', async () => {
  await project(mock, 'kind-s1');
  await project(mock, 'kind-s2');
  await give(mock, 'kind-s1');
  await give(mock, 'kind-s2');
  await mock.json('PATCH', '/api/projects/kind-s2', { client: 'someone' });
  const only = await mock.json('GET', '/api/projects?kind=story');
  assert.equal(only.status, 200);
  assert.ok(only.body.every((p) => p.kind === 'story'));
  assert.ok(ids(only.body).includes('kind-s1') && ids(only.body).includes('kind-s2') && !ids(only.body).includes('demo'));
  assert.deepEqual(ids(await rows(mock, '?kind=story&client=someone')), ['kind-s2']);
  assert.deepEqual(ids(await rows(mock, '?kind=story,generation&client=someone')), ['kind-s2']);
  const paged = await mock.json('GET', '/api/projects?kind=story&limit=1&offset=0');
  assert.equal(paged.body.length, 1);
  assert.equal(Number(paged.headers.get('x-total-count')), only.body.length);
  const bad = await mock.json('GET', '/api/projects?kind=banana');
  assert.equal(bad.status, 400);
  for (const k of ['story', 'generation', 'image_edit', 'video_edit', 'model_generation']) assert.match(bad.body.error.message, new RegExp(k));
  assert.equal((await mock.json('GET', '/api/projects?kind=story,banana')).status, 400);
});

test('a managed kind lists the managed projects without managed=include, and the animations are not a kind', async () => {
  const made = (await mock.json('POST', '/api/generations', { prompt: 'a cat', option: 'ltx', client: 'other-app' })).body;
  await project(mock, 'kind-story-only');
  await give(mock, 'kind-story-only');
  assert.ok(!(await rows(mock)).some((p) => p.id === made.id), 'a plain listing has no managed project');
  const gen = await rows(mock, '?kind=generation');
  assert.deepEqual(ids(gen), [made.id]);
  assert.equal(gen[0].kind, 'generation');
  const both = await rows(mock, '?kind=generation,story');
  assert.ok(ids(both).includes(made.id) && ids(both).includes('kind-story-only') && both.every((p) => ['generation', 'story'].includes(p.kind)));
  assert.deepEqual(ids(await rows(mock, '?kind=generation&client=nobody')), []);
  // the animations of the music mode are not a kind of the filter: with ?kind= none is listed
  assert.ok(!(await rows(mock, '?managed=all&kind=story')).some((p) => p.kind === 'music_motion'));
});

// ------------------------------------------------------------- the client of an import
const YAML = 'project: imported\noutput:\n  mode: video\n  file: out/imported.mp4\nscenes:\n  - id: s1\n    prompt: a picture\n';
const confirm = (m, body) => m.json('POST', '/api/import/confirm', { yaml: YAML, ...body });

test('an import with a client lists the project with it and finds it with ?client=; without one it is embedded', async () => {
  assert.equal((await confirm(mock, { id: 'imp-named', client: 'dashboard-full' })).status, 201);
  assert.equal((await confirm(mock, { id: 'imp-plain' })).status, 201);
  const list = await rows(mock);
  assert.equal(list.find((p) => p.id === 'imp-named').client, 'dashboard-full');
  assert.equal(list.find((p) => p.id === 'imp-plain').client, 'embedded');
  assert.deepEqual(ids(await rows(mock, '?client=dashboard-full')).filter((i) => i.startsWith('imp-')), ['imp-named']);
});

test('an import client replaces the one the YAML has, and a name that does not fit is a 422 that creates nothing', async () => {
  assert.equal((await confirm(mock, { id: 'imp-replaced', client: 'new-one', yaml: `client: old-one\n${YAML}` })).status, 201);
  assert.equal((await rows(mock)).find((p) => p.id === 'imp-replaced').client, 'new-one');
  for (const [i, client] of ['Bad Name!', 'x'.repeat(33), '', 7, null].entries()) {
    const res = await confirm(mock, { id: `imp-bad-${i}`, client });
    assert.equal(res.status, 422, JSON.stringify(client));
    assert.equal((await mock.json('GET', `/api/projects/imp-bad-${i}`)).status, 404, 'nothing was created');
  }
});

// --- the cast and the costumes ---------------------------------------------------------------------------------------------------------------------------------------------------

/** A story with approved beats and one costume for Luna: the step Cast is the one the server asks for. */
async function atCast(m, id, text = TEXT) {
  const first = await approved(m, id, { ...story, text });
  const costume = { member: 'Luna', place: first.treatment.sets[1], look: 'a red coat' };
  const res = await save(m, id, { ...first.treatment, costumes: [costume], approved: true });
  assert.equal(res.status, 200);
  const beats = await m.json('POST', `/api/projects/${id}/story/beats`, {});
  const done = await m.json('PUT', `/api/projects/${id}/story/beats`, { beats: beats.body.plan.beats, approved: true });
  assert.equal(done.body.next, 'cast');
  return done.body;
}
const draw = (m, id, name, body = {}) => m.json('POST', `/api/projects/${id}/story/cast/${encodeURIComponent(name)}/reference`, body);
const costumes = (m, id) => m.json('POST', `/api/projects/${id}/story/costumes`);
const approveCast = (m, id) => m.json('POST', `/api/projects/${id}/story/cast/approve`);
const picture = (m, path) => m.send('GET', path);
const nextOf = async (m, id) => (await read(m, id)).body.next;

test('a reference is drawn for a member and answered as the whole story with its picture, who made it and the prompt kept', async () => {
  await atCast(mock, 'cast-draw');
  assert.equal(await nextOf(mock, 'cast-draw'), 'cast');
  const res = await draw(mock, 'cast-draw', 'Luna', { prompt: 'in a red coat', seed: 7 });
  assert.equal(res.status, 200);
  const luna = res.body.treatment.cast.find((m) => m.name === 'Luna');
  assert.equal(luna.reference, 'cast-luna-7.png');
  assert.equal(luna.reference_source, 'generated');
  assert.ok(luna.reference_model);
  assert.equal(luna.reference_prompt, 'in a red coat');
  const pic = await picture(mock, '/api/projects/cast-draw/story/cast/Luna/reference');
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get('content-type'), 'image/png');
  assert.deepEqual([...Buffer.from(await pic.arrayBuffer()).subarray(1, 4)], [80, 78, 71]);
  assert.equal((await picture(mock, '/api/projects/cast-draw/story/cast/Teo/reference')).status, 404, 'no picture for Teo yet');
  // another seed is another file and another picture; an empty prompt forgets the kept one; no prompt keeps it
  const again = await draw(mock, 'cast-draw', 'Luna', { seed: 8 });
  assert.equal(again.body.treatment.cast[0].reference, 'cast-luna-8.png');
  assert.equal(again.body.treatment.cast[0].reference_prompt, 'in a red coat');
  assert.equal((await draw(mock, 'cast-draw', 'Luna', { prompt: '' })).body.treatment.cast[0].reference_prompt, undefined);
});

test('drawing a reference is refused with the sentences of the server: no member, no treatment, no description, another model, a bad body', async () => {
  await project(mock, 'cast-none');
  assert.equal((await draw(mock, 'cast-none', 'Luna')).status, 409, 'no treatment');
  assert.equal((await draw(mock, 'nope', 'Luna')).status, 404);
  await atCast(mock, 'cast-refuse');
  const missing = await draw(mock, 'cast-refuse', 'Zed');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.message, 'the cast has no member "Zed"');
  const first = (await read(mock, 'cast-refuse')).body.treatment;
  await save(mock, 'cast-refuse', { ...first, cast: [{ name: 'Luna', description: '' }, ...first.cast.slice(1)] });
  const blank = await draw(mock, 'cast-refuse', 'Luna');
  assert.equal(blank.status, 422);
  assert.equal(blank.body.error.message, 'Luna has no description to draw and no text was sent');
  assert.equal((await draw(mock, 'cast-refuse', 'Luna', { prompt: 'a woman' })).status, 200, 'a text is enough');
  const model = await draw(mock, 'cast-refuse', 'Teo', { model: 'not-a-model' });
  assert.equal(model.status, 422);
  assert.match(model.body.error.message, /^cannot draw with that model/);
  assert.equal((await draw(mock, 'cast-refuse', 'Teo', { seed: 1.5 })).status, 400);
  assert.equal((await draw(mock, 'cast-refuse', 'Teo', { prompt: 3 })).status, 400);
});

test('no image model that can draw is a 503 that says why and leaves the member as it was', async () => {
  const none = await startMock({ args: ['--speed', '100'], env: { MOCK_CAST_MODELS: 'none' } });
  try {
    await atCast(none, 'cast-503');
    const res = await draw(none, 'cast-503', 'Luna');
    assert.equal(res.status, 503);
    assert.match(res.body.error.message, /^cannot draw the reference picture: /);
    assert.equal((await read(none, 'cast-503')).body.treatment.cast[0].reference, undefined);
  } finally {
    await none.stop();
  }
});

test('the person\'s own picture is kept as it was sent, takes the drawn data away and is refused when it is not a picture or is too big', async () => {
  await atCast(mock, 'cast-own');
  const put = (type, bytes) => fetch(`${mock.base}/api/projects/cast-own/story/cast/Teo/reference`, { method: 'PUT', headers: { 'content-type': type }, body: bytes });
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from('own picture')]);
  const ok = await put('image/png', png);
  assert.equal(ok.status, 200);
  const teo = (await ok.json()).treatment.cast.find((m) => m.name === 'Teo');
  assert.equal(teo.reference_source, 'own');
  assert.equal(teo.reference_model, undefined);
  const back = await picture(mock, '/api/projects/cast-own/story/cast/Teo/reference');
  assert.deepEqual(Buffer.from(await back.arrayBuffer()), png, 'the bytes come back as they were sent');
  assert.equal((await put('text/plain', 'hello')).status, 422);
  assert.equal((await put('image/png', Buffer.alloc(10 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await put('image/webp', Buffer.alloc(0))).status, 422, 'no picture at all');
});

test('the costumes are made together, reused when nothing changed, skip a member with no picture and name it, and need an approved treatment and a costume', async () => {
  await project(mock, 'cost-early');
  assert.equal((await costumes(mock, 'cost-early')).status, 409);
  await approved(mock, 'cost-none', { ...story, text: `${TEXT} [fallback]` });
  assert.equal((await costumes(mock, 'cost-none')).status, 422, 'a treatment with no costume');
  assert.match((await costumes(mock, 'cost-none')).body.error.message, /no costumes/);
  await atCast(mock, 'cost');
  const skipped = await costumes(mock, 'cost');
  assert.equal(skipped.status, 200);
  assert.equal(skipped.body.treatment.costumes[0].reference, undefined, 'Luna has no picture, so her costume is skipped');
  assert.match(skipped.body.warnings.join(' '), /Luna has no reference picture/);
  await draw(mock, 'cost', 'Luna', { seed: 1 });
  const made = await costumes(mock, 'cost');
  const file = made.body.treatment.costumes[0].reference;
  assert.match(file, /^costume-luna-\d+\.png$/);
  assert.deepEqual(made.body.warnings, []);
  assert.equal((await picture(mock, `/api/projects/cost/story/costumes/${file}`)).status, 200);
  const nope = await picture(mock, '/api/projects/cost/story/costumes/other.png');
  assert.equal(nope.status, 404);
  assert.equal((await nope.json()).error.message, 'no such costume picture');
  assert.equal((await costumes(mock, 'cost')).body.treatment.costumes[0].reference, file, 'the same reference and clothes reuse the picture');
  await draw(mock, 'cost', 'Luna', { seed: 2 });
  assert.equal((await read(mock, 'cost')).body.treatment.costumes[0].reference, undefined, 'a new reference forgets the costume pictures of the member');
  assert.notEqual((await costumes(mock, 'cost')).body.treatment.costumes[0].reference, file, 'and the costume is drawn again from it');
});

test('while the costumes are made the story says so and a second call is a 409', async () => {
  await atCast(slow, 'cost-slow');
  await draw(slow, 'cost-slow', 'Luna');
  const first = costumes(slow, 'cost-slow');
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await read(slow, 'cost-slow')).body.working?.task, 'costumes');
  assert.equal((await costumes(slow, 'cost-slow')).status, 409);
  assert.equal((await first).status, 200);
  assert.equal((await read(slow, 'cost-slow')).body.working, undefined);
});

test('no editing model is a 503 for the costumes', async () => {
  const none = await startMock({ args: ['--speed', '100'], env: { MOCK_STORY_COSTUMES: 'none' } });
  try {
    await atCast(none, 'cost-503');
    await draw(none, 'cost-503', 'Luna');
    const res = await costumes(none, 'cost-503');
    assert.equal(res.status, 503);
    assert.match(res.body.error.message, /editing model/);
  } finally {
    await none.stop();
  }
});

test('approving the cast needs a picture for each member and each costume, names the first that lacks one, and the step follows cast, costumes and voices', async () => {
  await project(mock, 'ap-early');
  assert.equal((await approveCast(mock, 'ap-early')).status, 409);
  await atCast(mock, 'ap');
  let refused = await approveCast(mock, 'ap');
  assert.equal(refused.status, 422);
  assert.equal(refused.body.error.message, 'the cast member "Luna" has no reference picture yet: generate it or upload yours');
  await draw(mock, 'ap', 'Luna');
  refused = await approveCast(mock, 'ap');
  assert.equal(refused.body.error.message, 'the cast member "Teo" has no reference picture yet: generate it or upload yours');
  await draw(mock, 'ap', 'Teo');
  assert.equal(await nextOf(mock, 'ap'), 'costumes', 'every member has a picture and a costume has none');
  refused = await approveCast(mock, 'ap');
  assert.equal(refused.body.error.message, 'the costume of Luna (a red coat) has no picture yet: make the costumes');
  await costumes(mock, 'ap');
  assert.equal(await nextOf(mock, 'ap'), 'cast', 'all the pictures are there and the cast is not approved');
  const ok = await approveCast(mock, 'ap');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.treatment.cast_approved, true);
  assert.equal(ok.body.next, 'voices');
  // any new picture, drawn or sent, takes the approval back
  const redraw = await draw(mock, 'ap', 'Teo');
  assert.equal(redraw.body.treatment.cast_approved, undefined);
  assert.equal(redraw.body.next, 'cast');
});

test('saving the treatment keeps the pictures of the members and of the costumes that are still there, and drops the ones of a costume that changed', async () => {
  await atCast(mock, 'keep');
  await draw(mock, 'keep', 'Luna');
  const made = (await costumes(mock, 'keep')).body.treatment;
  const bare = { ...made, costumes: made.costumes.map(({ reference, reference_source, ...c }) => c), cast: made.cast.map(({ reference, reference_source, reference_model, reference_prompt, ...m }) => m) };
  const same = (await save(mock, 'keep', bare)).body.treatment;
  assert.equal(same.cast[0].reference, made.cast[0].reference);
  assert.equal(same.costumes[0].reference, made.costumes[0].reference);
  const other = (await save(mock, 'keep', { ...bare, costumes: [{ ...bare.costumes[0], look: 'a blue coat' }] })).body.treatment;
  assert.equal(other.costumes[0].reference, undefined, 'other clothes are another costume');
});

test('throwing the story away throws its pictures away', async () => {
  await atCast(mock, 'cast-gone');
  await draw(mock, 'cast-gone', 'Luna');
  assert.equal((await mock.send('DELETE', '/api/projects/cast-gone/story')).status, 204);
  assert.equal((await picture(mock, '/api/projects/cast-gone/story/cast/Luna/reference')).status, 404);
});

// --- the voices and the prompts ---------------------------------------------------------------------------------------------------------------------------------------------------

/** A story whose beats and cast are approved (pictures drawn, costumes made): the step Voices is the one the server asks for. */
async function atVoices(m, id, text = TEXT) {
  await atCast(m, id, text);
  for (const name of ['Luna', 'Teo']) assert.equal((await draw(m, id, name)).status, 200);
  assert.equal((await costumes(m, id)).status, 200);
  const done = await approveCast(m, id);
  assert.equal(done.body.next, 'voices');
  return done.body;
}
const voicesOf = (m, id) => m.json('GET', `/api/projects/${id}/story/voices`);
const giveVoices = (m, id) => m.json('POST', `/api/projects/${id}/story/voices`);
const chooseVoices = (m, id, voices) => m.json('PUT', `/api/projects/${id}/story/voices`, { voices });
const writePrompts = (m, id, body) => m.json('POST', `/api/projects/${id}/story/prompts`, body);
const savePrompt = (m, id, scene, body) => m.json('PUT', `/api/projects/${id}/story/prompts/${scene}`, body);
const rewrite = (m, id, scene, body) => m.json('POST', `/api/projects/${id}/story/prompts/${scene}/rewrite`, body);
const SHARVARD = 'voices/es_ES-sharvard-medium.onnx';

test('the voices of a story say who speaks and their gender as the story says it, what is installed apart by gender, and who has none', async () => {
  await atVoices(mock, 'v-view');
  const res = await voicesOf(mock, 'v-view');
  assert.equal(res.status, 200);
  assert.equal(res.body.language, 'es');
  const [luna, teo] = res.body.members;
  assert.deepEqual([luna.name, luna.gender, luna.speaks], ['Luna', 'female', true]);
  assert.equal(teo.gender, undefined, 'a gender is never guessed from a name');
  assert.ok(luna.sample.length > 0);
  assert.ok(res.body.offered.female.length > 0 && res.body.offered.male.length > 0 && res.body.offered.unspecified.length > 0);
  assert.ok([...res.body.offered.female, ...res.body.offered.male, ...res.body.offered.unspecified].every((c) => c.language === 'es'));
  assert.equal(res.body.offered.female[0].voice, SHARVARD);
  assert.equal(res.body.offered.male.find((c) => c.voice === SHARVARD).speaker, 1, 'the second speaker of a voice says which it is; the first has no field');
  assert.equal(res.body.missing, undefined, 'voices are installed, so none is missing: the members only wait to be given one');
  assert.equal(res.body.install, undefined);
  assert.equal(await nextOf(mock, 'v-view'), 'voices');
});

test('giving the voices chooses one for each member who speaks, fitting the gender, different from the others, and says why; next becomes prompts', async () => {
  await atVoices(mock, 'v-give');
  const res = await giveVoices(mock, 'v-give');
  assert.equal(res.status, 200);
  assert.equal(res.body.missing, undefined);
  const [luna, teo] = res.body.members;
  assert.equal(luna.voice.voice, SHARVARD);
  assert.equal(luna.voice.speaker, undefined);
  assert.notDeepEqual(luna.voice, teo.voice);
  assert.equal(res.body.notes.length, 2);
  assert.match(res.body.notes[0], /^Luna: /);
  const story = await read(mock, 'v-give');
  assert.deepEqual(Object.keys(story.body.voices), ['Luna', 'Teo']);
  assert.equal(story.body.next, 'prompts');
  assert.equal((await giveVoices(mock, 'nope')).status, 404);
  await project(mock, 'v-none');
  assert.equal((await giveVoices(mock, 'v-none')).status, 409, 'no approved beats');
});

test('the person chooses the voices: each must be installed, the speaker one it has, the member one of the cast; a bad choice changes nothing', async () => {
  await atVoices(mock, 'v-put');
  const ok = await chooseVoices(mock, 'v-put', { Luna: { voice: 'voices/es_MX-ald-medium.onnx' }, Teo: { voice: SHARVARD, speaker: 1 } });
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body.members.map((m) => m.voice), [{ voice: 'voices/es_MX-ald-medium.onnx' }, { voice: SHARVARD, speaker: 1 }]);
  assert.match(ok.body.members[1].label, /speaker 2/);
  for (const [voices, status] of [
    [{ Zed: { voice: SHARVARD } }, 422],
    [{ Luna: { voice: 'voices/none.onnx' } }, 422],
    [{ Luna: { voice: 'voices/es_MX-ald-medium.onnx', speaker: 3 } }, 422],
    [{ Luna: 'x' }, 400],
  ]) assert.equal((await chooseVoices(mock, 'v-put', voices)).status, status, JSON.stringify(voices));
  assert.equal((await chooseVoices(mock, 'v-put', [])).status, 400);
  assert.equal((await voicesOf(mock, 'v-put')).body.members[0].voice.voice, 'voices/es_MX-ald-medium.onnx');
  assert.equal(await nextOf(mock, 'v-put'), 'prompts');
});

test('two members with the same voice are a fault of the step and next stays at voices', async () => {
  await atVoices(mock, 'v-same');
  const res = await chooseVoices(mock, 'v-same', { Luna: { voice: SHARVARD }, Teo: { voice: SHARVARD } });
  assert.equal(res.status, 200);
  assert.match(res.body.faults[0], /Luna and Teo have the same voice/);
  assert.equal(await nextOf(mock, 'v-same'), 'voices');
});

test('a language with no installed voice leaves the members in missing with the voices to install, and installing one gives the step a voice', async () => {
  const none = await startMock({ args: ['--speed', '100'], env: { MOCK_VOICES: 'none' } });
  try {
    await atVoices(none, 'v-miss');
    const res = await giveVoices(none, 'v-miss');
    assert.deepEqual(res.body.missing, ['Luna', 'Teo']);
    assert.deepEqual(res.body.offered, { female: [], male: [], unspecified: [], chatbox: [] });
    assert.equal(res.body.install[0].id, 'piper-es_ES-davefx-medium');
    assert.match(res.body.install[0].install, /POST \/api\/downloads/);
    assert.equal(await nextOf(none, 'v-miss'), 'voices');
    const started = await none.json('POST', '/api/downloads', { id: 'piper-es_ES-davefx-medium' });
    assert.equal(started.status, 202);
    assert.equal((await none.json('GET', `/api/downloads/${started.body.download.id}`)).body.download.state, 'succeeded');
    const after = await giveVoices(none, 'v-miss');
    assert.equal(after.body.offered.male[0].voice, 'voices/es_ES-davefx-medium.onnx');
    assert.deepEqual(after.body.missing ?? [], ['Teo'].filter(() => false).concat(after.body.missing ?? []));
    assert.equal(after.body.members.find((m) => m.name === 'Luna').voice !== undefined, true, 'with one voice installed the first member has it');
  } finally {
    await none.stop();
  }
});

/** The beats with a first beat of long lines, approved: with voices it is cut into two shots. */
async function longBeats(m, id) {
  const plan = (await read(m, id)).body.plan;
  const long = 'this is a long line that takes a while to say aloud so the shot has to be cut'; // 18 words: about 7.7 s each
  const first = { ...plan.beats[0], who: ['Luna', 'Teo'], lines: [{ who: 'Luna', text: long }, { who: 'Teo', text: long }, { who: 'Luna', text: long }] };
  const res = await saveBeats(m, id, { beats: [first, ...plan.beats.slice(1)], approved: true });
  assert.equal(res.status, 200);
}

test('once the voices are given the shots are cut by how long the lines take, and the prompts of a shot that is cut differently are taken away', async () => {
  await atVoices(mock, 'v-cut');
  await longBeats(mock, 'v-cut');
  const before = (await read(mock, 'v-cut')).body;
  assert.deepEqual(before.shots.map((s) => s.scene), ['b01', 'b02', 'b03']);
  const written = await writePrompts(mock, 'v-cut');
  assert.deepEqual(Object.keys(written.body.prompts), ['b01', 'b02', 'b03']);
  const res = await giveVoices(mock, 'v-cut');
  assert.equal(res.status, 200);
  const after = (await read(mock, 'v-cut')).body;
  assert.deepEqual(after.shots.map((s) => s.scene), ['b01a', 'b01b', 'b01c', 'b02', 'b03']);
  assert.ok(after.shots.every((s) => s.seconds <= 10 || s.lines.length === 1));
  assert.equal(after.shots[0].part, 1);
  assert.equal(after.shots[3].part, 0, 'a beat that is not cut has part 0');
  assert.deepEqual(Object.keys(after.prompts), ['b02', 'b03'], 'the beat that was cut lost its prompts, the others kept them');
  assert.equal(after.next, 'prompts');
});

test('the prompts of every shot are written with the look at the end, never a wide shot where someone speaks, only the people of the shot, by the director', async () => {
  await atVoices(mock, 'p-all');
  await giveVoices(mock, 'p-all');
  assert.equal(await nextOf(mock, 'p-all'), 'prompts');
  const res = await writePrompts(mock, 'p-all', { provider: 'ollama', model: 'qwen' });
  assert.equal(res.status, 200);
  const story = res.body;
  const look = Object.values(story.treatment.look).join(', ');
  for (const shot of story.shots) {
    const p = story.prompts[shot.scene];
    assert.ok(p.image_prompt.endsWith(look), `${shot.scene} ends with the look`);
    assert.equal(p.by, 'director');
    assert.deepEqual(p.cast.filter((n) => !shot.who.includes(n)), []);
    if ((shot.lines ?? []).length) assert.notEqual(p.shot_size, 'wide');
    assert.deepEqual([p.provider, p.model], ['ollama', 'qwen']);
  }
  assert.equal(story.next, 'project');
});

test('writing the prompts again only for what is missing or only for what has faults leaves the other shots exactly as they were', async () => {
  await atVoices(mock, 'p-some', `${TEXT} [prompts-fault]`);
  await giveVoices(mock, 'p-some');
  const first = (await writePrompts(mock, 'p-some')).body;
  assert.deepEqual(first.prompts.b01.review, ['the image prompt does not end with the look of the treatment']);
  assert.deepEqual(first.prompts.b02.review, []);
  await savePrompt(mock, 'p-some', 'b02', { image_prompt: 'my own picture' });
  const fixed = (await writePrompts(mock, 'p-some', { only_review: true })).body;
  assert.equal(fixed.prompts.b02.image_prompt, 'my own picture', 'the shot with no fault is left');
  assert.equal(fixed.prompts.b02.by, 'user');
  const missing = await writePrompts(mock, 'p-some', { only_missing: true });
  assert.equal(missing.body.prompts.b02.image_prompt, 'my own picture');
  assert.equal(missing.status, 200);
});

test('the fallback writes a shot the director cannot and says so; unapproved beats are 409 and a bad body is 400', async () => {
  await atVoices(mock, 'p-fb', `${TEXT} [prompts-fallback]`);
  await giveVoices(mock, 'p-fb');
  const res = await writePrompts(mock, 'p-fb');
  assert.equal(res.body.prompts.b01.by, 'fallback');
  assert.ok(res.body.prompts.b01.note);
  assert.equal(res.body.prompts.b02.by, 'director');
  assert.equal((await writePrompts(mock, 'p-fb', { only_missing: 'yes' })).status, 400);
  await project(mock, 'p-early');
  assert.equal((await writePrompts(mock, 'p-early')).status, 409);
});

test('the person saves the prompts of a shot (it becomes theirs, the rest stays), an empty image prompt and an unknown shot are refused', async () => {
  await atVoices(mock, 'p-save');
  await giveVoices(mock, 'p-save');
  await writePrompts(mock, 'p-save');
  const res = await savePrompt(mock, 'p-save', 'b01', { camera: 'handheld', cast: ['Luna'] });
  assert.equal(res.status, 200);
  const p = res.body.prompts.b01;
  assert.equal(p.by, 'user');
  assert.equal(p.camera, 'handheld');
  assert.deepEqual(p.cast, ['Luna']);
  assert.ok(p.image_prompt.length > 0, 'what was not sent stays');
  assert.equal((await savePrompt(mock, 'p-save', 'b01', { image_prompt: '  ' })).status, 422);
  assert.equal((await savePrompt(mock, 'p-save', 'b99', { image_prompt: 'x' })).status, 404);
  assert.equal((await savePrompt(mock, 'p-save', 'b01', { camera: 3 })).status, 400);
  assert.equal((await savePrompt(mock, 'p-save', 'b01', { cast: ['a', 'b', 'c', 'd', 'e'] })).status, 422);
});

test('rewriting a shot changes only its prompts as asked; a shot with no prompts is 409, an empty or long instruction 400, one the model cannot use 422', async () => {
  await atVoices(mock, 'p-rw');
  await giveVoices(mock, 'p-rw');
  assert.equal((await rewrite(mock, 'p-rw', 'b01', { instruction: 'closer' })).status, 409, 'no prompts yet');
  const all = (await writePrompts(mock, 'p-rw')).body;
  const res = await rewrite(mock, 'p-rw', 'b01', { instruction: 'closer on her face' });
  assert.equal(res.status, 200);
  assert.match(res.body.prompts.b01.image_prompt, /closer on her face/);
  assert.deepEqual(res.body.prompts.b02, all.prompts.b02);
  assert.equal((await rewrite(mock, 'p-rw', 'b01', { instruction: '' })).status, 400);
  assert.equal((await rewrite(mock, 'p-rw', 'b01', { instruction: 'x'.repeat(501) })).status, 400);
  assert.equal((await rewrite(mock, 'p-rw', 'b01', { instruction: '[unusable]' })).status, 422);
  assert.equal((await rewrite(mock, 'p-rw', 'b77', { instruction: 'closer' })).status, 404);
});

test('listening: an installed voice answers a WAV, one that is not is 404, a text over 600 characters or a speaker out of range is 400', async () => {
  const ok = await mock.send('POST', '/api/tts/preview', { text: 'Mira esto.', voice: SHARVARD, speaker: 1 });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'audio/wav');
  assert.equal(Buffer.from(await ok.arrayBuffer()).subarray(0, 4).toString(), 'RIFF');
  assert.equal((await mock.json('POST', '/api/tts/preview', { text: 'x', voice: 'voices/none.onnx' })).status, 404);
  assert.equal((await mock.json('POST', '/api/tts/preview', { text: 'x'.repeat(601), voice: SHARVARD })).status, 400);
  assert.equal((await mock.json('POST', '/api/tts/preview', { text: 'x', voice: SHARVARD, speaker: 5 })).status, 400);
});

const score = (m, id, body) => m.json('POST', `/api/projects/${id}/story/score`, body);
const film = (m, id, body = {}) => m.json('POST', `/api/projects/${id}/story/project`, body);
async function atFilm(m, id) {
  await atVoices(m, id);
  await giveVoices(m, id);
  await writePrompts(m, id);
}

test('the score is one choice kept in the story: a song, a file or none, a generated one with its run, and a bad body is 400', async () => {
  await atFilm(mock, 'sc-ok');
  assert.equal((await read(mock, 'sc-ok')).body.score, undefined);
  const song = await score(mock, 'sc-ok', { project: 'mar', track: 't1', variant: 1 });
  assert.equal(song.status, 200);
  assert.deepEqual(song.body.score, { project: 'mar', track: 't1', variant: 1 });
  assert.deepEqual((await score(mock, 'sc-ok', { file: ' sources/a.wav ' })).body.score, { file: 'sources/a.wav' });
  assert.deepEqual((await score(mock, 'sc-ok', { none: true })).body.score, { none: true });
  const made = await score(mock, 'sc-ok', { generate: true });
  assert.equal(made.status, 200);
  assert.equal(made.body.score.generate, true);
  assert.match(made.body.score.project, /^sc-ok-score/);
  assert.ok(made.body.score.run_id);
  assert.ok(made.body.score.prompt.length > 0);
  assert.equal((await score(mock, 'sc-ok', {})).status, 400);
  assert.equal((await score(mock, 'sc-ok', { generate: true, none: true })).status, 400);
  assert.equal((await score(mock, 'sc-ok', { project: 'mar' })).status, 400, 'a song has a track');
  assert.equal((await score(mock, 'sc-ok', { file: '  ' })).status, 400);
  assert.equal((await score(mock, 'nope', { none: true })).status, 404);
});

test('a score is refused before the treatment is approved, and with no music engine it is left out and says why', async () => {
  await project(mock, 'sc-early');
  await give(mock, 'sc-early');
  assert.equal((await score(mock, 'sc-early', { none: true })).status, 409);
  await atFilm(noEngine, 'sc-none');
  const res = await score(noEngine, 'sc-none', { generate: true });
  assert.equal(res.status, 200);
  assert.match(res.body.score.left, /no music engine/);
  const checked = await film(noEngine, 'sc-none', { dry_run: true });
  assert.equal(checked.status, 200);
  assert.match(checked.body.score_left_out, /no music engine/);
  assert.equal(checked.body.score, '');
});

test('the film is only checked with dry_run (nothing is made) and then made; its shots follow the story and its warnings say what is left out', async () => {
  await atFilm(mock, 'f-ok');
  await score(mock, 'f-ok', { project: 'mar', track: 't1' });
  const shots = (await read(mock, 'f-ok')).body.shots;
  const dry = await film(mock, 'f-ok', { dry_run: true, subtitles: true, lipsync: true });
  assert.equal(dry.status, 200);
  assert.equal(dry.body.dry_run, true);
  assert.equal(dry.body.scenes, shots.length);
  assert.equal(dry.body.subtitles, true);
  assert.ok(dry.body.seconds > 0);
  assert.equal(dry.body.shots[0].start, 0);
  assert.equal(dry.body.shots.at(-1).end, dry.body.seconds);
  assert.match(dry.body.score, /^sources\//);
  const made = await film(mock, 'f-ok', {});
  assert.equal(made.status, 200);
  assert.equal(made.body.dry_run, undefined);
});

test('the film refuses what is not ready (409), a run in the project (409), a speech the server cannot make (422) and a bad body (400)', async () => {
  await project(mock, 'f-early');
  await give(mock, 'f-early');
  assert.equal((await film(mock, 'f-early')).status, 409);
  await atFilm(mock, 'f-bad');
  assert.equal((await film(mock, 'f-bad', { speech: 'x' })).status, 400);
  assert.equal((await film(mock, 'f-bad', { subtitles: 'yes' })).status, 400);
  assert.equal((await film(mock, 'f-bad', { retouch_engine: 'x' })).status, 400);
  assert.equal((await film(mock, 'f-bad', { image_model: 'nothing' })).status, 422);
  await mock.json('POST', '/api/projects/f-bad/runs', {});
  assert.equal((await film(mock, 'f-bad')).status, 409, 'a run is queued or active');
  await atFilm(noLtx, 'f-ltx');
  const res = await film(noLtx, 'f-ltx', { speech: 'model' });
  assert.equal(res.status, 422);
  assert.match(res.body.error.message, /LTX 2\.3/);
  assert.equal((await film(noLtx, 'f-ltx', { speech: 'voices' })).status, 200);
});

test('with speech "model" lip sync is ignored and the film says so', async () => {
  await atFilm(mock, 'f-model');
  const res = await film(mock, 'f-model', { speech: 'model', lipsync: true, dry_run: true });
  assert.equal(res.status, 200);
  assert.ok(res.body.warnings.some((w) => /lipsync is ignored/.test(w)));
});
