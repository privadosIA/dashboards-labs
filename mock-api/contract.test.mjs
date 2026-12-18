// The sample data of the mock must fit the contract, so a dashboard built against it is not built against a lie.
// Run: npm test (from this folder). Where the contract only says "an object" there is nothing to check; those
// endpoints are listed at the end: describing their fields in openapi.yaml is what would protect them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';
import { closeObjects } from './strict.mjs';
import * as fx from './fixtures.mjs';
import { writeTreatment } from './story.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = closeObjects(yaml.load(readFileSync(process.env.SPEC ?? resolve(here, '../contract/openapi.yaml'), 'utf8')));
// The formats (int64, date-time) say how a generator should type a field; ajv would only warn about them.
const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });

const CASES = {
  '/api/environment': fx.environment(),
  '/api/settings': fx.settings(),
  '/api/music/engines': fx.engines(),
  '/api/routing': fx.routing(),
  '/api/models/availability': fx.availability(),
  '/api/providers': fx.providers(),
  '/api/assets': fx.assets(),
  '/api/assets/catalog': fx.catalog(),
  '/api/storage': fx.storage(['demo']),
  '/api/projects/{id}/storage': fx.projectStorage(),
  '/api/library': fx.library(),
  '/api/stats': fx.stats([]),
  '/api/runs/{id}/resources': fx.runResources(),
  '/api/settings/monitoring': fx.monitoring(),
  '/api/settings/database': fx.database(),
  '/api/generation/options': fx.generationOptions(),
  '/api/projects/{id}/story': (() => {
    const input = { text: 'Luna finds a letter and goes to the pier with Teo.', mode: 'narrative', language: 'es' };
    return { input, treatment: writeTreatment(input, input.text), next: 'approve-treatment' };
  })(),
};

const deref = (s) => {
  for (let i = 0; s?.$ref && i < 20; i++) s = s.$ref.replace('#/', '').split('/').reduce((o, k) => o?.[k], spec);
  return s;
};
const describesFields = (schema, depth = 0) => {
  const s = deref(schema);
  if (!s || depth > 6) return false;
  if (s.properties && Object.keys(s.properties).length) return true;
  if (s.items) return describesFields(s.items, depth + 1);
  return !!(s.allOf || s.oneOf || s.anyOf);
};

const loose = [];
for (const [path, data] of Object.entries(CASES)) {
  test(`the sample answer of GET ${path} fits the contract`, () => {
    const res = deref(spec.paths[path]?.get?.responses?.['200']);
    const schema = res?.content?.['application/json']?.schema;
    assert.ok(schema, `GET ${path} has no JSON 200 response in the contract`);
    if (!describesFields(schema)) loose.push(path);
    const validate = ajv.compile({ ...schema, components: spec.components });
    assert.ok(validate(data), `${path}: ${ajv.errorsText(validate.errors)}`);
  });
}
test('every story answer of the mock fits StoryView: no story, writing, written, approved and a fallback', () => {
  const validate = ajv.compile({ $ref: '#/components/schemas/StoryView', components: spec.components });
  const input = { text: 'Luna finds a letter.', mode: 'timed', seconds: 60, language: 'en' };
  const written = writeTreatment(input, input.text);
  const answers = [
    { next: 'story' },
    { next: 'story', working: { task: 'treatment', done: 0, of: 0, seconds: 0.5 } },
    { input, treatment: written, next: 'approve-treatment' },
    { input, treatment: { ...written, approved: true }, next: 'beats' },
    { input, treatment: writeTreatment(input, `${input.text} [fallback]`), next: 'approve-treatment' },
  ];
  for (const a of answers) assert.ok(validate(a), `${JSON.stringify(a).slice(0, 60)}: ${ajv.errorsText(validate.errors)}`);
  assert.ok(!validate({ next: 'something-else' }), 'next is one of the ten steps');
});

