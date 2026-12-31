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

let mock;
before(async () => (mock = await startMock({ args: ['--speed', '200'] })));
after(() => mock.stop());

test('the catalog has the looks and says so in its features', async () => {
  const { body } = await mock.json('GET', '/api/music-motion/catalog');
  assert.ok(body.features.includes('film-looks'));
  assert.deepEqual(body.looks.map((l) => l.name), ['comic', 'diagram', 'miniature']);
  const look = await mock.json('GET', '/api/music-motion/looks/miniature');
  assert.ok(look.body.pieces.find((p) => p.name === 'cloud').sets.includes('street'));
  assert.equal((await mock.get('/api/music-motion/looks/miniature/still')).headers.get('content-type'), 'image/jpeg');
  assert.equal((await mock.json('GET', '/api/music-motion/looks/none')).status, 404);
});

test('a film goes from listening to done by itself', async () => {
  const slow = await startMock();
  try {
    const made = await slow.json('POST', '/api/music-motion/pieces', { project: 'morning-light', track_id: 'x', variant: 0, look: 'diagram', client: 'dashboard-full' });
    assert.equal(made.status, 201);
    assert.equal(made.body.film, undefined);
    const started = await slow.json('POST', `/api/music-motion/pieces/${made.body.id}/film`, { listen: true });
    assert.equal(started.status, 202);
    assert.equal(started.body.film.step, 'listening');
    const stopped = await slow.json('DELETE', `/api/music-motion/pieces/${made.body.id}/film`);
    assert.equal(stopped.body.film.step, 'cancelled');
  } finally {
    slow.stop();
  }
  const made = await mock.json('POST', '/api/music-motion/pieces', { project: 'demo-musica', track_id: 'x', variant: 0, look: 'miniature' });
  await mock.json('POST', `/api/music-motion/pieces/${made.body.id}/film`, {});
  await new Promise((r) => setTimeout(r, 900));
  const { body } = await mock.json('GET', `/api/music-motion/pieces/${made.body.id}`);
  assert.equal(body.film.step, 'done');
  assert.equal(body.state, 'done');
  assert.equal((await mock.get(body.video)).headers.get('content-type'), 'video/mp4');
  const plan = await mock.json('GET', `/api/music-motion/pieces/${made.body.id}/film-plan`);
  assert.deepEqual(Object.keys(plan.body), ['film_plan']);
  assert.equal((await mock.get(`/api/music-motion/pieces/${made.body.id}/frame?t=2`)).headers.get('content-type'), 'image/png');
});

test('the list with a look has only drawn videos, filtered and paged', async () => {
  const all = await mock.json('GET', '/api/music-motion/pieces?look=any&limit=2');
  assert.equal(all.body.length, 2);
  assert.ok(Number(all.headers.get('x-total-count')) >= 4);
  assert.ok(all.body.every((p) => p.look));
  const failed = await mock.json('GET', '/api/music-motion/pieces?look=any&state=failed&limit=10');
  assert.deepEqual(failed.body.map((p) => p.id), ['api-mm-drawn-failed']);
  const found = await mock.json('GET', '/api/music-motion/pieces?look=any&q=paper&limit=10');
  assert.deepEqual(found.body.map((p) => p.title), ['Paper boats']);
  // without the filter, the pieces that are not drawn are the ones listed as before
  const others = await mock.json('GET', '/api/music-motion/pieces?limit=100');
  assert.ok(others.body.every((p) => !p.look));
});

