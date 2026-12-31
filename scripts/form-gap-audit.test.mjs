import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { FORM_PLAN, langKey, openInLanguage, repo, runSteps, screensOf } from './audit-screens.lib.mjs';
import { judgeGaps, pairGaps, parseArgs } from './form-gap-audit.mjs';

const box = (id, x, y, width = 200, height = 40) => ({ id, x, y, width, height });

test('measures the gap of a field to the one stacked under it', () => {
  const pairs = pairGaps([box('provider', 0, 0), box('model', 0, 49)]);
  assert.deepEqual(pairs, [{ a: 'provider', b: 'model', direction: 'below', gap: 9, measured: true, sameSpan: true }]);
});

test('measures fields side by side', () => {
  const pairs = pairGaps([box('a', 0, 0, 100), box('b', 116, 0, 100)]);
  assert.deepEqual(pairs, [{ a: 'a', b: 'b', direction: 'beside', gap: 16, measured: true, sameSpan: true }]);
});

test('takes only the nearest neighbour in each direction', () => {
  const pairs = pairGaps([box('a', 0, 0), box('b', 0, 56), box('c', 0, 112)]);
  assert.deepEqual(pairs.map((p) => `${p.a}>${p.b}:${p.gap}`).sort(), ['a>b:16', 'b>c:16']);
});

test('a row that wraps measures the row below against the column it shares', () => {
  // a b on the first row, c under a, d under b
  const pairs = pairGaps([box('a', 0, 0, 100), box('b', 116, 0, 100), box('c', 0, 56, 100), box('d', 116, 56, 100)]);
  const keys = pairs.map((p) => `${p.a}>${p.b}:${p.direction}:${p.gap}`).sort();
  assert.deepEqual(keys, ['a>b:beside:16', 'a>c:below:16', 'b>d:below:16', 'c>d:beside:16']);
});

test('a wide field under two narrow ones is measured against the nearest', () => {
  const pairs = pairGaps([box('a', 0, 0, 100), box('b', 116, 0, 100), box('wide', 0, 56, 216)]);
  assert.deepEqual(pairs.filter((p) => p.direction === 'below').map((p) => `${p.a}>${p.b}:${p.gap}`).sort(), ['a>wide:16', 'b>wide:16']);
});

test('one field has no pair', () => {
  assert.deepEqual(pairGaps([box('only', 0, 0)]), []);
  assert.deepEqual(pairGaps([]), []);
});

test('overlapping boxes give a negative gap', () => {
  const [pair] = pairGaps([box('a', 0, 0), box('b', 0, 30)]);
  assert.equal(pair.gap, -10);
});

test('a message counted in the box of its field moves the gap to the message', () => {
  // the field is 40 tall and its message ends at 62; the next one starts 16 below that
  const pairs = pairGaps([box('amount', 0, 0, 200, 62), box('next', 0, 78)]);
  assert.equal(pairs[0].gap, 16);
});

test('judges a gap below the field gap, naming both fields', () => {
  const problems = judgeGaps([{ a: 'provider', b: 'model', direction: 'below', gap: 9 }], 16);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /provider and model \(below\) are 9px apart: closer than the field gap of 16px/);
});

test('judges a gap more than a couple of pixels above the field gap as loose', () => {
  const problems = judgeGaps([{ a: 'a', b: 'b', direction: 'below', gap: 24 }], 16);
  assert.match(problems[0], /more than the field gap of 16px \(another margin adds to it\)/);
});

test('lets a gap equal to the field gap, or a pixel or two over, pass', () => {
  assert.deepEqual(judgeGaps([{ a: 'a', b: 'b', direction: 'below', gap: 16 }, { a: 'b', b: 'c', direction: 'beside', gap: 17.5 }], 16), []);
  assert.deepEqual(judgeGaps([{ a: 'a', b: 'b', direction: 'below', gap: 15.6 }], 16), []);
});

test('a wide field under two narrow ones is not in the same column as either', () => {
  const pairs = pairGaps([box('a', 0, 0, 100), box('b', 116, 0, 100), box('wide', 0, 56, 216)]);
  assert.deepEqual(pairs.filter((p) => p.direction === 'below').map((p) => p.sameSpan), [false, false]);
});

test('a block that is not a field stays between the fields and is not judged', () => {
  const rects = [box('a', 0, 0), { ...box('chips', 0, 40), kind: 'other' }, box('b', 0, 120)];
  const pairs = pairGaps(rects);
  // a is measured against the block, never against b across it
  assert.deepEqual(pairs.map((p) => `${p.a}>${p.b}:${p.measured}`).sort(), ['a>chips:false', 'chips>b:false']);
  assert.deepEqual(judgeGaps(pairs, 16), []);
});

