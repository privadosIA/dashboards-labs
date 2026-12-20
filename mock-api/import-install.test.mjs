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

test('a model of the catalog downloaded on its own is no longer in the plan when the file is opened again', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'install');
  const wan = file.install.install.find((i) => i.name === 'Wan 2.2 5B');
  assert.ok(wan);
  const started = await json('POST', '/api/downloads', { id: wan.id });
  assert.equal(started.body.download.state, 'succeeded');
  const { body: after } = await open(PNG, 'install');
  assert.ok(!after.install.install.some((i) => i.name === 'Wan 2.2 5B'));
  assert.ok(after.install.present.includes('Wan 2.2 5B'));
}));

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

const CHECKPOINT = 'ltx-2.3-22b-distilled-fp8.safetensors';
const LORA = 'ltx-2.3-22b-distilled-lora-384-1.1.safetensors';
/** A whole safetensors with one tensor of 4 bytes. */
const safetensors = (tensorBytes = 4) => {
  const header = Buffer.from(JSON.stringify({ w: { dtype: 'F32', shape: [1], data_offsets: [0, 4] } }));
  const length = Buffer.alloc(8);
  length.writeBigUInt64LE(BigInt(header.length));
  return Buffer.concat([length, header, Buffer.alloc(tensorBytes)]);
};
/** The calls of the plan, on a mock of their own: a plan that was installed or dropped stays installed for the mock that saw it. */
const kit = (m) => {
  const post = (path, init) => fetch(`${m.base}${path}`, init).then(async (r) => ({ status: r.status, body: await r.json() }));
  const send = (path, data, type = 'application/octet-stream') => post(path, { method: 'POST', headers: { 'content-type': type }, body: data });
  return {
    json: m.json,
    open: (head, marker = '') => send('/api/import/file', Buffer.concat([head, Buffer.from(marker ? `VERITMO-MOCK:${marker}` : '')])),
    plan: (id, urls) => m.json('POST', '/api/import/plan', { install_id: id, urls }),
    install: (body) => m.json('POST', '/api/import/install', body),
    drop: (id, data) => send(`/api/import/drop?install_id=${id}`, data),
    dropNamed: (id, name, data) => send(`/api/import/drop?install_id=${id}&name=${encodeURIComponent(name)}`, data),
  };
};
const fresh = async (run) => {
  const m = await startMock();
  try {
    await run(kit(m));
  } finally {
    await m.stop();
  }
};

test('the named case lists two models that carry no address and no hash', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body } = await open(PNG, 'named');
  assert.equal(body.source, 'comfyui');
  assert.deepEqual(body.install.install, []);
  assert.deepEqual(body.install.unresolved.map((u) => [u.file, u.action, u.sha256]), [[CHECKPOINT, 'drop', undefined], [LORA, 'drop', undefined]]);
}));

test('an address for a model the file only names makes the plan again with it outside the catalog, and downloads nothing', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  const blob = `https://huggingface.co/Lightricks/LTX-2.3/blob/main/${CHECKPOINT}`;
  const { status, body } = await plan(file.install_id, { [CHECKPOINT]: blob });
  assert.equal(status, 200);
  assert.equal(body.install_id, file.install_id);
  assert.deepEqual(body.skipped, []);
  const item = body.install.install.find((i) => i.name === CHECKPOINT);
  assert.equal(item.outside, true);
  assert.equal(item.host, 'huggingface.co');
  assert.equal(item.files[0].url, `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${CHECKPOINT}`, 'a blob page is the file');
  assert.equal(item.hash_from_host, true);
  assert.equal(item.unverified, undefined);
  assert.equal(item.licence, 'hf:Lightricks/LTX-2.3');
  assert.ok(body.install.licences.some((l) => l.id === 'hf:Lightricks/LTX-2.3' && l.items.includes(CHECKPOINT) && l.terms.name));
  assert.deepEqual(body.install.unresolved.map((u) => u.file), [LORA]);
  assert.equal((await json('GET', '/api/downloads')).body.downloads.some((d) => d.name === CHECKPOINT), false);

  // a second address is added to the first (the plan is kept under the same id); a host that is not a Hugging Face one has no hash to check against and no licence page to read
  const both = await plan(file.install_id, { [LORA]: 'https://civitai.com/api/download/models/1' });
  assert.equal(both.status, 200);
  assert.deepEqual(both.body.skipped, []);
  assert.deepEqual(both.body.install.install.map((i) => i.name), [CHECKPOINT, LORA]);
  const lora = both.body.install.install[1];
  assert.deepEqual([lora.host, lora.unverified, lora.hash_from_host, lora.licence], ['civitai.com', true, undefined, 'outside:civitai.com']);
  assert.deepEqual(both.body.install.unresolved, []);
}));

