// The catalog of animated parts and the models of the assistant, as the screens read them: every answer fits the contract.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';
import { closeObjects } from './strict.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = closeObjects(yaml.load(readFileSync(process.env.SPEC ?? resolve(here, '../contract/openapi.yaml'), 'utf8')));
const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });

let mock;
before(async () => (mock = await startMock({ env: { MOCK_SAMPLE: 'off' } })));
after(() => mock.stop());

test('the catalog fits the contract and has parts of every level and every parameter type', async () => {
  const { status, body } = await mock.json('GET', '/api/music-motion/catalog');
  assert.equal(status, 200);
  const schema = spec.components.schemas.MusicMotionCatalog;
  const validate = ajv.compile({ ...schema, components: spec.components });
  assert.ok(validate(body), ajv.errorsText(validate.errors, { dataVar: '' }));
  for (const level of body.levels) assert.ok(body.parts.some((p) => p.levels.includes(level)), level);
  const types = new Set(body.parts.flatMap((p) => p.params.map((q) => q.type)));
  for (const type of ['string', 'int', 'number', 'bool', 'enum']) assert.ok(types.has(type), type);
  assert.deepEqual(body.parts.filter((p) => !p.over_video && p.source === 'builtin').map((p) => p.name).sort(), ['nebula', 'sunburst']);
  assert.equal(body.font_files.Inter.licence, 'OFL-1.1');
  assert.deepEqual(body.modes, ['dark', 'light']);
  assert.ok(body.features.includes('film-looks') && body.looks.length > 0);
});

test('the installed models of the assistant say which one fits the memory rule', async () => {
  const { body } = await mock.json('GET', '/api/assist/models');
  assert.ok(body.models.some((m) => m.name === body.default && m.fits));
  assert.ok(body.models.some((m) => !m.fits));
});

test('a piece made in no look is not listed by a mock that has none', async () => {
  const { status, body } = await mock.json('GET', '/api/music-motion/pieces?limit=10');
  assert.equal(status, 200);
  assert.deepEqual(body, []);
});
