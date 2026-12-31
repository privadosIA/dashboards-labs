// The installation of the mock: groups, plan, removal and its refusals.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let m;
before(async () => {
  m = await startMock({ args: ['--speed', '100'] });
});
after(() => m.stop());

const plan = (body) => m.json('POST', '/api/install/uninstall/plan', body);

test('GET /api/install lists programs, models and data', async () => {
  const r = await m.json('GET', '/api/install');
  assert.equal(r.body.installed, true);
  assert.deepEqual(r.body.groups.map((g) => g.id), ['programs', 'models', 'data']);
  assert.equal(r.body.total_bytes, r.body.groups.reduce((n, g) => n + g.size_bytes, 0));
});

test('the plan of keep-programs holds only models and does not stop the server', async () => {
  const r = await plan({ mode: 'keep-programs' });
  assert.equal(r.status, 200);
  assert.ok(r.body.items.every((k) => k.startsWith('model/')));
  assert.equal(r.body.stops_server, false);
  assert.equal(r.body.data_deleted, false);
});

test('with_data outside all is a 400, and all with data needs the word', async () => {
  assert.equal((await plan({ mode: 'keep-programs', with_data: true })).status, 400);
  const p = await plan({ mode: 'all', with_data: true });
  assert.equal(p.body.data_deleted, true);
  const no = await m.json('POST', '/api/install/uninstall', { mode: 'all', with_data: true, plan_id: p.body.plan_id });
  assert.equal(no.status, 400);
  assert.equal(no.body.error.code, 'confirm_required');
  const yes = await m.json('POST', '/api/install/uninstall', { mode: 'all', with_data: true, plan_id: p.body.plan_id, confirm_text: 'borrar mis datos' });
  assert.equal(yes.status, 202);
  assert.equal(yes.body.state, 'scheduled');
});

test('a plan_id that is not the plan answers plan-changed with the new plan', async () => {
  const r = await m.json('POST', '/api/install/uninstall', { mode: 'keep-programs', plan_id: 'old' });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'plan-changed');
  assert.equal(r.body.plan.mode, 'keep-programs');
});

test('models only: 200 done, and the models are gone afterwards', async () => {
  const p = await plan({ mode: 'keep-programs' });
  const r = await m.json('POST', '/api/install/uninstall', { mode: 'keep-programs', plan_id: p.body.plan_id });
  assert.equal(r.status, 200);
  assert.equal(r.body.state, 'done');
  assert.equal(r.body.freed_bytes, p.body.freed_bytes);
  assert.equal((await plan({ mode: 'keep-programs' })).body.error.code, 'nothing-to-remove');
});