test('a host that is not allowed stays unresolved and is told in skipped; an added host, a subdomain and hf.co are allowed', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  const refused = await plan(file.install_id, { [LORA]: 'https://files.example.net/lora.safetensors' });
  assert.equal(refused.status, 200);
  assert.equal(refused.body.install.install.length, 0);
  assert.deepEqual(refused.body.install.unresolved.map((u) => u.file), [CHECKPOINT, LORA]);
  assert.equal(refused.body.skipped[0].item, LORA);
  assert.match(refused.body.skipped[0].reason, /files\.example\.net/);

  assert.equal((await json('PUT', '/api/settings', { import_hosts: ['example.net'] })).status, 200);
  try {
    const added = await plan(file.install_id, { [LORA]: 'https://files.example.net/lora.safetensors' });
    assert.deepEqual(added.body.skipped, []);
    assert.equal(added.body.install.install[0].licence, 'outside:files.example.net');
    assert.equal(added.body.install.install[0].unverified, true);
  } finally {
    await json('PUT', '/api/settings', { import_hosts: [] });
  }
  const { body: another } = await open(PNG, 'named');
  const sub = await plan(another.install_id, { [CHECKPOINT]: `https://cdn.huggingface.co/acme/x/resolve/main/${CHECKPOINT}`, [LORA]: `https://hf.co/acme/y/blob/main/${LORA}` });
  assert.deepEqual(sub.body.skipped, []);
  assert.equal(sub.body.install.install.find((i) => i.name === LORA).files[0].url, `https://hf.co/acme/y/resolve/main/${LORA}`);
}));

test('the plan refuses a name it does not wait for, an address that is not http(s), an unknown plan and a body with no plan', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  assert.equal((await plan(file.install_id, { 'other.safetensors': 'https://huggingface.co/a/b/resolve/main/o.safetensors' })).status, 400);
  assert.equal((await plan(file.install_id, { [LORA]: 'ftp://huggingface.co/a/b/l.safetensors' })).status, 400);
  assert.equal((await plan(file.install_id, { [LORA]: 'models/lora.safetensors' })).status, 400);
  assert.equal((await plan(file.install_id, [LORA])).status, 400);
  assert.equal((await plan('plan-999', {})).status, 404);
  assert.equal((await json('POST', '/api/import/plan', {})).status, 400);
  const { body: withHash } = await open(PNG, 'install');
  assert.equal((await plan(withHash.install_id, { 'old-style.ckpt': 'https://huggingface.co/a/b/resolve/main/old-style.ckpt' })).status, 400, 'an entry that is refused (action none) cannot be given an address');
}));

test('the install takes the same addresses and follows one only when it is confirmed, typed or converted', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  const typed = `https://huggingface.co/Lightricks/LTX-2.3/blob/main/${CHECKPOINT}`;
  const converted = `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${CHECKPOINT}`;
  const none = await install({ install_id: file.install_id, urls: { [CHECKPOINT]: typed } });
  assert.equal(none.status, 202);
  assert.deepEqual(none.body.downloads, []);
  assert.ok(none.body.skipped.some((s) => s.item === CHECKPOINT && /licence|confirmed/.test(s.reason)));

  // the plan remembers the address (as the server does): the install needs no urls again, and the same urls would only give the address again
  const ok = await install({ install_id: file.install_id, accept_licences: ['hf:Lightricks/LTX-2.3'], confirm_urls: [converted] });
  assert.deepEqual(ok.body.downloads.map((d) => d.item), [CHECKPOINT]);
  assert.equal((await install({ install_id: file.install_id, urls: { nope: 'https://huggingface.co/a/b' } })).status, 400);
  assert.equal((await install({ install_id: file.install_id, urls: { [CHECKPOINT]: '' } })).status, 400, 'a file that was downloaded keeps its address');
  const after = (await open(PNG, 'named')).body;
  assert.deepEqual(after.install.unresolved.map((u) => u.file), [LORA], 'what was downloaded is no longer waited for');
}));