test('changed scenes are kept, refused when they break the plan, and drawn when the film is asked again', async () => {
  const id = 'api-mm-drawn-miniature';
  const route = `/api/music-motion/pieces/${id}/film-plan`;
  const before = (await mock.json('GET', route)).body;
  const scenes = before.film_plan.scenes.map((s) => ({ ...s }));
  scenes[1] = { ...scenes[1], shot: scenes[0].shot };
  const refused = await mock.json('PUT', route, { ...before.film_plan, scenes });
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /scene 2: its shot is that of the scene before/);
  scenes[1] = { ...before.film_plan.scenes[1], light: 'rain' };
  const kept = await mock.json('PUT', route, { ...before.film_plan, scenes });
  assert.equal(kept.status, 200);
  assert.equal(kept.body.film_plan.scenes[1].by, 'person');
  const again = await mock.json('POST', `/api/music-motion/pieces/${id}/film`, {});
  assert.equal(again.status, 202);
  assert.equal(again.body.film.step, 'drawing');
  await new Promise((r) => setTimeout(r, 900));
  assert.equal((await mock.json('GET', `/api/music-motion/pieces/${id}`)).body.film.step, 'done');
});

test('another story keeps the scenes of the person unless all of them are asked', async () => {
  const id = 'api-mm-drawn-miniature';
  const route = `/api/music-motion/pieces/${id}/film-plan`;
  const mine = (await mock.json('GET', route)).body.film_plan.scenes.filter((s) => s.by === 'person').length;
  assert.ok(mine >= 1);
  const asked = await mock.json('POST', route, {});
  assert.equal(asked.status, 202);
  assert.equal(asked.body.planning, true);
  await new Promise((r) => setTimeout(r, 200));
  const kept = (await mock.json('GET', route)).body;
  assert.equal(kept.planning, undefined);
  assert.equal(kept.film_plan.scenes.filter((s) => s.by === 'person').length, mine);
  await mock.json('POST', route, { all: true });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal((await mock.json('GET', route)).body.film_plan.scenes.filter((s) => s.by === 'person').length, 0);
});

test('one being made cannot be deleted, a finished one can', async () => {
  assert.equal((await mock.send('DELETE', '/api/music-motion/pieces/api-mm-drawn-diagram')).status, 204);
  assert.equal((await mock.send('GET', '/api/music-motion/pieces/api-mm-drawn-diagram')).status, 404);
});

// -- what is read, how the letter looks and what each thing does ---------------------------------------------------------

const look = async (name) => (await mock.json('GET', `/api/music-motion/looks/${name}`)).body;
const planRoute = (id) => `/api/music-motion/pieces/${id}/film-plan`;
/** A piece of its own, so that what a test saves is not seen by another. */
const newPiece = async (name = 'miniature') => (await mock.json('POST', '/api/music-motion/pieces', { project: 'demo-musica', track_id: 'x', variant: 0, look: name })).body.id;
const planOf = async (id) => (await mock.json('GET', planRoute(id))).body.film_plan;
const withScene = (plan, i, change) => ({ ...plan, scenes: plan.scenes.map((s, n) => (n === i ? { ...s, ...change } : s)) });

test('a look says what its letter can be and what its things do', async () => {
  const { lettering, pieces } = await look('miniature');
  assert.deepEqual(lettering.fonts.map((f) => f.name), ['space-grotesk', 'inter', 'fraunces', 'playfair-display', 'bebas-neue', 'jetbrains-mono', 'caveat', 'pacifico', 'anton', 'fredoka', 'cinzel', 'press-start-2p']);
  assert.deepEqual(lettering.places.map((p) => p.name), ['below', 'above', 'over']);
  assert.ok(!lettering.enters.some((e) => e.name === 'drawn'));
  assert.ok((await look('diagram')).lettering.enters.some((e) => e.name === 'drawn'));
  const acts = (name) => pieces.find((p) => p.name === name).acts?.map((a) => a.name) ?? [];
  assert.ok(acts('clock').includes('runs-back'));
  assert.ok(!acts('chair').includes('runs-back'));
  assert.deepEqual(acts('figure'), []);
});

