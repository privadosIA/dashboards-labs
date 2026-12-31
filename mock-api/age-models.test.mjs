// The age models of the mock: the list as the contract describes it, the test as a job, and the choice with its checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { startMock } from './testkit.mjs';

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

test('lists the vision models with the one the project verified, the choice and no test yet', async () => {
  const m = await startMock();
  try {
    const { status, body } = await m.json('GET', '/api/assist/age-models');
    assert.equal(status, 200);
    assert.equal(body.chosen, null);
    assert.equal(body.verification, null);
    assert.equal(typeof body.verify_calls, 'number');
    const gemma = body.models.find((x) => x.model === 'gemma4:26b');
    assert.deepEqual([gemma.verified_by, gemma.installed, gemma.fits, gemma.local, gemma.chosen], ['project', true, true, true, false]);
    assert.equal(body.models.find((x) => x.model === 'qwen3-vl:8b').verified_by, undefined);
    assert.equal(body.models.find((x) => x.model === 'llava:34b').fits, false);
    assert.equal((await m.json('GET', '/api/settings')).body.age_check_model, null);
  } finally {
    m.stop();
  }
});

test('a verified model is chosen and an automatic choice goes back; one that did not pass is a 422', async () => {
  const m = await startMock();
  try {
    assert.equal((await m.json('PUT', '/api/settings', { age_check_model: { provider: 'ollama', model: 'qwen3-vl:8b' } })).status, 422);
    const put = await m.json('PUT', '/api/settings', { age_check_model: { provider: 'ollama', model: 'gemma4:26b' } });
    assert.equal(put.status, 200);
    assert.deepEqual(put.body.age_check_model, { provider: 'ollama', model: 'gemma4:26b' });
    const list = (await m.json('GET', '/api/assist/age-models')).body;
    assert.deepEqual(list.chosen, { provider: 'ollama', model: 'gemma4:26b' });
    assert.equal(list.models.filter((x) => x.chosen).length, 1);
    assert.equal((await m.json('PUT', '/api/settings', { age_check_model: { model: '' } })).body.age_check_model, null);
  } finally {
    m.stop();
  }
});

test('the test is a job with progress: a model that passes can then be chosen, one that does not is forgotten, and two at once are a 409', async () => {
  const m = await startMock({ env: { MOCK_AGE_TEST_MS: '300' } });
  try {
    const started = await m.json('POST', '/api/assist/age-models/verify', { provider: 'ollama', model: 'qwen3-vl:8b' });
    assert.equal(started.status, 202);
    assert.equal(started.body.state, 'running');
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'ollama', model: 'llava:7b' })).status, 409);
    await wait(450);
    const done = (await m.json('GET', '/api/assist/age-models')).body;
    assert.equal(done.verification.state, 'done');
    assert.equal(done.verification.done, done.verification.total);
    assert.equal(done.verification.result.passed, true);
    assert.equal(done.models.find((x) => x.model === 'qwen3-vl:8b').verified_by, 'here');
    assert.equal((await m.json('PUT', '/api/settings', { age_check_model: { provider: 'ollama', model: 'qwen3-vl:8b' } })).status, 200);

    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'ollama', model: 'llava:7b' })).status, 202);
    await wait(450);
    const failed = (await m.json('GET', '/api/assist/age-models')).body;
    assert.equal(failed.verification.result.passed, false);
    assert.ok(failed.verification.result.groups.some((g) => g.group === 'teen' && g.right < g.of));
    assert.equal(failed.models.find((x) => x.model === 'llava:7b').verified_by, undefined);
  } finally {
    m.stop();
  }
});

test('the checks of the test: a model is needed, a provider that does not exist and a model that is not listed are a 400', async () => {
  const m = await startMock();
  try {
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', {})).status, 400);
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'nobody', model: 'x' })).status, 400);
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'ollama', model: 'no-such' })).status, 400);
  } finally {
    m.stop();
  }
});

test('a model of a provider on another computer is chosen only after the provider was acknowledged', async () => {
  const m = await startMock({ env: { MOCK_AGE_TEST_MS: '100' } });
  try {
    assert.equal((await m.json('POST', '/api/providers', { name: 'Cloud', type: 'openai', base_url: 'https://api.example.com/v1', vision_model: 'vision-1', key: 'k' })).status, 201);
    const listed = (await m.json('GET', '/api/assist/age-models')).body.models.find((x) => x.provider === 'cloud');
    assert.deepEqual([listed.model, listed.local, listed.provider_name], ['vision-1', false, 'Cloud']);
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'cloud', model: 'vision-1' })).status, 202);
    await wait(250);
    const refused = await m.json('PUT', '/api/settings', { age_check_model: { provider: 'cloud', model: 'vision-1' } });
    assert.equal(refused.status, 400);
    assert.equal(refused.body.error.code, 'consent_required');
    assert.equal((await m.json('POST', '/api/providers/cloud/acknowledge')).status, 200);
    assert.equal((await m.json('PUT', '/api/settings', { age_check_model: { provider: 'cloud', model: 'vision-1' } })).status, 200);
  } finally {
    m.stop();
  }
});

test('a model with its judgement removed is listed as never eligible with why, and it cannot be tested or chosen', async () => {
  const m = await startMock();
  try {
    const listed = (await m.json('GET', '/api/assist/age-models')).body.models;
    const barred = listed.find((x) => x.model === 'qwen3-vl-abliterated:8b');
    assert.equal(barred.eligible, false);
    assert.ok(barred.ineligible_reason.es && barred.ineligible_reason.en);
    assert.equal(listed.find((x) => x.model === 'gemma4:26b').eligible, true);
    assert.equal((await m.json('POST', '/api/assist/age-models/verify', { provider: 'ollama', model: barred.model })).status, 400);
    assert.equal((await m.json('PUT', '/api/settings', { age_check_model: { provider: 'ollama', model: barred.model } })).status, 400);
  } finally {
    m.stop();
  }
});
