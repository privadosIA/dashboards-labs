// The engines, the download of their weights and the generations of 3D models, as the mock simulates them, checked against the contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';
import { closeObjects } from './strict.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = closeObjects(yaml.load(readFileSync(process.env.SPEC ?? resolve(here, '../contract/openapi.yaml'), 'utf8')));
const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });
const deref = (s) => {
  for (let i = 0; s?.$ref && i < 20; i++) s = s.$ref.replace('#/', '').split('/').reduce((o, k) => o?.[k], spec);
  return s;
};
const fits = (path, method, status, body) => {
  const schema = deref(spec.paths[path][method].responses[String(status)])?.content?.['application/json']?.schema;
  assert.ok(schema, `${method} ${path} has no JSON ${status} response in the contract`);
  const validate = ajv.compile({ ...schema, components: spec.components });
  assert.ok(validate(body), `${method.toUpperCase()} ${path} ${status}: ${ajv.errorsText(validate.errors, { dataVar: '' })}`);
};
const fast = { MOCK_MODELS_MS: '150', MOCK_MODEL3D_START_MS: '150', MOCK_MODEL3D_PICTURE_MS: '150', MOCK_MODEL3D_MODEL_MS: '150' };
const E = '/api/models3d/engines';

test('the engines say what each lacks: triposr has the container stopped and sf3d no key', async () => {
  const mock = await startMock({ env: fast });
  try {
    const { status, body } = await mock.json('GET', E);
    assert.equal(status, 200);
    fits(E, 'get', 200, body);
    assert.equal(body.engines.triposr.available, false);
    assert.equal(body.engines.triposr.reason, 'not_running');
    assert.equal(body.engines.sf3d.reason, 'key_missing');
  } finally {
    await mock.stop();
  }
});

const S = '/api/settings';

test('the engines say what each backend has: both run as a .NET service or in the container, and the backend is one setting for both', async () => {
  const mock = await startMock({ env: { ...fast, MOCK_MODEL3D: 'noservice' } });
  try {
    const { body } = await mock.json('GET', E);
    fits(E, 'get', 200, body);
    assert.deepEqual(Object.keys(body.engines.triposr.backends), ['dotnet', 'docker']);
    assert.deepEqual(Object.keys(body.engines.sf3d.backends), ['dotnet', 'docker']);
    assert.equal((await mock.json('GET', S)).body.model3d.backend, 'dotnet');
    assert.deepEqual(body.engines.triposr.backends.dotnet, { available: false, missing: ['service', 'weights'], reason: 'no_service', detail: body.engines.triposr.backends.dotnet.detail, need_bytes: 2_200_000_000 });
    assert.equal(body.engines.triposr.backends.docker.available, false);
    assert.deepEqual(body.engines.triposr.backends.docker.missing, ['weights']);
    assert.equal(body.engines.triposr.reason, 'no_service', 'the engine is judged by the backend in use');
  } finally {
    await mock.stop();
  }
});

test('the backend is a setting: the default is the .NET service, docker is saved with its source, an empty value goes back, and the engine is judged by the one in use', async () => {
  const mock = await startMock({ env: { ...fast, MOCK_MODEL3D: 'noservice' } });
  try {
    const first = await mock.json('GET', S);
    assert.deepEqual(first.body.model3d, { backend: 'dotnet', backend_source: 'default' });
    fits(S, 'get', 200, first.body);
    const saved = await mock.json('PUT', S, { model3d_backend: 'docker' });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.model3d, { backend: 'docker', backend_source: 'setting' });
    // with the container the service is not what is missing: only the weights are
    assert.equal((await mock.json('GET', E)).body.engines.triposr.reason, 'no_weights');
    const back = await mock.json('PUT', S, { model3d_backend: '' });
    assert.deepEqual(back.body.model3d, { backend: 'dotnet', backend_source: 'default' });
    assert.equal((await mock.json('GET', E)).body.engines.triposr.reason, 'no_service');
    assert.equal((await mock.json('PUT', S, { model3d_backend: 'nope' })).status, 422);
  } finally {
    await mock.stop();
  }
});

test('changing the backend stops what ran on the old one', async () => {
  const mock = await startMock({ env: { ...fast, MOCK_MODEL3D: 'running' } });
  try {
    assert.equal((await mock.json('GET', E)).body.engines.triposr.available, true);
    assert.equal((await mock.json('PUT', S, { model3d_backend: 'docker' })).status, 200);
    const after = (await mock.json('GET', E)).body.engines.triposr;
    assert.equal(after.container.state, 'stopped');
    assert.equal(after.reason, 'not_running');
  } finally {
    await mock.stop();
  }
});