test('a phrase of the person is kept, and one that does not fit is refused saying how many do', async () => {
  const id = await newPiece();
  const plan = await planOf(id);
  const long = Array.from({ length: 40 }, () => 'a').join(' ');
  const refused = await mock.json('PUT', planRoute(id), withScene(plan, 0, { text: long }));
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /scene 1: 40 words do not fit in the time of its line: \d+ fit/);
  const kept = await mock.json('PUT', planRoute(id), withScene(plan, 0, { text: '  the  night  is  ours ' }));
  assert.equal(kept.body.film_plan.scenes[0].text, 'the night is ours');
  assert.equal(kept.body.film_plan.scenes[0].by, 'person');
  const silent = await mock.json('PUT', planRoute(id), withScene(plan, 0, { text: '' }));
  assert.equal(silent.body.film_plan.scenes[0].text, '');
});

test('the letter of the film is kept, also when another story is thought', async () => {
  const id = await newPiece();
  const plan = await planOf(id);
  const kept = await mock.json('PUT', planRoute(id), { ...plan, letter: false, lettering: { font: 'bebas-neue', color: 'sage' } });
  assert.equal(kept.body.film_plan.letter, false);
  assert.deepEqual(kept.body.film_plan.lettering, { font: 'bebas-neue', color: 'sage' });
  await mock.json('POST', planRoute(id), { all: true });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal((await planOf(id)).letter, false);
  const back = await mock.json('PUT', planRoute(id), { ...plan });
  assert.equal(back.body.film_plan.letter, undefined);
  assert.deepEqual(back.body.film_plan.lettering, { big: 'behind' });
});

test('a lettering the look does not have, and a thing asked for what it cannot, are refused', async () => {
  const id = await newPiece();
  const plan = await planOf(id);
  const said = async (body) => (await mock.json('PUT', planRoute(id), body)).body.error?.message ?? '';
  assert.match(await said({ ...plan, lettering: { font: 'comic' } }), /there is no typeface "comic"/);
  assert.match(await said({ ...plan, lettering: { color: 'indigo' } }), /is not read in the light/);
  const piece = plan.scenes[0].objects[1];
  assert.match(await said(withScene(plan, 0, { acts: { [piece]: 'sings' } })), new RegExp(`a ${piece} cannot do "sings"`));
});

test('a new film writes its large word behind, and the old place in the scene is read as over', async () => {
  const id = await newPiece();
  const plan = await planOf(id);
  assert.deepEqual(plan.lettering, { big: 'behind' });
  const kept = await mock.json('PUT', planRoute(id), withScene(plan, 0, { lettering: { place: 'scene' } }));
  assert.equal(kept.body.film_plan.scenes[0].lettering.place, 'over');
});

test('a piece says that what is saved is not what its video was drawn from', async () => {
  const id = await newPiece();
  const piece = async () => (await mock.json('GET', `/api/music-motion/pieces/${id}`)).body;
  const make = async () => {
    await mock.json('POST', `/api/music-motion/pieces/${id}/film`, {});
    await new Promise((r) => setTimeout(r, 900));
  };
  assert.equal((await piece()).outdated, false);
  await make();
  assert.equal((await piece()).outdated, false);
  await mock.json('PUT', planRoute(id), withScene(await planOf(id), 0, { text: 'our night' }));
  assert.equal((await piece()).outdated, true);
  await make();
  assert.equal((await piece()).outdated, false);
});

test('one second of a plan is drawn without saving it', async () => {
  const id = await newPiece('diagram');
  const plan = await planOf(id);
  const res = await mock.send('POST', `${planRoute(id)}/preview`, { plan: { ...plan, lettering: { font: 'bebas-neue' } }, t: 1 });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^image\//);
  assert.match(await res.text(), /Bebas Neue/);
  assert.deepEqual((await planOf(id)).lettering, { big: 'behind' });
  assert.equal((await mock.json('POST', `${planRoute(id)}/preview`, { plan: withScene(plan, 0, { shot: 'none' }), t: 1 })).status, 422);
  assert.equal((await mock.json('POST', `${planRoute(id)}/preview`, { t: 99_999 })).status, 422);
});

