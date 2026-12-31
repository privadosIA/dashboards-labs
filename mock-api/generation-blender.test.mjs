// The 3D scene in the single-call generation, simulated: the option `blender`, `blender.description` on `POST /api/generations`, the scene as an
// input a generation lists and serves, its reuse, and the writer and the preview with no project, with the contract's refusals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const specPath = process.env.SPEC ?? resolve(here, '../contract/openapi.yaml');

const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

async function start() {
  const port = await freePort();
  const child = spawn(process.execPath, [resolve(here, 'server.mjs'), '--port', String(port), '--spec', specPath, '--speed', '100'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => {
    child.stdout.on('data', (d) => /on http/.test(String(d)) && ok());
    child.on('exit', (c) => no(new Error(`the mock exited with ${c}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const send = (method, path, body) => fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = async (res) => ({ status: res.status, body: await res.json() });
  const make = (body) => send('POST', '/api/generations', { option: 'blender', duration: 5, client: 'dashboard-full', ...body }).then(json);
  return { send, json, make, stop: () => child.kill() };
}

test('the option blender is the last, never the default, and takes only a scene', async () => {
  const m = await start();
  try {
    const { video } = (await m.json(await m.send('GET', '/api/generation/options'))).body;
    const blender = video[video.length - 1];
    assert.equal(blender.id, 'blender');
    assert.equal(blender.engine, 'blender');
    assert.equal(blender.default, false);
    assert.equal(blender.available, true);
    assert.deepEqual(blender.inputs, { start_image: false, end_image: false, scene: true });
    assert.deepEqual(blender.duration, { min: 1, max: 30, default: 5 });
    assert.equal(blender.estimate, undefined);
  } finally {
    m.stop();
  }
});
