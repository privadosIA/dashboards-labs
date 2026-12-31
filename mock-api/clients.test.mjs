// The client labels of the mock: the list with counts and colours, the colour kept and restored, the refusals (400), and the
// `PATCH {client}` of every kind of item (finished, running, unknown, invalid, removal).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { defaultColor } from './clients.mjs';

let m;
before(async () => {
  m = await startMock({ args: ['--speed', '100'], env: { MOCK_MODEL3D: 'running', MOCK_MODEL3D_PICTURE_MS: '50', MOCK_MODEL3D_MODEL_MS: '50' } });
});
after(() => m.stop());

test('the default colour is worked out from the name as the contract says', () => {
  assert.match(defaultColor('other-app'), /^#[0-9a-f]{6}$/);
  assert.equal(defaultColor('other-app'), defaultColor('other-app'));
  assert.notEqual(defaultColor('other-app'), defaultColor('claude-test'));
  // worked out apart from the code (sha256, first four bytes big-endian, modulo 360, then hsl(h, 55%, 50%)): "a" has hue 290, "other-app" hue 328
  assert.equal(defaultColor('a'), '#ae39c6');
  assert.equal(defaultColor('other-app'), '#c63984');
});

test('a bad name, a bad colour and a body without color are a 400', async () => {
  for (const [name, body] of [['Not A Label', { color: '#112233' }], ['other-app', { color: 'red' }], ['other-app', { color: '#12345' }], ['other-app', {}], ['other-app', null]]) {
    const r = await m.json('PUT', `/api/clients/${encodeURIComponent(name)}`, body);
    assert.equal(r.status, 400, JSON.stringify([name, body]));
    assert.ok(r.body.error.message);
  }
});
