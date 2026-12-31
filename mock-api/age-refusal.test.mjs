// The refusal by age of the mock (`MOCK_AGE`): a run of a project with a picture and a 3D model made from one end failed with the code and the file, describing
// is refused, and without the variable nothing changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

async function withMock(env, run) {
  const mock = await startMock({ env, args: ['--speed', '100'] });
  try {
    await run(mock);
  } finally {
    mock.stop();
  }
}

const png = () => new Blob([new Uint8Array([1, 2, 3, 4])]);

const settled = async (mock, path, pick) => {
  for (let i = 0; i < 200; i++) {
    const job = pick((await mock.json('GET', path)).body);
    if (!['queued', 'running'].includes(job.state)) return job;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  throw new Error('it did not end');
};

test('with no model that checks the age, the codes say that', async () => {
  await withMock({ MOCK_AGE: 'model' }, async (mock) => {
    const described = await mock.json('POST', '/api/describe', { project: 'demo', source: 'ana.png' });
    assert.equal(described.status, 503);
    assert.equal(described.body.error.code, 'age_model_unavailable');
  });
});

test('a run of a project with a picture ends refused, and says it in its event', async () => {
  await withMock({ MOCK_AGE: 'unconfirmed' }, async (mock) => {
    const { body: projects } = await mock.json('GET', '/api/projects');
    const project = projects[0].id;
    const put = await fetch(`${mock.base}/api/projects/${project}/sources/ana.png`, { method: 'PUT', body: png() });
    assert.ok(put.status < 300);
    const launched = await mock.json('POST', `/api/projects/${project}/runs`, {});
    assert.equal(launched.status, 202);
    const run = await settled(mock, `/api/runs/${launched.body.run.id}`, (b) => b.run);
    assert.equal(run.state, 'failed');
    assert.equal(run.error_code, 'age_unconfirmed');
    assert.ok(run.error_values.file.endsWith('.png'));
    const events = await (await fetch(`${mock.base}/api/runs/${run.id}/events`)).text();
    assert.match(events, /"type":"error".*"code":"age_unconfirmed"/);
  });
});

test('without the variable nothing is refused', async () => {
  await withMock({}, async (mock) => {
    const described = await mock.json('POST', '/api/describe', { project: 'demo', source: 'ana.png' });
    assert.equal(described.status, 200);
  });
});
