import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';

import { transcription } from './transcribe.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = yaml.load(readFileSync(resolve(here, '../contract/openapi.yaml'), 'utf8'));
const schema = spec.paths['/api/projects/{id}/transcribe'].post.responses['200'].content['application/json'].schema;
const check = new Ajv({ strict: false, allErrors: true, validateFormats: false }).compile({ ...schema, additionalProperties: false });
const ask = (source, language) => {
  const [status, body] = transcription(source, language);
  assert.equal(status, 200);
  assert.ok(check(body), JSON.stringify(check.errors));
  return body;
};

test('a clear source: detected, 0.999 and no candidates', () => {
  const body = ask('voz.mp3');
  assert.equal(body.language, 'es');
  assert.equal(body.language_detected, true);
  assert.equal(body.language_confidence, 0.999);
  assert.equal(body.language_candidates, undefined);
});

test('an unsure source is under 0.6', () => {
  const body = ask('unsure-intro.mp3');
  assert.ok(body.language_confidence < 0.6);
  assert.equal(body.language_candidates, undefined);
});

test('a mixed source has two candidates, the most likely first, adding to 1', () => {
  const body = ask('mixed.mp3');
  assert.equal(body.language_candidates.length, 2);
  assert.ok(body.language_candidates[0].share > body.language_candidates[1].share);
  assert.equal(body.language_candidates[0].language, body.language);
  assert.ok(Math.abs(body.language_candidates.reduce((n, c) => n + c.share, 0) - 1) < 1e-9);
});

test('with a language sent nothing is detected: no confidence and no candidates, whatever the name', () => {
  for (const name of ['voz.mp3', 'unsure.mp3', 'mixed.mp3']) {
    const body = ask(name, 'fr');
    assert.equal(body.language, 'fr');
    assert.equal(body.language_detected, false);
    assert.equal('language_confidence' in body, false);
    assert.equal('language_candidates' in body, false);
  }
});

test('a missing source or a language that is not an ISO code is 400', () => {
  assert.equal(transcription('', undefined)[0], 400);
  assert.equal(transcription('voz.mp3', 'Spanish')[0], 400);
});

let mock;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'] });
});
after(() => mock.stop());

test('the route answers by the name of the source, and a project that does not exist is 404', async () => {
  const post = (id, body) => mock.json('POST', `/api/projects/${id}/transcribe`, body);
  const clear = await post('demo-musica', { source: 'voz.mp3' });
  assert.equal(clear.status, 200);
  assert.equal(clear.body.language_confidence, 0.999);
  assert.equal((await post('demo-musica', { source: 'mixed.mp3' })).body.language_candidates.length, 2);
  assert.equal((await post('demo-musica', { source: 'mixed.mp3', language: 'es' })).body.language_detected, false);
  assert.equal((await post('nope', { source: 'voz.mp3' })).status, 404);
});

test('MOCK_WHISPER=1 is a machine that can read lyrics, and without it the environment says what is missing', async () => {
  const on = await startMock({ args: ['--speed', '100'], env: { MOCK_WHISPER: '1' } });
  try {
    const env = (await on.json('GET', '/api/environment')).body;
    assert.equal(env.binaries.find((b) => b.name === 'whisper-cli').present, true);
    assert.equal(env.transcription.length, 1);
  } finally {
    await on.stop();
  }
  const off = (await mock.json('GET', '/api/environment')).body;
  assert.equal(off.binaries.find((b) => b.name === 'whisper-cli').present, false);
  assert.deepEqual(off.transcription, []);
});