test('the plan, the shots and the faults the mock answers fit StoryView: written, edited with faults, approved, and a fallback', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const validate = ajv.compile({ $ref: '#/components/schemas/StoryView', components: spec.components });
    const fits = (res, what) => {
      assert.equal(res.status, 200, what);
      assert.ok(validate(res.body), `${what}: ${ajv.errorsText(validate.errors)}`);
      return res.body;
    };
    for (const [id, text] of [['plan-ok', 'Luna (female) finds a letter and goes to the pier with Teo.'], ['plan-plain', 'Luna and Teo. [fallback]']]) {
      assert.equal((await mock.json('POST', '/api/projects', { id })).status, 201);
      const given = fits(await mock.json('POST', `/api/projects/${id}/story`, { text, mode: 'timed', seconds: 60, language: 'en' }), 'story');
      fits(await mock.json('PUT', `/api/projects/${id}/story/treatment`, { ...given.treatment, approved: true }), 'approved treatment');
      const written = fits(await mock.json('POST', `/api/projects/${id}/story/beats`, {}), 'beats written');
      assert.ok(written.plan && written.shots.length > 0);
      const wrong = written.plan.beats.map((b, i) => (i === 0 ? { ...b, who: [] } : b));
      const faulty = fits(await mock.json('PUT', `/api/projects/${id}/story/beats`, { beats: wrong, approved: false }), 'beats with faults');
      assert.ok(id === 'plan-plain' || faulty.faults.length > 0);
      fits(await mock.json('PUT', `/api/projects/${id}/story/beats`, { beats: written.plan.beats, approved: true }), 'beats approved');
    }
  } finally {
    await mock.stop();
  }
});

test('the answers of the cast and of the costumes fit StoryView: a picture drawn, the costumes made with a warning, an own picture and the approval', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const validate = ajv.compile({ $ref: '#/components/schemas/StoryView', components: spec.components });
    const fits = (res, what) => {
      assert.equal(res.status, 200, `${what}: ${JSON.stringify(res.body)}`);
      assert.ok(validate(res.body), `${what}: ${ajv.errorsText(validate.errors)}`);
      return res.body;
    };
    const id = 'cast-contract';
    assert.equal((await mock.json('POST', '/api/projects', { id })).status, 201);
    const given = fits(await mock.json('POST', `/api/projects/${id}/story`, { text: 'Luna (female) finds a letter and goes to the pier with Teo.', mode: 'narrative', language: 'en' }), 'story');
    const costume = { member: 'Luna', place: given.treatment.sets[1], look: 'a red coat' };
    fits(await mock.json('PUT', `/api/projects/${id}/story/treatment`, { ...given.treatment, costumes: [costume], approved: true }), 'approved treatment');
    const beats = fits(await mock.json('POST', `/api/projects/${id}/story/beats`, {}), 'beats');
    fits(await mock.json('PUT', `/api/projects/${id}/story/beats`, { beats: beats.plan.beats, approved: true }), 'beats approved');
    const skipped = fits(await mock.json('POST', `/api/projects/${id}/story/costumes`), 'costumes skipped');
    assert.ok(skipped.warnings.length > 0);
    fits(await mock.json('POST', `/api/projects/${id}/story/cast/Luna/reference`, { prompt: 'in a coat', seed: 3 }), 'a picture drawn');
    const made = fits(await mock.json('POST', `/api/projects/${id}/story/costumes`), 'costumes made');
    assert.ok(made.treatment.costumes[0].reference);
    const own = await fetch(`${mock.base}/api/projects/${id}/story/cast/Teo/reference`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: Buffer.from([137, 80, 78, 71]) });
    fits({ status: own.status, body: await own.json() }, 'an own picture');
    const approvedCast = fits(await mock.json('POST', `/api/projects/${id}/story/cast/approve`), 'cast approved');
    assert.equal(approvedCast.treatment.cast_approved, true);
    assert.equal(approvedCast.next, 'voices');
  } finally {
    await mock.stop();
  }
});

test.after(() => {
  if (loose.length) console.log(`\nThe contract does not describe the fields of: ${loose.join(', ')}`);
});

test('the listings of a project with a story fit the contract: kind story in the projects and in the storage, and the answer to ?kind=', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const schemaOf = (path) => ({ ...spec.paths[path].get.responses['200'].content['application/json'].schema, components: spec.components });
    assert.equal((await mock.json('POST', '/api/projects', { id: 'kind-row' })).status, 201);
    assert.equal((await mock.json('POST', '/api/projects/kind-row/story', { text: 'Luna and Teo walk to the pier.', mode: 'narrative', language: 'en' })).status, 200);
    for (const path of ['/api/projects', '/api/projects?kind=story', '/api/storage']) {
      const res = await mock.json('GET', path);
      assert.equal(res.status, 200, path);
      const validate = ajv.compile(schemaOf(path.split('?')[0]));
      assert.ok(validate(res.body), `${path}: ${ajv.errorsText(validate.errors)}`);
    }
    const story = (await mock.json('GET', '/api/projects?kind=story')).body;
    assert.deepEqual(story.map((p) => p.id), ['kind-row']);
    assert.equal(story[0].kind, 'story');
  } finally {
    await mock.stop();
  }
});

