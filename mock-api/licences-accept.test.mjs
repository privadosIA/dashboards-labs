// The acceptance of a licence without installing anything (a model already on disk): refused unless the body repeats the id, 404 for a licence nobody asks for,
// the first record kept, and what the options and the import of a file say once it is recorded.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

let mock;
before(async () => {
  mock = await startMock({ args: ['--speed', '100'], env: { MOCK_LICENCES: 'pending' } });
});
after(() => mock.stop());

const accept = (id, body) => mock.json('POST', `/api/licences/${id}/accept`, body);

test('it is refused without the id in the body, and for a licence no entry asks for', async () => {
  const none = await accept('minimax-h3-community', {});
  assert.equal(none.status, 400);
  assert.equal(none.body.error.reason, 'licence_acceptance_required');
  assert.equal((await accept('minimax-h3-community', { accept_licence: 'another' })).status, 400);
  assert.equal((await accept('nobody', { accept_licence: 'nobody' })).status, 404);
  const h3 = (await mock.json('GET', '/api/assets/catalog')).body.entries.find((e) => e.id === 'video-minimax-h3-ref2va-q4');
  assert.equal(h3.licence.accepted, false);
});

test('accepting records it, keeps the first record when repeated, and installs nothing', async () => {
  const first = await accept('minimax-h3-community', { accept_licence: 'minimax-h3-community', client: 'dashboard' });
  assert.equal(first.status, 200);
  assert.equal(first.body.licence.accepted, true);
  assert.equal(first.body.licence.acceptance.client, 'dashboard');
  assert.ok(first.body.licence.acceptance.at);
  const again = await accept('minimax-h3-community', { accept_licence: 'minimax-h3-community', client: 'other' });
  assert.deepEqual(again.body.licence.acceptance, first.body.licence.acceptance);
  const entries = (await mock.json('GET', '/api/assets/catalog')).body.entries.filter((e) => e.licence_id === 'minimax-h3-community');
  assert.ok(entries.every((e) => e.licence.accepted === true));
  assert.equal((await mock.json('GET', '/api/downloads')).body.downloads.length, 0);
});

test('a file that names the model reads it as present once the licence is accepted', async () => {
  const bytes = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('VERITMO-MOCK:states')]);
  const res = await fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: bytes });
  assert.equal((await res.json()).models.at(-1).state, 'present');
});
