// What the language models cost: the report with its filters and groups, the unpriced model, a price changing the answer, the refusals, forgetting, the CSV and the two other states.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
before(async () => {
  mock = await startMock();
});
after(() => mock.stop());

const usage = (query = '') => mock.json('GET', `/api/usage${query ? `?${query}` : ''}`);
const day = (ago) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);

test('the report adds up every call and carries what the dashboard needs', async () => {
  const { status, body } = await usage();
  assert.equal(status, 200);
  assert.ok(body.totals.calls > 20);
  assert.equal(body.totals.local_calls + body.totals.remote_calls, body.totals.calls);
  assert.equal(body.all_local, false);
  assert.equal(body.prices_as_of, '2026-12-01');
  assert.deepEqual(body.groups, []);
  assert.ok(body.totals.errors > 0 && body.totals.estimated_calls > 0);
});

test('a remote model with no price has no cost and is listed, a local one costs 0', async () => {
  const { body } = await usage('group=model');
  const by = Object.fromEntries(body.groups.map((g) => [g.key, g]));
  assert.equal(by['some-new-model'].cost_usd, null);
  assert.equal(by['gemma4:26b'].cost_usd, 0);
  assert.ok(by['gpt-4.1'].cost_usd > 0);
  assert.deepEqual(body.without_price.map((w) => [w.model, w.provider_id]), [['some-new-model', 'openai']]);
  assert.ok(body.totals.cost_usd > 0, 'the total adds up what has a cost');
});

test('the filters narrow the report and the groups come ordered', async () => {
  const remote = (await usage('group=model&remote=true')).body;
  assert.ok(remote.groups.every((g) => g.key !== 'gemma4:26b'));
  assert.ok(remote.groups.every((g, i, a) => i === 0 || a[i - 1].calls >= g.calls));
  assert.equal(remote.totals.local_calls, 0);
  const local = (await usage('remote=false')).body;
  assert.equal(local.all_local, true);
  const week = (await usage(`from=${day(6)}&to=${day(0)}&group=day`)).body;
  assert.ok(week.groups.length <= 7 && week.groups.every((g) => g.key >= day(6) && g.key <= day(0)));
  assert.deepEqual(week.groups.map((g) => g.key), [...week.groups.map((g) => g.key)].sort());
  const project = (await usage('project=demo-video&group=task')).body;
  assert.ok(project.totals.calls > 0 && project.totals.calls < (await usage()).body.totals.calls);
  const provider = (await usage('group=provider')).body.groups.find((g) => g.key === 'openai');
  assert.equal(provider.label, 'OpenAI');
});

test('what the compression shrank comes with its engines and results, and the address of its statistics', async () => {
  const { compression } = (await usage()).body;
  assert.ok(compression.count > 0 && compression.tokens_saved > 0);
  assert.ok(compression.saved_pct > 0 && compression.saved_pct < 100);
  assert.deepEqual(compression.by_engine.map((e) => e.key).sort(), ['extractive', 'learned']);
  assert.deepEqual(compression.by_result.map((r) => r.key), ['shrunk', 'not_shrunk', 'down', 'refused', 'too_large']);
  assert.match(compression.service_stats, /^http/);
  assert.equal(typeof compression.saved_usd, 'number');
});

test('what the server refuses: a bad day, a bad group, a bad task, a bad remote', async () => {
  for (const q of ['from=yesterday', 'to=2026-13', 'group=week', 'task=chat', 'remote=maybe']) assert.equal((await usage(q)).status, 400, q);
  assert.equal((await mock.json('DELETE', '/api/usage')).status, 400);
  assert.equal((await mock.json('DELETE', '/api/usage?before=soon')).status, 400);
});

test('a price set for the unpriced model prices its calls on the next report and takes the model out of the list', async () => {
  const before = (await usage()).body;
  assert.equal(before.without_price.length, 1);
  const put = await mock.json('PUT', '/api/usage/prices', { prices: [{ provider: 'openai', model: 'some-new-model', input: 1, output: 2 }] });
  assert.equal(put.status, 200);
  assert.deepEqual(put.body.overrides.map((p) => p.model), ['some-new-model']);
  assert.ok(put.body.effective.some((p) => p.model === 'some-new-model' && p.custom === true));
  assert.ok(put.body.effective.some((p) => p.model === 'gpt-4.1'), 'the shipped ones stay in use');
  const after = (await usage('group=model')).body;
  assert.deepEqual(after.without_price, []);
  assert.ok(after.groups.find((g) => g.key === 'some-new-model').cost_usd > 0);
  assert.ok(after.totals.cost_usd > before.totals.cost_usd);
});