test('an address that was given is changed by giving another, and the plan keeps the others', () => fresh(async ({ open, plan }) => {
  const { body: file } = await open(PNG, 'named');
  const first = `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${CHECKPOINT}`;
  await plan(file.install_id, { [CHECKPOINT]: first, [LORA]: 'https://civitai.com/api/download/models/1' });
  const changed = await plan(file.install_id, { [CHECKPOINT]: `https://huggingface.co/acme/other/blob/main/${CHECKPOINT}` });
  assert.equal(changed.status, 200);
  assert.deepEqual(changed.body.skipped, []);
  const item = changed.body.install.install.find((i) => i.name === CHECKPOINT);
  assert.equal(item.files[0].url, `https://huggingface.co/acme/other/resolve/main/${CHECKPOINT}`);
  assert.equal(item.licence, 'hf:acme/other');
  assert.equal(changed.body.install.licences.some((l) => l.id === 'hf:Lightricks/LTX-2.3'), false, 'the licence of the old address is not asked any more');
  assert.equal(changed.body.install.install.length, 2, 'the other address stays');
}));

test('an empty address takes one back: the file is unresolved again as it was, the other stays, and a second time changes nothing', () => fresh(async ({ open, plan }) => {
  const { body: file } = await open(PNG, 'named');
  await plan(file.install_id, { [CHECKPOINT]: `https://huggingface.co/a/b/resolve/main/${CHECKPOINT}`, [LORA]: 'https://civitai.com/api/download/models/1' });
  const back = await plan(file.install_id, { [CHECKPOINT]: '' });
  assert.equal(back.status, 200);
  assert.deepEqual(back.body.skipped, []);
  assert.deepEqual(back.body.install.install.map((i) => i.name), [LORA]);
  assert.deepEqual(back.body.install.unresolved.map((u) => [u.file, u.action, u.sha256]), [[CHECKPOINT, 'drop', undefined]]);
  assert.deepEqual(back.body.install.licences, [{ id: 'outside:civitai.com', items: [LORA], terms: back.body.install.licences[0].terms }]);
  const again = await plan(file.install_id, { [CHECKPOINT]: '' });
  assert.equal(again.status, 200);
  assert.deepEqual(again.body.install, back.body.install);
  // and it can be given again
  assert.equal((await plan(file.install_id, { [CHECKPOINT]: `https://huggingface.co/a/b/resolve/main/${CHECKPOINT}` })).body.install.install.length, 2);
}));

test('an address of the person that is not accepted (a host that is not allowed) leaves the file unresolved, whether it was changed to it or given first', () => fresh(async ({ open, plan }) => {
  const { body: file } = await open(PNG, 'named');
  await plan(file.install_id, { [CHECKPOINT]: `https://huggingface.co/a/b/resolve/main/${CHECKPOINT}` });
  const bad = await plan(file.install_id, { [CHECKPOINT]: 'https://files.example.net/x.safetensors' });
  assert.equal(bad.status, 200);
  assert.equal(bad.body.skipped[0].item, CHECKPOINT);
  assert.equal(bad.body.install.install.length, 0);
  assert.deepEqual(bad.body.install.unresolved.map((u) => u.file), [CHECKPOINT, LORA]);
}));

test('an empty address or another one for a name the plan does not know is a 400, and so is an address that is not http(s)', () => fresh(async ({ open, plan }) => {
  const { body: file } = await open(PNG, 'named');
  assert.equal((await plan(file.install_id, { 'other.safetensors': '' })).status, 400);
  assert.equal((await plan(file.install_id, { [LORA]: 'ftp://huggingface.co/a/b/l.safetensors' })).status, 400);
  const bad = await plan(file.install_id, { [LORA]: 'models/lora.safetensors' });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error.message, /not a web address/);
}));