test('a hole in the grid beside a field is not judged as a loose gap, a tight one still is', () => {
  const loose = [{ a: 'light', b: 'typeface', direction: 'below', gap: 53, measured: true, sameSpan: false }];
  assert.deepEqual(judgeGaps(loose, 16), []);
  const tight = [{ a: 'light', b: 'typeface', direction: 'below', gap: 4, measured: true, sameSpan: false }];
  assert.equal(judgeGaps(tight, 16).length, 1);
});

test('measures in both languages unless one is asked for, and can be told a single screen', () => {
  assert.deepEqual(parseArgs([]), { names: [], jsonOut: undefined, screen: undefined, langs: ['en', 'es'] });
  assert.deepEqual(parseArgs(['dashboard-full', '--screen', 'drawn-new', '--lang', 'es', '--json', 'out.json']), { names: ['dashboard-full'], jsonOut: 'out.json', screen: 'drawn-new', langs: ['es'] });
  assert.throws(() => parseArgs(['--lang', 'fr']), /--lang is one of/);
  assert.throws(() => parseArgs(['--screen']), /needs a value/);
});

test('reads from each dashboard the name it keeps the language under', () => {
  const dashboards = readdirSync(resolve(repo, 'apps')).filter((name) => existsSync(resolve(repo, 'apps', name, 'src/app/core/language.ts')));
  for (const name of new Set([...dashboards, ...Object.keys(FORM_PLAN)])) assert.match(langKey(name), /\.lang$/, name);
  assert.equal(langKey('dashboard-full'), 'mo.lang');
});

/** A page whose code reads the language from `appKey`, as a dashboard does when it starts. */
function fakePage(appKey) {
  const scripts = [];
  return {
    addInitScript: async (fn, arg) => scripts.push(() => fn(arg)),
    goto: async () => {
      const kept = new Map();
      class Storage {
        getItem(name) {
          return kept.get(name) ?? null;
        }
        setItem(name, value) {
          kept.set(name, value);
        }
      }
      Object.assign(globalThis, { Storage, window: {}, localStorage: new Storage() });
      for (const run of scripts) run();
      globalThis.localStorage.getItem(appKey);
    },
    waitForTimeout: async () => {},
    evaluate: async (fn, arg) => fn(arg),
  };
}

test('a screen whose code never reads the language saved is a failure, not a screen measured in the other one', async () => {
  const before = { Storage: globalThis.Storage, window: globalThis.window, localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: undefined });
  try {
    await openInLanguage(fakePage('mo.lang'), 'http://x/', { key: 'mo.lang', lang: 'es' });
    await assert.rejects(openInLanguage(fakePage('mo.lang'), 'http://x/', { key: 'dashboard-full.lang', lang: 'es' }), /did not read "dashboard-full.lang"/);
  } finally {
    globalThis.Storage = before.Storage;
    globalThis.window = before.window;
    if (before.localStorage) Object.defineProperty(globalThis, 'localStorage', before.localStorage);
    else delete globalThis.localStorage;
  }
});

test('a single screen leaves out the dashboards that do not have it, and an unknown one is said', () => {
  const plan = { a: { screens: [{ name: 'one' }, { name: 'two' }] }, b: { screens: [{ name: 'one' }] } };
  assert.deepEqual(screensOf(plan, ['a', 'b'], 'two'), [{ name: 'a', screens: [{ name: 'two' }] }]);
  assert.equal(screensOf(plan, ['a', 'b']).length, 2);
  assert.throws(() => screensOf(plan, ['a', 'b'], 'three'), /unknown screen three: one, two/);
});

test('a step that cannot be done is told, and a wait takes the time the step gives it', async () => {
  const waited = [];
  const page = (there) => ({
    locator: () => ({
      first: () => ({
        waitFor: async ({ timeout }) => {
          waited.push(timeout);
          if (!there) throw new Error('Timeout exceeded.\n  at the page');
        },
      }),
    }),
  });
  assert.equal(await runSteps(page(true), [{ waitFor: '.a', timeout: 40000 }, { waitFor: '.b' }]), undefined);
  assert.deepEqual(waited, [40000, 15000]);
  assert.equal(await runSteps(page(false), [{ waitFor: '.a' }]), 'Timeout exceeded.');
});
