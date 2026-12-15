// The plan of the cards: `GET /api/projects/{id}/gpu-plan` says what a run would get without starting one, and the run takes `gpu_plan`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let one;
let two;
before(async () => {
  one = await startMock({ args: ['--speed', '100'] });
  two = await startMock({ args: ['--speed', '100'], env: { MOCK_GPUS: '2' } });
});
after(async () => {
  await one.stop();
  await two.stop();
});

test('one card does everything, whatever is asked', async () => {
  const { status, body } = await one.json('GET', '/api/projects/demo/gpu-plan');
  assert.equal(status, 200);
  assert.equal(body.plan.mode, 'single');
  assert.deepEqual(body.plan.cards, ['0']);
  assert.equal(body.cards.length, 1);
});

test('two cards: the faster animates and the other draws, unless the choice says otherwise', async () => {
  const auto = (await two.json('GET', '/api/projects/demo/gpu-plan')).body;
  assert.equal(auto.plan.mode, 'phase');
  assert.deepEqual(auto.plan.animate, ['1']);
  assert.equal(auto.gpu, '1,0');
  const scene = (await two.json('GET', '/api/projects/demo/gpu-plan?gpu_plan=scene')).body;
  assert.equal(scene.plan.mode, 'scene');
  assert.equal(scene.plan.warnings.length, 1);
  const single = (await two.json('GET', '/api/projects/demo/gpu-plan?gpu_plan=single')).body;
  assert.deepEqual(single.plan.cards, ['1']);
});

test('refuses an unknown project and an unknown mode, here and on the run', async () => {
  assert.equal((await two.json('GET', '/api/projects/nothing/gpu-plan')).status, 404);
  assert.equal((await two.json('GET', '/api/projects/demo/gpu-plan?gpu_plan=sideways')).status, 422);
  assert.equal((await two.json('POST', '/api/projects/demo/runs', { gpu_plan: 'sideways' })).status, 422);
});