test('the address of a file already on the server (downloaded or dropped) cannot be changed or taken back: 400 with the server\'s sentence', () => fresh(async ({ open, plan, install, dropNamed }) => {
  const { body: file } = await open(PNG, 'named');
  await plan(file.install_id, { [CHECKPOINT]: `https://huggingface.co/a/b/resolve/main/${CHECKPOINT}` });
  await install({ install_id: file.install_id, accept_licences: ['hf:a/b'], confirm_urls: [`https://huggingface.co/a/b/resolve/main/${CHECKPOINT}`] });
  for (const address of ['', `https://huggingface.co/c/d/resolve/main/${CHECKPOINT}`]) {
    const refused = await plan(file.install_id, { [CHECKPOINT]: address });
    assert.equal(refused.status, 400);
    assert.match(refused.body.error.message, /already on this server \(downloaded or given\): delete it first to change its address/);
  }
  const header = Buffer.from(JSON.stringify({ w: { dtype: 'F32', shape: [1], data_offsets: [0, 4] } }));
  const length = Buffer.alloc(8);
  length.writeBigUInt64LE(BigInt(header.length));
  assert.equal((await dropNamed(file.install_id, LORA, Buffer.concat([length, header, Buffer.alloc(4)]))).status, 200);
  assert.equal((await plan(file.install_id, { [LORA]: '' })).status, 400, 'a dropped file too');
}));

test('a file given by name is taken when it is a whole safetensors or gguf, and the answer says no hash was compared', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  const ok = await dropNamed(file.install_id, CHECKPOINT, safetensors());
  assert.equal(ok.status, 200);
  assert.deepEqual([ok.body.name, ok.body.unverified], [CHECKPOINT, true]);
  assert.match(ok.body.sha256, /^[0-9a-f]{64}$/);
  const after = (await open(PNG, 'named')).body;
  assert.deepEqual(after.install.unresolved.map((u) => u.file), [LORA]);

  const gguf = Buffer.concat([Buffer.from('GGUF'), Buffer.from([3, 0, 0, 0]), Buffer.alloc(16)]);
  assert.equal((await dropNamed(after.install_id, LORA.replace('.safetensors', '.gguf'), gguf)).status, 422, 'the plan does not wait for that name');
}));

test('a file given by name is refused when it is cut, is not a model, has another name or the recipe recorded a hash', () => fresh(async ({ open, plan, install, drop, dropNamed, json }) => {
  const { body: file } = await open(PNG, 'named');
  const whole = safetensors();
  assert.equal((await dropNamed(file.install_id, CHECKPOINT, whole.subarray(0, whole.length - 2))).status, 422, 'cut: a tensor ends beyond the file');
  assert.equal((await dropNamed(file.install_id, CHECKPOINT, Buffer.from('not a model at all'))).status, 422);
  assert.equal((await dropNamed(file.install_id, 'other.safetensors', whole)).status, 422);
  const { body: hashed } = await open(PNG, 'install');
  const refused = await dropNamed(hashed.install_id, 'private-style.safetensors', whole);
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /without name/);
  assert.equal((await drop(hashed.install_id, Buffer.from(DROP_CONTENT))).status, 200, 'without name nothing changes');
}));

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

// ---- search for a missing file, the installed equivalent and the notes of the file ----
test('find answers, for each file waiting for an address, up to three suggestions with the publisher\'s own first, and nothing for a file nobody has', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'named');
  const { status, body } = await json('POST', '/api/import/find', { install_id: file.install_id });
  assert.equal(status, 200);
  assert.equal(body.install_id, file.install_id);
  assert.deepEqual(body.needs.map((n) => n.file), [CHECKPOINT, LORA]);
  const [checkpoint, lora] = body.needs;
  assert.equal(checkpoint.role, 'checkpoint');
  assert.deepEqual(checkpoint.suggestions.map((s) => s.official), [true, false, false]);
  assert.equal(checkpoint.suggestions[2].gated, true);
  assert.equal(checkpoint.suggestions[0].url, `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${CHECKPOINT}`);
  // Hugging Face has nothing for the LoRA, so Civitai is asked for it (only the files Hugging Face has nothing for)
  assert.deepEqual(lora.suggestions.map((x) => x.source), ['civitai', 'civitai']);
  assert.deepEqual(checkpoint.suggestions.map((x) => x.source), ['huggingface', 'huggingface', 'huggingface']);
  assert.equal(lora.note, undefined);
}));

