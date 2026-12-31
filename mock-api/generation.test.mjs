// The generation operations of the mock: the answers fit the contract (closed objects), a generation goes through its
// states, the refusals are the server's and nothing is created by a refused request, and the state survives a restart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Ajv from 'ajv';
import { closeObjects } from './strict.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const specPath = process.env.SPEC ?? resolve(here, '../contract/openapi.yaml');
const spec = closeObjects(yaml.load(readFileSync(specPath, 'utf8')));
const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });

const deref = (s) => {
  for (let i = 0; s?.$ref && i < 20; i++) s = s.$ref.replace('#/', '').split('/').reduce((o, k) => o?.[k], spec);
  return s;
};
const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

async function start(extra = []) {
  const port = await freePort();
  const child = spawn(process.execPath, [resolve(here, 'server.mjs'), '--port', String(port), '--spec', specPath, '--speed', '100', ...extra], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => {
    child.stdout.on('data', (d) => /on http/.test(String(d)) && ok());
    child.on('exit', (c) => no(new Error(`the mock exited with ${c}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const json = (method, path, body) => fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const form = (path, request, name = 'photo.png') => {
    const f = new FormData();
    f.set('request', JSON.stringify(request));
    if (name) f.set('image', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), name);
    return fetch(base + path, { method: 'POST', body: f });
  };
  return { base, json, form, stop: () => child.kill() };
}

// The answer must fit the schema the contract gives to the response with that status of the operation.
function fits(path, method, status, body) {
  const schema = deref(spec.paths[path][method].responses[String(status)])?.content?.['application/json']?.schema;
  assert.ok(schema, `${method} ${path} has no JSON ${status} response in the contract`);
  const validate = ajv.compile({ ...schema, components: spec.components });
  assert.ok(validate(body), `${method.toUpperCase()} ${path} ${status}: ${ajv.errorsText(validate.errors, { dataVar: '' })}`);
}
const until = async (read, ok, what) => {
  for (let i = 0; i < 200; i++) {
    const v = await read();
    if (ok(v)) return v;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail(`never ${what}`);
};

test('the options list twelve videos, each with its inputs, and the models, with one default each and a reason for what cannot run', async () => {
  const m = await start();
  try {
    const res = await m.json('GET', '/api/generation/options');
    const body = await res.json();
    fits('/api/generation/options', 'get', 200, body);
    assert.equal(body.video.length, 12);
    assert.equal(new Set(body.video.map((o) => o.id)).size, 12);
    const inputs = Object.fromEntries(body.video.map((o) => [o.id, o.inputs]));
    assert.equal(inputs['ltx'].end_image, true);
    assert.equal(inputs['wan-high'].end_image, false);
    assert.deepEqual(inputs['h3-ref'].reference_images, { min: 1, max: 2 });
    assert.equal(inputs['h3-ref'].start_image, false);
    assert.equal(inputs['blender'].scene, true);
    assert.deepEqual(body.video.filter((o) => o.default).map((o) => o.id), ['wan-high']);
    for (const o of body.video) assert.equal(!o.available, !!o.reason, o.id);
    assert.deepEqual(body.image_models.filter((x) => x.default).map((x) => x.kind), ['instruction']);
  } finally {
    m.stop();
  }
});

test('a picture drawn from a text alone is an image edit: 202, followed and deleted as one, with the size the model takes', async () => {
  const m = await start();
  try {
    const res = await m.json('POST', '/api/pictures', { prompt: 'a grey cat asleep', model: 'sdxl-juggernaut-xl-v9', seed: 7, width: 832, height: 480, client: 'dashboard-full' });
    assert.equal(res.status, 202);
    const made = await res.json();
    fits('/api/pictures', 'post', 202, made);
    assert.deepEqual([made.request.width, made.request.height, made.request.seed, made.client], [832, 512, 7, 'dashboard-full']);
    const done = await until(
      async () => (await (await m.json('GET', `/api/image-edits/${made.id}`)).json()),
      (e) => e.state === 'done',
      'reached done',
    );
    assert.equal(done.results.length, 1);
    assert.equal(done.results[0].seed, 7);
    assert.equal((await fetch(m.base + done.results[0].image)).headers.get('content-type'), 'image/png');
    assert.equal((await m.json('DELETE', `/api/image-edits/${made.id}`)).status, 204);
    const editing = await (await m.json('POST', '/api/pictures', { prompt: 'p', model: 'image-edit-flux-kontext-q4', width: 800, height: 450 })).json();
    assert.deepEqual([editing.request.width, editing.request.height], [800, 448]);
    const plain = await (await m.json('POST', '/api/pictures', { prompt: 'p' })).json();
    assert.equal(plain.request.model, 'image-edit-flux-kontext-q4');
    assert.deepEqual([plain.request.width, plain.request.height], [1024, 1024]);
  } finally {
    m.stop();
  }
});

test('a picture the model cannot draw is refused and creates nothing', async () => {
  const m = await start();
  try {
    const cases = [
      [{ prompt: '  ' }, 422, /blank/],
      [{ prompt: 'p', width: 512 }, 422, /width and height/],
      [{ prompt: 'p', strength: 0.5 }, 422, /strength/],
      [{ prompt: 'p', model: 'nope' }, 422, /unknown/],
      [{ prompt: 'p', model: 'image-edit-flux-kontext-q4', negative_prompt: 'x' }, 422, /negative prompt/],
      [{ prompt: 'p', model: 'sd-1-5', variants: 9 }, 422, /variants/],
      [{ prompt: 'p', model: 'image-edit-qwen-image-edit-q4' }, 503, /not installed/],
    ];
    for (const [request, status, text] of cases) {
      const res = await m.json('POST', '/api/pictures', request);
      assert.equal(res.status, status, JSON.stringify(request));
      assert.match((await res.json()).error.message, text);
    }
    assert.deepEqual(await (await m.json('GET', '/api/image-edits')).json(), []);
  } finally {
    m.stop();
  }
});
