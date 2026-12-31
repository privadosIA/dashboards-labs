// What the audits of the panel share: the screens to open (`PLAN`), starting the dev servers and the mock, and a
// loop that opens every screen in a real browser, in both colour schemes, and hands the page to a function. `a11y-audit.mjs` and
// `form-gap-audit.mjs` are written on it. Needs a Chromium for Playwright (E2E_CHANNEL=chrome uses the installed Chrome).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

// AUDIT_REPO points the audits at another checkout of the workspace (a worktree of an older commit, to compare before and after).
export const repo = process.env.AUDIT_REPO ? resolve(process.env.AUDIT_REPO) : resolve(dirname(fileURLToPath(import.meta.url)), '..');


/** What to open: a path and, where the screen needs something done first, the steps (clicks by selector). */
export const PLAN = {
  // `/api-docs` is left out: under the dev server's `/api` proxy that address is answered by the mock, not by the panel
  'dashboard-full': { screens: screensAt(['/projects', '/runs', '/statistics', '/gallery', '/library', '/models', '/environment', '/settings/assistant', '/settings/costs', '/settings/music', '/settings/data', '/settings/system']), mock: true },
};

/** A screen for each path, named after it. */
function screensAt(paths) {
  return paths.map((p) => ({ name: p.slice(1).replace(/\//g, '-'), path: p }));
}

// The drawn videos: the list, the page that makes one, a video ready, one being made and one that failed, and the panel of a scene.
const DRAWN = '/drawn-videos';
const READY = `${DRAWN}/api-mm-drawn-miniature`;
const WRITE_GESTURE = [
  { wait: 1200 },
  { click: '[data-testid="scene-1"] [data-testid="change"]' },
  { wait: 900 },
  { click: '[data-testid="write-movement"]' },
  { fill: ['[data-testid="gesture-say"]', 'Anda cojeando y se para a mirar atrás'] },
  { click: '[data-testid="gesture-send"]' },
  // the mock takes 32 s to draw the three attempts; waiting for the last one leaves nothing running for the next look at the screen
  { waitFor: '[data-testid="attempt-3"] [data-testid="gesture-video"]', timeout: 60000 },
  { click: '[data-testid="attempt-1"] [data-testid="gesture-video"]' },
  { click: '[data-testid="keep-attempt"]' },
  { wait: 600 },
];
PLAN['dashboard-full'].screens.push(
  { name: 'drawn-videos', path: DRAWN, steps: [{ wait: 900 }] },
  { name: 'drawn-new', path: `${DRAWN}/new`, steps: [{ wait: 900 }] },
  { name: 'drawn-video', path: READY, steps: [{ wait: 1500 }] },
  { name: 'drawn-making', path: `${DRAWN}/api-mm-drawn-making`, steps: [{ wait: 1500 }] },
  { name: 'drawn-failed', path: `${DRAWN}/api-mm-drawn-failed`, steps: [{ wait: 1500 }] },
  { name: 'drawn-scene', path: READY, steps: [{ wait: 1200 }, { click: '[data-testid="scene-1"] [data-testid="change"]' }, { wait: 900 }] },
  { name: 'drawn-letter', path: READY, steps: [{ wait: 1200 }, { click: '[data-testid="open-letter"]' }, { wait: 900 }] },
  { name: 'drawn-excerpt', path: READY, steps: [{ wait: 1200 }, { click: '[data-testid="another-version"]' }, { click: '[data-testid="version-excerpt"]' }, { wait: 900 }] },
  { name: 'drawn-moves', path: `${DRAWN}/moves`, steps: [{ wait: 1200 }] },
  // a movement being written: its attempts, and the name of the one kept
  { name: 'drawn-gesture', path: READY, steps: WRITE_GESTURE },
);

/**
 * The screens with a form drawn by `@core/dynamic-forms`. Kept apart from `PLAN` so that what the accessibility audit covers does not change with it.
 * One whose forms have no two fields one beside or under the other (they are separated by slot components, or there is one field) says so in
 * `noPairs` with the reason: the audit then does not fail it for having nothing to measure, and measures it all the same if a pair turns up.
 */
export const FORM_PLAN = {
  'dashboard-full': {
    mock: true,
    screens: [
      // the Details dialog of a project: three fields one under the other
      { name: 'project-details', path: '/projects', steps: [{ click: '[data-testid="details-demo"]' }, { wait: 700 }] },
      // a scene of a drawn video being changed: the choices of its look, one under the other
      { name: 'drawn-scene', path: '/drawn-videos/api-mm-drawn-miniature', steps: [{ wait: 1200 }, { click: '[data-testid="scene-1"] [data-testid="change"]' }, { wait: 900 }] },
      // the letter of the whole video, and a new one with its direction and its switch
      { name: 'drawn-letter', path: '/drawn-videos/api-mm-drawn-miniature', steps: [{ wait: 1200 }, { click: '[data-testid="open-letter"]' }, { wait: 900 }] },
      { name: 'drawn-excerpt', path: '/drawn-videos/api-mm-drawn-miniature', steps: [{ wait: 1200 }, { click: '[data-testid="another-version"]' }, { click: '[data-testid="version-excerpt"]' }, { wait: 900 }] },
      { name: 'drawn-new', path: '/drawn-videos/new', steps: [{ wait: 900 }] },
      { name: 'drawn-gesture', path: '/drawn-videos/api-mm-drawn-miniature', steps: WRITE_GESTURE },
      { name: 'drawn-move-rename', path: '/drawn-videos/moves', steps: [{ wait: 1200 }, { click: '[data-testid="rename"]' }, { wait: 600 }] },
      // the colour of a client label: one field, so nothing to measure between fields, but it must open and draw without errors
      { name: 'client-color', path: '/projects', steps: [{ click: '[data-testid="client-chip-menu-embedded"]' }, { wait: 300 }, { click: '[data-testid="client-color-change"]' }, { wait: 700 }] },
      // the entries of a project of 3D models: id, text, engine, detail, variants, seed and the adult mark
      { name: 'model-entry', path: '/projects/demo-modelos/models3d', steps: [{ wait: 900 }] },
    ],
  },
};

const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/**
 * The name under which a dashboard keeps the chosen language in `localStorage`, read from its own code: they do not all use the same one,
 * and with the wrong name every screen is drawn in the default language. It throws when the code does not say it, rather than guess.
 */
export function langKey(dashboard, root = repo) {
  const file = resolve(root, 'apps', dashboard, 'src/app/core/language.ts');
  const found = /const (?:LANG_)?KEY = '([^']+)'/.exec(readFileSync(file, 'utf8'));
  if (!found) throw new Error(`${file} does not say the name the language is kept under`);
  return found[1];
}

/** Runs in the page before its code: saves the language and notes the names the page reads, so that one it never looked at is noticed. */
function chooseInPage({ key, lang }) {
  try {
    const read = Storage.prototype.getItem;
    window.__read = [];
    Storage.prototype.getItem = function (name) {
      window.__read.push(name);
      return read.call(this, name);
    };
    localStorage.setItem(key, lang);
  } catch {
    /* a frame without storage */
  }
}

/** Opens `url` in `page` in the language `lang`, saved under `key`, and fails when the page did not read it: it would be in another language. */
export async function openInLanguage(page, url, { key, lang, wait = 1800 }) {
  await page.addInitScript(chooseInPage, { key, lang });
  await page.goto(url);
  await page.waitForTimeout(wait);
  if (!(await page.evaluate((name) => window.__read?.includes(name) === true, key))) {
    throw new Error(`${url} did not read "${key}": the screen was not opened in "${lang}"`);
  }
}

/** The screens to open on each of `names`, only the one called `screen` when it is given: a dashboard without it is left out. */
export function screensOf(plan, names, screen) {
  const chosen = names.map((name) => ({ name, screens: plan[name].screens.filter((s) => !screen || s.name === screen) })).filter((d) => d.screens.length);
  if (screen && !chosen.length) throw new Error(`unknown screen ${screen}: ${[...new Set(names.flatMap((n) => plan[n].screens.map((s) => s.name)))].join(', ')}`);
  return chosen;
}

export async function up(url, timeout = 150) {
  // A dev server may listen only on the IPv6 loopback (`ng serve` does on some machines): the browser reaches it through `localhost`, but Node's
  // `fetch` may try only the IPv4 one and be refused. So `localhost` is tried as itself and as `[::1]`.
  const candidates = url.includes('//localhost') ? [url, url.replace('//localhost', '//[::1]')] : [url];
  for (let i = 0; i < timeout; i++) {
    for (const candidate of candidates) {
      try {
        if ((await fetch(candidate)).ok) return true;
      } catch {
        /* not up yet */
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

export async function runStep(page, step) {
  // `optional`: a step that may have nothing to act on (the screen is already past it from an earlier scheme): it is tried for a moment and skipped.
  if (step.optional) {
    try {
      await runStep(page, { ...step, optional: false, timeout: 2000 });
    } catch {
      /* nothing to do here */
    }
    return;
  }
  if (step.click) await page.locator(step.click).first().click({ timeout: step.timeout });
  else if (step.fill) await page.locator(step.fill[0]).first().fill(step.fill[1], { timeout: step.timeout });
  // a file put in a file input, by its path from the root of the workspace
  else if (step.upload) await page.locator(step.upload[0]).first().setInputFiles(resolve(repo, step.upload[1]), { timeout: step.timeout });
  else if (step.waitFor) await page.locator(step.waitFor).first().waitFor({ timeout: step.timeout ?? 15000 });
  else if (step.wait) await page.waitForTimeout(step.wait);
  // something the screen has no control for, run in the page
  else if (step.evaluate) await page.evaluate(step.evaluate);
}

/** Does what a screen needs before it is looked at; the reason of the step that could not be done, or nothing. */
export async function runSteps(page, steps = []) {
  try {
    for (const step of steps) await runStep(page, step);
  } catch (e) {
    return e.message.split('\n')[0];
  }
}

/**
 * Opens every screen of the dashboards in `names` (all of them by default) in each colour scheme and calls
 * `onScreen({ dashboard, screen, scheme, lang, page, base, broken })` with the page ready (`broken` says why a step could not be done) (`options.plan` says which screens, `PLAN` unless given; `options.screen` only
 * the one of that name; `options.langs` the languages, English unless given). Starts the mock when a dashboard needs it and a dev server for each
 * dashboard in turn, and stops them all at the end.
 */
export async function auditScreens(names, onScreen, { schemes = ['light', 'dark'], langs = ['en'], plan = PLAN, screen: only } = {}) {
  const asked = names.length ? names : Object.keys(plan);
  for (const n of asked) if (!plan[n]) throw new Error(`unknown dashboard ${n}: ${Object.keys(plan).join(', ')}`);
  const dashboards = screensOf(plan, asked, only);

  const children = [];
  const stop = () => children.forEach((c) => c.kill());
  process.on('exit', stop);
  let browser;
  try {
    if (dashboards.some((d) => plan[d.name].mock)) {
      const mock = spawn(process.execPath, ['mock-api/server.mjs'], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
      children.push(mock);
      if (!(await up('http://127.0.0.1:4667/api/health', 30))) throw new Error('the mock did not start on :4667');
    }
    // a fake microphone that is allowed without asking, so that a screen that records can be tried
    const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
    browser = await chromium.launch(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL, args } : { args });
    for (const { name, screens } of dashboards) {
      const key = langKey(name);
      const port = await freePort();
      const child = spawn(resolve(repo, 'node_modules/.bin/ng'), ['serve', name, '--port', String(port)], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
      children.push(child);
      const base = `http://localhost:${port}`;
      if (!(await up(base))) throw new Error(`${name} did not start`);
      for (const lang of langs) {
        for (const scheme of schemes) {
          for (const screen of screens) {
            const context = await browser.newContext({ viewport: { width: 1400, height: 1800 }, colorScheme: scheme });
            const page = await context.newPage();
            await openInLanguage(page, base + screen.path, { key, lang });
            const broken = await runSteps(page, screen.steps);
            if (broken) console.error(`${name}/${screen.name} (${lang}, ${scheme}): the steps failed: ${broken}`);
            await onScreen({ dashboard: name, screen: screen.name, scheme, lang, page, base, broken });
            await context.close();
          }
        }
      }
      child.kill();
    }
  } finally {
    if (browser) await browser.close();
    stop();
  }
}