test('find with sources: only the sites named, each with its own list and Hugging Face first, and a Civitai suggestion carries its page, type, hash and key', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'named');
  const ask = async (sources) => (await json('POST', '/api/import/find', { install_id: file.install_id, sources })).body.needs;
  const [hf] = await ask(['huggingface']);
  assert.deepEqual(hf.suggestions.map((x) => x.source), ['huggingface', 'huggingface', 'huggingface']);
  const hfLora = (await ask(['huggingface']))[1];
  assert.deepEqual(hfLora.suggestions, []);
  assert.match(hfLora.note, /nobody on Hugging Face has a file named/);
  const [, civitaiLora] = await ask(['civitai']);
  assert.deepEqual(civitaiLora.suggestions.map((x) => x.source), ['civitai', 'civitai']);
  const [adult, plain] = civitaiLora.suggestions;
  assert.deepEqual([adult.type, adult.adult, adult.needs_key, plain.adult, plain.needs_key], ['LORA', true, true, undefined, false]);
  assert.match(adult.page, /^https:\/\/civitai\.com\/models\/\d+$/);
  assert.match(adult.sha256, /^[0-9a-f]{64}$/);
  const [both] = await ask(['huggingface', 'civitai']);
  assert.deepEqual(both.suggestions.map((x) => x.source), ['huggingface', 'huggingface', 'huggingface', 'civitai']);
  const bothLora = (await ask(['huggingface', 'civitai']))[1];
  assert.deepEqual(bothLora.suggestions.map((x) => x.source), ['civitai', 'civitai']);
  assert.match(bothLora.note, /nobody on Hugging Face/);
}));

test('find with another site name is 400 and searches nothing', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'named');
  for (const sources of [['bing'], 'civitai', [1]]) assert.equal((await json('POST', '/api/import/find', { install_id: file.install_id, sources })).status, 400);
}));

test('choosing a Civitai address names civitai in the keys of the plan until a key is set, and the item keeps its token', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'named');
  const { body: found } = await json('POST', '/api/import/find', { install_id: file.install_id, sources: ['civitai'] });
  const url = found.needs[1].suggestions[1].url;
  const { body: plan } = await json('POST', '/api/import/plan', { install_id: file.install_id, urls: { [LORA]: url } });
  const item = plan.install.install.find((i) => i.name === LORA);
  assert.equal(item.token, 'civitai');
  assert.ok(plan.install.tokens.includes('civitai'));
  assert.equal((await json('PUT', '/api/tokens/civitai', { token: 'k' })).status, 204);
  assert.equal((await json('GET', '/api/environment')).body.tokens.civitai, true);
  const { body: again } = await json('POST', '/api/import/plan', { install_id: file.install_id, urls: { [LORA]: url } });
  assert.equal(again.install.install.find((i) => i.name === LORA).token, 'civitai');
  assert.ok(!again.install.tokens.includes('civitai'));
  assert.equal((await json('DELETE', '/api/tokens/civitai')).status, 204);
  assert.equal((await json('GET', '/api/environment')).body.tokens.civitai, false);
}));

test('the public edition names its edition, never searches Civitai by itself, answers an empty list and a note for a named Civitai, and has no Civitai key', async () => {
  const pub = await startMock({ env: { MOCK_EDITION: 'public' } });
  try {
    assert.equal((await pub.json('GET', '/api/environment')).body.edition, 'public');
    assert.equal((await pub.json('PUT', '/api/tokens/civitai', { token: 'k' })).status, 404);
    const res = await fetch(`${pub.base}/api/import/file`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.concat([PNG, Buffer.from('VERITMO-MOCK:named')]) });
    const file = await res.json();
    const lora = async (sources) => (await pub.json('POST', '/api/import/find', { install_id: file.install_id, ...(sources ? { sources } : {}) })).body.needs[1];
    assert.deepEqual((await lora()).suggestions, []);
    const named = await lora(['civitai']);
    assert.deepEqual(named.suggestions, []);
    assert.match(named.note, /does not download from Civitai/);
  } finally {
    await pub.stop();
  }
});