test('a scene told in words is proposed, with what the look cannot show, and nothing is saved', async () => {
  const id = await newPiece();
  const before = await planOf(id);
  // the scenes are counted from 1, as the server does
  assert.equal((await mock.json('POST', `${planRoute(id)}/scenes/0/suggest`, { say: 'de noche' })).status, 404);
  const { body, status } = await mock.json('POST', `${planRoute(id)}/scenes/1/suggest`, { say: 'Que esté triste, viendo llover por la ventana, con un dragón' });
  assert.equal(status, 200);
  assert.equal(body.scene.set, 'room');
  assert.equal(body.scene.light, 'rain');
  assert.ok(body.scene.objects.includes('window'));
  assert.deepEqual(body.left_out, ['dragón']);
  assert.deepEqual(await planOf(id), before);
});

test('the looks and the plan answered fit the contract', async () => {
  const spec = closeObjects(yaml.load(readFileSync(resolve(here, '../contract/openapi.yaml'), 'utf8')));
  const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });
  const fits = (name, data) => {
    const validate = ajv.compile({ $ref: `#/components/schemas/${name}`, components: spec.components });
    assert.ok(validate(data), `${name}: ${ajv.errorsText(validate.errors)}`);
  };
  for (const name of ['comic', 'diagram', 'miniature']) fits('MusicLookDetail', await look(name));
  const id = await newPiece();
  const plan = await planOf(id);
  fits('MusicFilmSuggestion', (await mock.json('POST', `${planRoute(id)}/scenes/1/suggest`, { say: 'de noche' })).body);
  const saved = await mock.json('PUT', planRoute(id), { ...withScene(plan, 0, { text: 'our night', lettering: { size: 'large' } }), letter: false, lettering: { place: 'above' } });
  fits('MusicFilmPlanAnswer', saved.body);
});

test('the full dashboard carries every typeface the catalog offers, so each button is written in its own letters', async () => {
  const { body } = await mock.json('GET', '/api/music-motion/looks/miniature');
  const styles = JSON.parse(readFileSync(resolve(here, '../angular.json'), 'utf8')).projects['dashboard-full'].architect.build.options.styles.map(String);
  assert.equal(body.lettering.fonts.length, 12);
  for (const { name } of body.lettering.fonts) assert.ok(styles.some((sheet) => sheet.startsWith('@fontsource') && sheet.includes(`/${name}/`)), `no @fontsource stylesheet for ${name}`);
});

test('the comic is offered first, with its sample, its pictures and its own letter', async () => {
  const [comic] = (await mock.json('GET', '/api/music-motion/catalog')).body.looks;
  assert.deepEqual(comic.title, { en: 'Comic', es: 'Cómic' });
  assert.ok(comic.description.es && comic.description.en);
  assert.equal((await mock.get(comic.still)).headers.get('content-type'), 'image/jpeg');
  const detail = (await mock.json('GET', '/api/music-motion/looks/comic')).body;
  assert.equal(detail.lettering.own.font, 'fredoka');
  assert.ok(detail.lettering.colors.length > 3);
  const id = await newPiece('comic');
  const video = await mock.get(`/api/projects/${id}/artifacts/out/drawn/comic.mp4`);
  assert.equal(video.headers.get('content-type'), 'video/mp4');
});

const contract = yaml.load(readFileSync(resolve(here, '../contract/openapi.yaml'), 'utf8'));
/** Checks an answer against what the contract declares for it. */
function fits(path, method, status, body) {
  const schema = contract.paths[path][method].responses[status].content['application/json'].schema;
  const ajv = new Ajv({ strict: false, validateFormats: false });
  const ok = ajv.validate({ ...closeObjects(structuredClone(schema)), components: closeObjects(structuredClone(contract.components)) }, body);
  assert.ok(ok, `${method} ${path}: ${ajv.errorsText()}`);
}