test('the answers of the import plan fit the contract: the file with its notes and alternatives, find, the plan with `use`, and the settings with import_search', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const compile = (path, method, status = '200') => {
      const schema = deref(spec.paths[path][method].responses[status]).content['application/json'].schema;
      return ajv.compile({ ...schema, components: spec.components });
    };
    const fits = (validate, body, what) => assert.ok(validate(body), `${what}: ${ajv.errorsText(validate.errors)}`);
    const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('VERITMO-MOCK:named')]);
    const file = await fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: PNG }).then((r) => r.json());
    fits(compile('/api/import/file', 'post'), file, 'POST /api/import/file');
    const found = await mock.json('POST', '/api/import/find', { install_id: file.install_id });
    fits(compile('/api/import/find', 'post'), found.body, 'POST /api/import/find');
    const used = await mock.json('POST', '/api/import/plan', { install_id: file.install_id, use: { 'ltx-2.3-22b-distilled-fp8.safetensors': 'ltx-2.3-q4' } });
    fits(compile('/api/import/plan', 'post'), used.body, 'POST /api/import/plan with use');
    fits(compile('/api/settings', 'get'), (await mock.json('GET', '/api/settings')).body, 'GET /api/settings');
  } finally {
    await mock.stop();
  }
});

test('the voices and the prompts the mock answers fit StoryVoicesView and StoryView: missing and installable, given, chosen, written, saved and rewritten', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  const none = await startMock({ args: ['--speed', '100'], env: { MOCK_VOICES: 'none' } });
  try {
    const voicesFit = ajv.compile({ $ref: '#/components/schemas/StoryVoicesView', components: spec.components });
    const storyFit = ajv.compile({ $ref: '#/components/schemas/StoryView', components: spec.components });
    const fits = (validate) => (res, what) => {
      assert.equal(res.status, 200, `${what}: ${JSON.stringify(res.body)}`);
      assert.ok(validate(res.body), `${what}: ${ajv.errorsText(validate.errors)}`);
      return res.body;
    };
    const voices = fits(voicesFit);
    const story = fits(storyFit);
    const atVoices = async (m, id) => {
      assert.equal((await m.json('POST', '/api/projects', { id })).status, 201);
      const given = story(await m.json('POST', `/api/projects/${id}/story`, { text: 'Luna (female) finds a letter and goes to the pier with Teo.', mode: 'narrative', language: 'es' }), 'story');
      const costume = { member: 'Luna', place: given.treatment.sets[1], look: 'a red coat' };
      story(await m.json('PUT', `/api/projects/${id}/story/treatment`, { ...given.treatment, costumes: [costume], approved: true }), 'treatment');
      const beats = story(await m.json('POST', `/api/projects/${id}/story/beats`, {}), 'beats');
      story(await m.json('PUT', `/api/projects/${id}/story/beats`, { beats: beats.plan.beats, approved: true }), 'beats approved');
      for (const name of ['Luna', 'Teo']) story(await m.json('POST', `/api/projects/${id}/story/cast/${name}/reference`, {}), `picture of ${name}`);
      story(await m.json('POST', `/api/projects/${id}/story/costumes`), 'costumes');
      story(await m.json('POST', `/api/projects/${id}/story/cast/approve`), 'cast approved');
    };
    await atVoices(none, 'vc-none');
    const missing = voices(await none.json('POST', '/api/projects/vc-none/story/voices'), 'no voice installed');
    assert.ok(missing.missing.length > 0 && missing.install.length > 0);
    await atVoices(mock, 'vc');
    voices(await mock.json('GET', '/api/projects/vc/story/voices'), 'voices read');
    voices(await mock.json('POST', '/api/projects/vc/story/voices'), 'voices given');
    voices(await mock.json('PUT', '/api/projects/vc/story/voices', { voices: { Luna: { voice: 'voices/es_ES-sharvard-medium.onnx', speaker: 1 }, Teo: { voice: 'voices/es_MX-ald-medium.onnx' } } }), 'voices chosen');
    const written = story(await mock.json('POST', '/api/projects/vc/story/prompts', { provider: 'ollama' }), 'prompts written');
    assert.equal(written.next, 'project');
    story(await mock.json('PUT', '/api/projects/vc/story/prompts/b01', { camera: 'handheld' }), 'a shot saved');
    story(await mock.json('POST', '/api/projects/vc/story/prompts/b01/rewrite', { instruction: 'closer' }), 'a shot rewritten');
  } finally {
    await mock.stop();
    await none.stop();
  }
});

