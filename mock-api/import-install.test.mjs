// The plan to get what an opened file needs: the new kinds of file, the plan of a marker case, the install with only what was accepted, the drop of a model, the allowed hosts and the zip export.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';
import { DROP_CONTENT } from './import-install.mjs';

let mock;
before(async () => {
  mock = await startMock();
});
after(() => mock.stop());

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const open = (head, marker = '') =>
  fetch(`${mock.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.concat([head, Buffer.from(marker ? `VERITMO-MOCK:${marker}` : '')]) }).then(async (r) => ({ status: r.status, body: await r.json() }));
const install = (body) => mock.json('POST', '/api/import/install', body);
const drop = (id, data, type = 'application/octet-stream') => fetch(`${mock.base}/api/import/drop?install_id=${id}`, { method: 'POST', headers: { 'content-type': type }, body: data }).then(async (r) => ({ status: r.status, body: await r.json() }));

test('it opens by content a WebP, a WebM, an MP3, a WAV, a FLAC, an Ogg and a GLB, and says 415 to anything else', async () => {
  const heads = {
    webp: Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]),
    webm: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0]),
    mp3: Buffer.from('ID3\u0004'),
    wav: Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE')]),
    flac: Buffer.from('fLaC'),
    ogg: Buffer.from('OggS'),
    glb: Buffer.from('glTF'),
  };
  for (const [name, head] of Object.entries(heads)) assert.equal((await open(head)).status, 422, `${name} is read, and has no recipe`);
  assert.equal((await open(Buffer.from('%PDF-1.4'))).status, 415);
  assert.equal((await open(Buffer.from('plain text'))).status, 415);
});

test('a song, a 3D model, a graphic and a piece answer their kind, and a piece cannot be made again', async () => {
  for (const [kase, kind] of [['song', 'song'], ['model3d', 'model3d'], ['graphic', 'graphic'], ['piece', 'piece']]) {
    const { status, body } = await open(Buffer.from('fLaC'), kase);
    assert.equal(status, 200, kase);
    assert.equal(body.kind, kind);
    assert.equal(body.install, undefined);
  }
  const piece = (await open(Buffer.from('fLaC'), 'piece')).body;
  assert.equal(piece.again, '');
  assert.match(piece.refused, /chop the song again/);
});

test('a file that needs nothing carries neither the plan nor its id', async () => {
  const { body } = await open(PNG, 'picture');
  assert.equal(body.install_id, undefined);
  assert.equal(body.install, undefined);
});

test('the install case answers a plan with a licence, an address outside the catalog, a missing key, a program and the two kinds of unresolved', async () => {
  const { body } = await open(PNG, 'install');
  assert.match(body.install_id, /^plan-/);
  const plan = body.install;
  assert.deepEqual(plan.install.map((i) => i.name), ['Wan 2.2 5B', 'MiniMax H3 (references)', 'detail-style.safetensors', 'Gated style', 'FFmpeg']);
  assert.equal(plan.licences.length, 1);
  assert.equal(plan.licences[0].terms.name, 'MiniMax H3 Community License', 'the plan carries the terms to read, no catalog entry is needed');
  assert.equal(plan.licences[0].terms.commercial, 'conditions');
  assert.ok(plan.licences[0].terms.territory && plan.licences[0].terms.policy_url && plan.licences[0].terms.request);
  assert.deepEqual(plan.licences[0].items, ['MiniMax H3 (references)']);
  const outside = plan.install.find((i) => i.outside);
  assert.deepEqual([outside.host, outside.unverified], ['models.example.org', true]);
  assert.deepEqual(plan.tokens, ['civitai']);
  assert.deepEqual(plan.unresolved.map((u) => u.action).sort(), ['drop', 'none']);
  assert.equal(plan.fits, true);
  assert.equal(plan.verdict, 'tight');
  assert.ok(plan.disk_bytes > 0 && plan.free_bytes > plan.disk_bytes);
});

test('the same plan on a small disk does not fit', async () => {
  const { body } = await open(PNG, 'installfull');
  assert.equal(body.install.fits, false);
  assert.equal(body.install.verdict, 'no');
});

test('the install starts only what was accepted and confirmed, and says why it skipped the rest', async () => {
  const { body: file } = await open(PNG, 'install');
  const none = await install({ install_id: file.install_id });
  assert.equal(none.status, 202);
  assert.deepEqual(none.body.downloads.map((d) => d.item), ['Wan 2.2 5B']);
  const reasons = Object.fromEntries(none.body.skipped.map((s) => [s.item, s.reason]));
  assert.match(reasons['MiniMax H3 (references)'], /licence/);
  assert.match(reasons['detail-style.safetensors'], /not confirmed/);
  assert.match(reasons['Gated style'], /key/);
  assert.match(reasons.FFmpeg, /Environment/);

  const { body: again } = await open(PNG, 'install');
  const some = await install({ install_id: again.install_id, accept_licences: [again.install.licences[0].id], confirm_urls: ['https://models.example.org/detail-style.safetensors'] });
  assert.deepEqual(some.body.downloads.map((d) => d.item), ['MiniMax H3 (references)', 'detail-style.safetensors']);
  assert.equal(some.body.skipped.length, 2);
  const list = (await mock.json('GET', '/api/downloads')).body.downloads;
  assert.ok(list.some((d) => d.name === 'detail-style.safetensors' && d.state === 'succeeded'));
});

test('what was installed no longer is in the plan when the file is opened again', async () => {
  const { body: file } = await open(PNG, 'installok');
  assert.equal(file.install.install.length, 1);
  const started = await install({ install_id: file.install_id });
  assert.equal(started.body.downloads.length, 1);
  const { body: after } = await open(PNG, 'installok');
  assert.equal(after.install_id, undefined);
});

test('a download that fails its hash ends failed with the reason, and stays in the plan', async () => {
  const { body: file } = await open(PNG, 'installbad');
  const started = await install({ install_id: file.install_id, confirm_urls: ['https://huggingface.co/acme/styles/resolve/main/corrupt-style.safetensors'] });
  const download = (await mock.json('GET', '/api/downloads')).body.downloads.find((d) => d.id === started.body.downloads[0].id);
  assert.equal(download.state, 'failed');
  assert.match(download.error, /SHA-256/);
  assert.ok((await open(PNG, 'installbad')).body.install);
});

test('the install refuses a body with no plan and says an unknown plan has expired', async () => {
  assert.equal((await install({})).status, 400);
  assert.equal((await install({ install_id: 'plan-x', accept_licences: 'all' })).status, 400);
  const gone = await install({ install_id: 'plan-999' });
  assert.equal(gone.status, 404);
  assert.match(gone.body.error.message, /open the file again/);
});

test('the drop takes the file the plan waits for and no other', async () => {
  const { body: file } = await open(PNG, 'install');
  assert.equal((await drop(file.install_id, Buffer.from('another file'))).status, 422);
  assert.equal((await drop(file.install_id, Buffer.from(DROP_CONTENT), 'application/json')).status, 415);
  assert.equal((await drop('plan-999', Buffer.from(DROP_CONTENT))).status, 404);
  const ok = await drop(file.install_id, Buffer.from(DROP_CONTENT));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.name, 'private-style.safetensors');
  const after = (await open(PNG, 'install')).body;
  assert.ok(!after.install.unresolved.some((u) => u.action === 'drop'));
});

test('a plan expires: with MOCK_INSTALL_TTL=1 it is gone at once', async () => {
  const short = await startMock({ env: { MOCK_INSTALL_TTL: '1' } });
  try {
    const file = await fetch(`${short.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.concat([PNG, Buffer.from('VERITMO-MOCK:install')]) }).then((r) => r.json());
    await new Promise((r) => setTimeout(r, 20));
    assert.equal((await short.json('POST', '/api/import/install', { install_id: file.install_id })).status, 404);
  } finally {
    short.stop();
  }
});