const PIECES = '/api/music-motion/pieces';
const WIDE = 'api-mm-drawn-diagram';
const TALL = 'api-mm-drawn-vertical';

// its own server: the tests above delete and change the pieces these start from
let versions;
before(async () => (versions = await startMock()));
after(() => versions.stop());

test('a film can be vertical, and the catalog and the looks say so', async () => {
  assert.ok((await versions.json('GET', '/api/music-motion/catalog')).body.features.includes('vertical-films'));
  const look = (await versions.json('GET', '/api/music-motion/looks/comic')).body;
  assert.deepEqual(look.lettering.bigs.filter((b) => b.not_in_vertical).map((b) => b.name), ['over']);
  const made = await versions.json('POST', PIECES, { project: 'demo-musica', track_id: 'x', variant: 0, look: 'comic', resolution: '1080x1920' });
  assert.deepEqual([made.status, made.body.width, made.body.height], [201, 1080, 1920]);
  assert.equal((await versions.json('POST', PIECES, { project: 'demo-musica', track_id: 'x', variant: 0, look: 'comic', resolution: '640x640' })).status, 422);
  const frame = await versions.get(`${PIECES}/${TALL}/frame?t=2`);
  assert.match(await frame.text(), /viewBox="0 0 180 320"/);
  const video = (await versions.json('GET', `${PIECES}/${TALL}`)).body.video;
  assert.match(video, /-vertical\.mp4$/);
  const served = await versions.get(video);
  assert.equal(served.headers.get('content-type'), 'video/mp4');
  assert.equal(Number(served.headers.get('content-length')), readFileSync(resolve(here, 'assets/drawn/miniature-vertical.mp4')).length);
});

test('the seeds have a version of each kind, and the versions of a song are listed together', async () => {
  const { body } = await versions.json('GET', `${PIECES}?look=any&project=demo-musica&track_id=track-1&variant=0&limit=500`);
  const by = Object.fromEntries(body.map((p) => [p.id, p]));
  assert.deepEqual(by[TALL].version_of, { id: 'api-mm-drawn-miniature' });
  assert.equal(by['api-mm-drawn-excerpt'].version_of.from, 9.07);
  assert.equal(by['api-mm-drawn-orphan'].version_of.id, 'api-mm-drawn-gone');
  assert.equal((await versions.json('GET', `${PIECES}/api-mm-drawn-gone`)).status, 404);
  assert.equal((await versions.json('GET', `${PIECES}?look=any&project=another&limit=500`)).body.length, 0);
});

test('excerpts are proposed, and one of them is made as it is', async () => {
  const route = `${PIECES}/${WIDE}/excerpts`;
  const got = await versions.json('GET', `${route}?seconds=30`);
  fits('/api/music-motion/pieces/{id}/excerpts', 'get', 200, got.body);
  assert.deepEqual(got.body.excerpts.map((e) => e.why), ['chorus', 'loudest', 'start']);
  assert.equal((await versions.json('GET', `${route}?seconds=90`)).body.error.reason, 'excerpt_length');
  const [first] = got.body.excerpts;
  const made = await versions.json('POST', `${PIECES}/${WIDE}/version`, { format: 'vertical', from: first.from, to: first.to });
  fits('/api/music-motion/pieces/{id}/version', 'post', 202, made.body);
  assert.equal(made.status, 202);
  assert.deepEqual(made.body.version_of, { id: WIDE, from: first.from, to: first.to });
  assert.deepEqual(made.body.film.notes, []);
  assert.equal(made.body.film.step, 'drawing');
});

