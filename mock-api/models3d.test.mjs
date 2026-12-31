// The library of 3D models and the `.glb` models of a project and of a piece, as the mock simulates them, checked against the contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';
import { closeObjects } from './strict.mjs';
import { startMock } from './testkit.mjs';
import { makeGlb, parseGlb } from './models3d.mjs';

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
const fast = { MOCK_MODELS_MS: '200' };
const P = '/api/models3d/packs';

test('the six packs of the list are available at first, with their licence and author', async () => {
  const mock = await startMock({ env: fast });
  try {
    const { status, body } = await mock.json('GET', P);
    assert.equal(status, 200);
    fits(P, 'get', 200, body);
    assert.equal(body.packs.length, 6);
    for (const p of body.packs) assert.deepEqual([p.state, p.licence, p.author, p.source, p.attribution, p.models], ['available', 'CC0', 'Kenney', 'catalog', false, 0]);
  } finally {
    mock.stop();
  }
});

test('a .glb is read for its clips, triangles and pictures, and a file that is not a model is refused', () => {
  assert.deepEqual(parseGlb(makeGlb({ clips: ['idle', 'walk'], triangles: 30, pictures: ['Textures/colormap.png'] })), { ok: true, clips: ['idle', 'walk'], triangles: 30, needs: ['colormap.png'] });
  assert.equal(parseGlb(Buffer.from('not a model at all, really')).ok, false);
  assert.match(parseGlb(makeGlb({ pictures: ['http://x/y.png'] })).message, /scheme/);
  assert.match(parseGlb(makeGlb({ pictures: ['../y.png'] })).message, /\.\./);
});

test('every operation of the library is in the contract and served by the mock', async () => {
  const mock = await startMock({ env: fast });
  try {
    for (const path of Object.keys(spec.paths).filter((p) => p.startsWith('/api/models3d/'))) {
      for (const method of Object.keys(spec.paths[path])) {
        const url = path.replace('{id}', 'kenney-food-kit').replace('{pack}', 'kenney-food-kit').replace('{name}', 'pizza');
        const res = await fetch(mock.base + url, { method: method.toUpperCase() });
        assert.notEqual(res.status, 405, `${method} ${path}`);
        assert.notEqual(res.status, 500, `${method} ${path}`);
      }
    }
  } finally {
    mock.stop();
  }
});