test('the library of reference voices, the voice service and the cloned voices of a story fit the contract', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const compile = (name) => ajv.compile({ $ref: `#/components/schemas/${name}`, components: spec.components });
    const library = compile('ChatboxLibrary');
    const voice = compile('ChatboxVoice');
    const voicesView = compile('StoryVoicesView');
    const fits = (validate, res, what, status = 200) => {
      assert.equal(res.status, status, `${what}: ${JSON.stringify(res.body)}`);
      assert.ok(validate(res.body), `${what}: ${ajv.errorsText(validate.errors)}`);
    };
    fits(library, await mock.json('GET', '/api/voices/chatbox'), 'empty library');
    assert.equal((await mock.json('POST', '/api/music/engines/chatbox/start')).status, 202);
    const form = new FormData();
    for (const [k, v] of Object.entries({ name: 'Marta', language: 'es', engine: 'qwen3', transcript: 'Hola.', consent: 'true' })) form.set(k, v);
    form.set('clip', new Blob([Buffer.concat([Buffer.from('RIFF....LEN=10'), Buffer.alloc(2048)])]), 'm.wav');
    const created = await fetch(`${mock.base}/api/voices/chatbox/marta`, { method: 'PUT', body: form });
    const body = await created.json();
    assert.equal(created.status, 201);
    assert.ok(voice(body), ajv.errorsText(voice.errors));
    fits(library, await mock.json('GET', '/api/voices/chatbox'), 'library with a voice');
    assert.equal((await mock.json('POST', '/api/projects', { id: 'cb' })).status, 201);
    const g = await mock.json('POST', '/api/projects/cb/story', { text: 'Luna (female) goes to the pier with Teo.', mode: 'narrative', language: 'es' });
    await mock.json('PUT', '/api/projects/cb/story/treatment', { ...g.body.treatment, approved: true });
    const b = await mock.json('POST', '/api/projects/cb/story/beats', {});
    await mock.json('PUT', '/api/projects/cb/story/beats', { beats: b.body.plan.beats, approved: true });
    fits(voicesView, await mock.json('GET', '/api/projects/cb/story/voices'), 'voices view with cloned voices');
    const chosen = await mock.json('PUT', '/api/projects/cb/story/voices', { voices: { Luna: { voice: 'chatbox:marta@qwen3' } } });
    fits(voicesView, chosen, 'a cloned voice chosen');
    const engines = (await mock.json('GET', '/api/music/engines')).body;
    assert.ok(engines.engines.chatbox);
  } finally {
    await mock.stop();
  }
});

test('a project made from a song fits ProjectSummary, with its kind and the song, in the projects and the storage', async () => {
  const mock = await startMock({ args: ['--speed', '100'] });
  try {
    const validate = ajv.compile({ $ref: '#/components/schemas/ProjectSummary', components: spec.components });
    assert.equal((await mock.json('POST', '/api/projects/demo-musica/songs/track-1/0/chop', {})).status, 200);
    assert.equal((await mock.json('POST', '/api/projects/demo-musica/songs/track-1/0/chop/project', { yaml: 'project: x\n', id: 'clip-kind' })).status, 201);
    const row = (await mock.json('GET', '/api/projects')).body.find((p) => p.id === 'clip-kind');
    assert.equal(row.kind, 'videoclip');
    assert.ok(validate(row), ajv.errorsText(validate.errors));
    assert.equal((await mock.json('GET', '/api/storage')).body.projects.find((p) => p.id === 'clip-kind').kind, 'videoclip');
  } finally {
    await mock.stop();
  }
});