test('a price below 0, not a number or twice is refused', async () => {
  const bad = (p) => mock.json('PUT', '/api/usage/prices', { prices: p });
  assert.equal((await bad([{ model: 'm', input: -1, output: 1 }])).status, 400);
  assert.equal((await bad([{ model: 'm', input: 1 }])).status, 400);
  assert.equal((await bad([{ model: 'm', input: '1', output: 1 }])).status, 400);
  assert.equal((await bad([{ model: '', input: 1, output: 1 }])).status, 400);
  assert.equal((await bad([{ model: 'm', input: 1, output: 1 }, { model: 'm', input: 2, output: 2 }])).status, 400);
  assert.equal((await mock.json('PUT', '/api/usage/prices', {})).status, 400);
});

test('recalculating changes the calls whose cost came from the table or was missing, never the one the provider reported', async () => {
  const csv = async () => (await (await mock.get('/api/usage/export.csv')).text()).trim().split('\n');
  const before = await csv();
  assert.ok(before.some((l) => l.includes(',provider,')), 'one call carries the cost its provider reported');
  assert.ok((await mock.json('PUT', '/api/usage/prices', { prices: [{ provider: 'openai', model: 'gpt-4.1', input: 4, output: 16 }] })).status === 200);
  const first = await mock.json('POST', '/api/usage/recalculate');
  assert.equal(first.status, 200);
  assert.ok(first.body.recalculated > 0);
  assert.equal((await mock.json('POST', '/api/usage/recalculate')).body.recalculated, 0, 'nothing is left to change');
  assert.ok((await csv()).some((l) => l.includes(',0.0421,provider,')));
  assert.equal((await mock.json('PUT', '/api/usage/prices', { prices: [] })).body.overrides.length, 0);
});

test('the CSV has one row per call with the columns of the contract and the same filters', async () => {
  const res = await mock.get('/api/usage/export.csv?remote=true&task=assistant');
  assert.equal(res.headers.get('content-type'), 'text/csv');
  const lines = (await res.text()).trim().split('\n');
  assert.equal(lines[0], 'time,task,provider,provider_name,remote,model,tokens_in,tokens_cached,tokens_out,estimated,duration_ms,result,cost_usd,cost_source,project,job,device,calls');
  const rows = lines.slice(1).map((l) => l.split(','));
  assert.equal(rows.length, (await usage('remote=true&task=assistant')).body.totals.calls);
  assert.ok(rows.every((r) => r[1] === 'assistant' && r[4] === 'true'));
  assert.equal((await mock.get('/api/usage/export.csv?remote=maybe')).status, 400);
});

test('forgetting the calls before a day deletes them and says how many, with the day itself kept', async () => {
  const total = (await usage()).body.totals.calls;
  const cut = day(7);
  const old = (await usage(`to=${day(8)}`)).body.totals.calls;
  assert.ok(old > 0 && old < total);
  const res = await mock.json('DELETE', `/api/usage?before=${cut}`);
  assert.deepEqual(res.body, { deleted: old });
  const left = (await usage('group=day')).body;
  assert.equal(left.totals.calls, total - old);
  assert.ok(left.groups.every((g) => g.key >= cut));
  assert.equal((await mock.json('DELETE', `/api/usage?before=${cut}`)).body.deleted, 0);
});

test('MOCK_USAGE=local keeps only this machine\'s calls and MOCK_USAGE=none keeps none', async () => {
  const local = await startMock({ env: { MOCK_USAGE: 'local' } });
  try {
    const { body } = await local.json('GET', '/api/usage?group=provider');
    assert.equal(body.all_local, true);
    assert.deepEqual(body.groups.map((g) => g.key), ['ollama']);
    assert.equal(body.totals.cost_usd, 0);
    assert.equal(body.compression.count, 0);
    assert.deepEqual(body.without_price, []);
  } finally {
    local.stop();
  }
  const none = await startMock({ env: { MOCK_USAGE: 'none' } });
  try {
    const { body } = await none.json('GET', '/api/usage');
    assert.equal(body.totals.calls, 0);
    assert.equal(body.totals.cost_usd, null);
    assert.equal(body.all_local, true);
  } finally {
    none.stop();
  }
});