test('the allowed hosts are kept as host names only, and [] empties them', async () => {
  assert.deepEqual((await mock.json('GET', '/api/settings')).body.import_hosts, []);
  const saved = await mock.json('PUT', '/api/settings', { import_hosts: ['models.example.org', 'cdn.example.net'] });
  assert.deepEqual(saved.body.import_hosts, ['models.example.org', 'cdn.example.net']);
  for (const bad of ['https://models.example.org', 'models.example.org/x', 'models.example.org:8080', 'a b', '', 7]) assert.equal((await mock.json('PUT', '/api/settings', { import_hosts: [bad] })).status, 400, String(bad));
  assert.equal((await mock.json('PUT', '/api/settings', { import_hosts: 'models.example.org' })).status, 400);
  assert.deepEqual((await mock.json('GET', '/api/settings')).body.import_hosts, ['models.example.org', 'cdn.example.net'], 'a refused request changes nothing');
  assert.deepEqual((await mock.json('PUT', '/api/settings', { import_hosts: [] })).body.import_hosts, []);
});

test('the zip export takes strip=true and all, and refuses another value', async () => {
  const get = (q) => mock.get(`/api/projects/demo-musica/export?${q}`);
  assert.equal((await get('format=zip')).status, 200);
  assert.match(await (await get('format=zip&strip=true')).text(), /strip=true/);
  assert.match(await (await get('format=zip&strip=all')).text(), /strip=all/);
  assert.equal((await get('format=zip&strip=yes')).status, 400);
  assert.equal((await mock.get('/api/projects/nope/export?format=zip')).status, 404);
});
