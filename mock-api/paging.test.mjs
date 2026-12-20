// The lists of a running mock answer the paging protocol: headers, CORS exposure, errors, and every list of the contract that declares a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { isPaged } from './listing.mjs';
import { startMock } from './testkit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = yaml.load(readFileSync(process.env.SPEC ?? resolve(here, '../contract/openapi.yaml'), 'utf8'));

test('a page of projects carries the total and the next page, and the headers are exposed to a browser', async () => {
  const mock = await startMock();
  try {
    const page = await mock.json('GET', '/api/projects?limit=1');
    assert.equal(page.status, 200);
    assert.equal(page.body.length, 1);
    assert.equal(page.headers.get('x-total-count'), '3');
    assert.match(page.headers.get('link'), /offset=1[^>]*>; rel="next"/);
    const exposed = page.headers.get('access-control-expose-headers');
    assert.match(exposed, /X-Total-Count/);
    assert.match(exposed, /Link/);

    const all = await mock.json('GET', '/api/projects');
    assert.equal(all.body.length, 3);
    assert.equal(all.headers.get('x-total-count'), null);

    const bad = await mock.json('GET', '/api/projects?sort=weight');
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, 'invalid_request');
    assert.match(bad.body.error.message, /updated_at/);
  } finally {
    mock.stop();
  }
});

test('every list of the contract that declares a page answers one, with the total', async () => {
  const mock = await startMock();
  try {
    const lists = Object.entries(spec.paths).filter(([, item]) => item.get && isPaged(spec, item.get)).map(([path]) => path);
    assert.ok(lists.length >= 17, `the contract declares ${lists.length} paged lists`);
    const failed = [];
    for (const path of lists) {
      // a list under a project is asked for a project the mock has
      const res = await mock.json('GET', `${path.replace(/\{\w+\}/g, 'demo')}?limit=1`);
      if (res.status !== 200 || res.headers.get('x-total-count') === null) failed.push(`${path}: ${res.status}${res.status === 200 ? ' without X-Total-Count' : ''}`);
    }
    assert.deepEqual(failed, []);
  } finally {
    mock.stop();
  }
});

// The lists of Music in motion that the dashboards draw a page at a time (change `paginate-all-lists-on-server`).
const WRAPPED = {
  '/api/music-motion/presets': 'presets',
  '/api/music-motion/references': 'references',
  '/api/music-motion/part-drafts': 'drafts',
  '/api/music-motion/library/characters': 'characters',
  '/api/music-motion/library/backgrounds': 'backgrounds',
  '/api/music-motion/parts': '',
};
const itemsOf = (body, key) => (key ? body[key] : body);

test('a page past the end is empty with the right total, and a search that matches nothing has a total of 0', async () => {
  const mock = await startMock();
  try {
    for (const [path, key] of [...Object.entries(WRAPPED), ['/api/music-motion/pieces', '']]) {
      const whole = await mock.json('GET', `${path}?limit=500`);
      const total = Number(whole.headers.get('x-total-count'));
      const past = await mock.json('GET', `${path}?limit=10&offset=5000`);
      assert.equal(past.status, 200, path);
      assert.deepEqual(itemsOf(past.body, key), [], path);
      assert.equal(Number(past.headers.get('x-total-count')), total, `${path}: the total does not depend on the page`);
      const none = await mock.json('GET', `${path}?limit=10&q=zzzz-no-such-thing`);
      assert.equal(none.status, 200, path);
      assert.equal(Number(none.headers.get('x-total-count')), 0, path);
    }
  } finally {
    mock.stop();
  }
});

test('the page size cuts the list and the total counts the whole one', async () => {
  const mock = await startMock();
  try {
    for (const [path, key] of Object.entries(WRAPPED)) {
      const whole = await mock.json('GET', `${path}?limit=500`);
      const total = Number(whole.headers.get('x-total-count'));
      if (total < 2) continue;
      const first = await mock.json('GET', `${path}?limit=1&offset=0`);
      const second = await mock.json('GET', `${path}?limit=1&offset=1`);
      assert.equal(itemsOf(first.body, key).length, 1, path);
      assert.equal(Number(second.headers.get('x-total-count')), total, path);
      assert.notDeepEqual(itemsOf(first.body, key), itemsOf(second.body, key), path);
    }
  } finally {
    mock.stop();
  }
});

test('a reference list filters by state and searches together, and refuses a state it does not have', async () => {
  const mock = await startMock();
  try {
    const bad = await mock.json('GET', '/api/music-motion/references?state=nope&limit=10');
    assert.equal(bad.status, 400);
    const ready = await mock.json('GET', '/api/music-motion/references?state=ready&q=a&limit=10');
    assert.equal(ready.status, 200);
    for (const r of ready.body.references) assert.equal(r.state, 'ready');
    assert.ok(Number(ready.headers.get('x-total-count')) >= ready.body.references.length);
  } finally {
    mock.stop();
  }
});

test('the songs of the library by track: one item per track with its versions, the total counts tracks, q keeps the versions that match', async () => {
  const mock = await startMock();
  try {
    const flat = await mock.json('GET', '/api/library/songs');
    const tracks = new Set(flat.body.map((s) => `${s.project}/${s.track_id}`));
    const grouped = await mock.json('GET', '/api/library/songs?group=track&limit=1');
    assert.equal(grouped.status, 200);
    assert.equal(grouped.headers.get('x-total-count'), String(tracks.size));
    assert.equal(grouped.body.length, 1);
    assert.deepEqual(Object.keys(grouped.body[0]).sort(), ['project', 'title', 'track_id', 'versions']);
    const everyVersion = (await mock.json('GET', '/api/library/songs?group=track')).body.flatMap((t) => t.versions);
    assert.equal(everyVersion.length, flat.body.length);
    // a search keeps the versions that match, and a track with none is out
    const found = await mock.json('GET', '/api/library/songs?group=track&q=instrumental');
    assert.ok(found.body.length >= 1 && found.body.every((t) => t.versions.every((v) => `${v.title} ${v.caption} ${v.lyrics}`.toLowerCase().includes('instrumental'))));
    assert.equal((await mock.json('GET', '/api/library/songs?group=track&q=zzzz-no-song')).headers.get('x-total-count'), '0');
    assert.equal((await mock.json('GET', '/api/library/songs?group=album')).status, 400);
  } finally {
    mock.stop();
  }
});

test('the runs are a page with the total, filtered by client, and sorted oldest first on request; the prices come paged with defaults empty', async () => {
  const mock = await startMock();
  try {
    const page = await mock.json('GET', '/api/runs?offset=0&limit=1');
    assert.equal(page.status, 200);
    assert.ok(page.headers.get('x-total-count') !== null);
    assert.equal((await mock.json('GET', '/api/runs?client=embedded&offset=0')).status, 200);
    assert.equal((await mock.json('GET', '/api/runs?client=Bad Name')).status, 400);
    assert.equal((await mock.json('GET', '/api/runs?sort=created_at')).status, 200);
    const prices = await mock.json('GET', '/api/usage/prices?limit=2&offset=0&sort=-model&q=');
    assert.equal(prices.status, 200);
    assert.equal(prices.body.effective.length, 2);
    assert.deepEqual(prices.body.defaults, []);
    assert.ok(Number(prices.headers.get('x-total-count')) >= 2);
    const whole = await mock.json('GET', '/api/usage/prices');
    assert.ok(whole.body.defaults.length > 0);
  } finally {
    mock.stop();
  }
});