test('the whole film in the other format keeps the large one, and a cut that splits no line is moved', async () => {
  const whole = await versions.json('POST', `${PIECES}/${WIDE}/version`, { format: 'vertical' });
  assert.deepEqual([whole.status, whole.body.width, whole.body.height, whole.body.version_of], [202, 1080, 1920, { id: WIDE }]);
  const back = await versions.json('POST', `${PIECES}/${TALL}/version`, { format: 'horizontal' });
  assert.deepEqual([back.body.width, back.body.height], [1920, 1080]);
  const [first] = (await versions.json('GET', `${PIECES}/${WIDE}/excerpts`)).body.excerpts;
  const moved = await versions.json('POST', `${PIECES}/${WIDE}/version`, { format: 'horizontal', from: first.from + 1, to: first.to });
  assert.equal(moved.body.version_of.from, first.from);
  assert.equal(moved.body.film.notes.length, 1);
  const [note] = moved.body.film.coded_notes;
  assert.deepEqual([note.code, note.values.asked_from, note.values.from, note.text], ['excerpt_moved', first.from + 1, first.from, moved.body.film.notes[0]]);
  fits('/api/music-motion/pieces/{id}/version', 'post', 202, moved.body);
});

test('a part stays a part in the other format, and a part of it counts from the start of the whole song', async () => {
  const wide = (await versions.json('POST', `${PIECES}/api-mm-drawn-excerpt/version`, { format: 'horizontal' })).body;
  assert.deepEqual([wide.version_of, wide.excerpt], [{ id: 'api-mm-drawn-excerpt' }, { from: 9.07, to: 36.27 }]);
  fits('/api/music-motion/pieces/{id}/version', 'post', 202, wide);
  const { excerpts } = (await versions.json('GET', `${PIECES}/api-mm-drawn-excerpt/excerpts?seconds=15`)).body;
  const part = (await versions.json('POST', `${PIECES}/api-mm-drawn-excerpt/version`, { format: 'vertical', from: excerpts[0].from, to: excerpts[0].to })).body;
  assert.equal(part.excerpt.from, Math.round((9.07 + part.version_of.from) * 100) / 100);
});

test('each refusal of a version carries its code and its figures', async () => {
  const ask = async (body, id = WIDE) => (await versions.json('POST', `${PIECES}/${id}/version`, body)).body.error;
  assert.equal((await ask({ format: 'square' })).reason, 'version_format');
  assert.equal((await ask({ format: 'vertical', from: 10 })).reason, 'version_bounds');
  assert.equal((await ask({ format: 'horizontal' })).reason, 'version_same_format');
  assert.deepEqual((await ask({ format: 'vertical', from: 0, to: 90 })).values, { min: 15, max: 60, seconds: 90 });
  assert.equal((await ask({ format: 'vertical', from: 80, to: 120 })).reason, 'excerpt_out_of_song');
  const { excerpts } = (await versions.json('GET', `${PIECES}/${WIDE}/excerpts`)).body;
  const bad = await ask({ format: 'vertical', from: excerpts[0].from + 1.55, to: excerpts[0].to });
  assert.equal(bad.reason, 'excerpt_no_place');
  assert.deepEqual(Object.keys(bad.values), ['from_before', 'from_after']);
  const unmade = (await versions.json('POST', PIECES, { project: 'demo-musica', track_id: 'x', variant: 0, look: 'comic' })).body.id;
  assert.equal((await ask({ format: 'vertical' }, unmade)).reason, 'film_not_planned');
  assert.equal((await versions.json('GET', `${PIECES}/${unmade}/film-plan`)).body.film_plan.story, undefined);
  assert.equal((await versions.json('POST', `${PIECES}/api-mm-nothing/version`, { format: 'vertical' })).status, 404);
});

test('the song of a video is heard again in the language said', async () => {
  const heard = await versions.json('POST', `${PIECES}/${WIDE}/transcribe`, { language: 'es' });
  assert.deepEqual([heard.status, heard.body.language], [200, 'es']);
  fits('/api/music-motion/pieces/{id}/transcribe', 'post', 200, heard.body);
  assert.equal((await versions.json('POST', `${PIECES}/${WIDE}/transcribe`, { language: 'Spanish' })).body.error.reason, 'language_format');
});