test('find is 404 for a plan that does not exist and 400 without install_id; nothing is asked until it is called', () => fresh(async ({ json }) => {
  assert.equal((await json('POST', '/api/import/find', { install_id: 'nope' })).status, 404);
  assert.equal((await json('POST', '/api/import/find', {})).status, 400);
}));

test('the suggestion of find is taken as an address by the plan, outside the catalog and unconfirmed', () => fresh(async ({ open, plan, json }) => {
  const { body: file } = await open(PNG, 'named');
  const { body: found } = await json('POST', '/api/import/find', { install_id: file.install_id });
  const url = found.needs[0].suggestions[0].url;
  const { body } = await plan(file.install_id, { [CHECKPOINT]: url });
  assert.deepEqual(body.skipped, []);
  assert.equal(body.install.install.find((i) => i.name === CHECKPOINT).outside, true);
}));

test('with import_search off, find has no suggestions and says the search is off; settings keep it and refuse a non-boolean', () => fresh(async ({ open, json }) => {
  assert.equal((await json('GET', '/api/settings')).body.import_search, true, 'on by default');
  assert.equal((await json('PUT', '/api/settings', { import_search: 'no' })).status, 400);
  assert.equal((await json('PUT', '/api/settings', { import_search: false })).body.import_search, false);
  const { body: file } = await open(PNG, 'named');
  const { body } = await json('POST', '/api/import/find', { install_id: file.install_id });
  assert.deepEqual(body.needs.map((n) => n.suggestions.length), [0, 0]);
  assert.match(body.needs[0].note, /search for missing files is off/);
  assert.equal((await json('PUT', '/api/settings', { import_search: true })).body.import_search, true);
}));

test('the checkpoint of the named case offers the installed equivalent and the file says what was written', () => fresh(async ({ open }) => {
  const { body } = await open(PNG, 'named');
  const [checkpoint, lora] = body.install.unresolved;
  assert.deepEqual(checkpoint.alternatives.map((a) => [a.catalog_id, a.differs]), [['ltx-2.3-q4', true]]);
  assert.match(checkpoint.alternatives[0].note, /Q4/);
  assert.equal(lora.alternatives, undefined);
  assert.ok(body.notes.length >= 1);
  assert.match(body.again, new RegExp(`# ${CHECKPOINT}: /mock/models/checkpoints/${CHECKPOINT}`), 'the paths of the models');
}));

test('use takes the file out of the plan and answers the scenes with the installed path; one that was not offered is 400', () => fresh(async ({ open, json }) => {
  const { body: file } = await open(PNG, 'named');
  const bad = await json('POST', '/api/import/plan', { install_id: file.install_id, use: { [CHECKPOINT]: 'wan5b' } });
  assert.equal(bad.status, 400);
  assert.equal((await json('POST', '/api/import/plan', { install_id: file.install_id, use: { [LORA]: 'ltx-2.3-q4' } })).status, 400, 'no equivalent for the LoRA');
  assert.equal((await json('POST', '/api/import/plan', { install_id: file.install_id, use: [] })).status, 400);
  const { status, body } = await json('POST', '/api/import/plan', { install_id: file.install_id, use: { [CHECKPOINT]: 'ltx-2.3-q4' } });
  assert.equal(status, 200);
  assert.deepEqual(body.install.unresolved.map((u) => u.file), [LORA]);
  assert.match(body.again, /ltx-2\.3-22b-distilled-Q4_K_M\.gguf/);
  // an address given afterwards keeps the choice
  const next = await json('POST', '/api/import/plan', { install_id: file.install_id, urls: { [LORA]: `https://huggingface.co/o/r/resolve/main/${LORA}` } });
  assert.deepEqual(next.body.install.unresolved, []);
  assert.equal(next.body.again, undefined, '`again` comes only with `use`');
}));
