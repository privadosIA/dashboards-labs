#!/usr/bin/env node
// Opens the API page of a dashboard in a browser and checks that the whole list of operations is drawn: with every category open, at 2, 30, 60 and 95 %
// of the scroll there are operations in view, the last operation of the contract can be opened, and the page itself has no scroll of its own (the box
// of Swagger UI is the one scroll, on a phone as well), and nothing goes out sideways. Swagger UI keeps only the rows in view from 150 on, and if it cannot find the box that scrolls
// the rest of the list stays blank: that is what this guards against.
//
//   node scripts/api-docs-scroll.mjs <url of the API page> [--widths 1440,600,390]
//   node scripts/api-docs-scroll.mjs http://localhost:4300/api-docs
//   node scripts/api-docs-scroll.mjs https://demo.xuxo.net/api-docs
import { chromium } from '@playwright/test';

const argv = process.argv.slice(2);
const url = argv.find((a) => /^https?:/.test(a));
if (!url) {
  console.error('usage: node scripts/api-docs-scroll.mjs <url of the API page> [--widths 1440,600,390]');
  process.exit(2);
}
const widths = (argv.includes('--widths') ? argv[argv.indexOf('--widths') + 1] : '1440,600,390').split(',').map(Number);
// The open demo opens its API page on a phone (under 600 px) and in the simple version, which is where a window is 390 px wide and starts in it; the full
// dashboard does not (NEVER_ON_PHONE in simple-mode.store.ts sends a phone to Create), so against the full only widths from 600 up can open it, and a narrower
// one reports that the page did not open. A window under 600 px is left in the simple version, as a phone starts; the others are put in the advanced one.
const PERCENTS = [2, 30, 60, 95];

let failed = 0;
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failed++;
};

const browser = await chromium.launch();
try {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (width >= 600) await page.addInitScript(() => localStorage.setItem('mo.simple', 'advanced')); // from 600 up the visitor has chosen the advanced version; under it, the simple one is what a phone starts in
    await page.goto(url);
    // a dev server hands /api-docs to the API proxy (it starts with /api): then the page is reached from inside the app, as a click on its menu would
    if (!(await page.waitForSelector('app-swagger-host', { timeout: 8000 }).catch(() => null))) {
      const target = new URL(url);
      await page.goto(target.origin + '/');
      await page.waitForSelector('mat-sidenav-content', { timeout: 30000 });
      await page.evaluate((path) => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate')); }, target.pathname);
    }
    const tag = `${width}px`;
    const shown = await page
      .waitForFunction(() => document.querySelector('app-swagger-host')?.shadowRoot?.querySelector('.opblock-tag'), null, { timeout: 60000 })
      .then(() => true, () => false);
    check(shown, `${tag}: the API page opens${shown ? '' : ` (it ended at ${new URL(page.url()).pathname})`}`);
    if (!shown) {
      await page.close();
      continue;
    }

    // every category open (Swagger UI redraws after each click, so ask again until none is shut)
    for (let round = 0; round < 12; round++) {
      const shut = await page.evaluate(() => {
        const root = document.querySelector('app-swagger-host').shadowRoot;
        // a category header says whether it is open; with a long list Swagger UI draws them as a flat row each
        const shut = [...root.querySelectorAll('.opblock-tag[data-is-open="false"]')];
        shut.forEach((h) => h.click());
        return shut.length;
      });
      if (!shut) break;
      await page.waitForTimeout(250);
    }
    const info = await page.evaluate(() => {
      const root = document.querySelector('app-swagger-host').shadowRoot;
      const box = root.querySelector('.scroll');
      const area = document.querySelector('mat-sidenav-content');
      return {
        sections: root.querySelectorAll('.opblock-tag').length,
        shut: root.querySelectorAll('.opblock-tag[data-is-open="false"]').length,
        scrollHeight: box.scrollHeight, clientHeight: box.clientHeight,
        sideways: [
          ['the page', document.documentElement.scrollWidth - innerWidth],
          ['the content area', area ? area.scrollWidth - area.clientWidth : 0],
          ['the box of Swagger UI', box.scrollWidth - box.clientWidth],
        ].filter(([, over]) => over > 1).map(([name, over]) => `${name} by ${over} px`),
        pageOverflow: area ? area.scrollHeight - area.clientHeight : document.documentElement.scrollHeight - innerHeight,
      };
    });
    check(info.shut === 0, `${tag}: every category drawn is open (${info.sections} in view at the top)`);
    check(info.scrollHeight > info.clientHeight * 4, `${tag}: the box scrolls (${info.scrollHeight} px of list in a box of ${info.clientHeight})`);
    check(info.sideways.length === 0, `${tag}: nothing goes out sideways${info.sideways.length ? ` (${info.sideways.join(', ')})` : ''}`);
    check(info.pageOverflow <= 2, `${tag}: the page has no scroll of its own (it overflows by ${info.pageOverflow} px)`);

    for (const percent of PERCENTS) {
      await page.evaluate((p) => {
        const box = document.querySelector('app-swagger-host').shadowRoot.querySelector('.scroll');
        box.scrollTop = Math.round(((box.scrollHeight - box.clientHeight) * p) / 100);
      }, percent);
      await page.waitForTimeout(500);
      const seen = await page.evaluate(() => {
        const box = document.querySelector('app-swagger-host').shadowRoot.querySelector('.scroll');
        const frame = box.getBoundingClientRect();
        // the list ends with the Schemas section, which is rows of its own: at the very end the view holds those, not operations
        return [...box.querySelectorAll('.opblock-summary, .model-container')].filter((s) => {
          const r = s.getBoundingClientRect();
          return r.height > 0 && r.bottom > frame.top + 4 && r.top < frame.bottom - 4 && (s.textContent || '').trim().length > 3;
        }).length;
      });
      check(seen > 0, `${tag}: at ${percent} % of the scroll ${seen} rows (operations or schemas) are in view`);
    }

    // walking the whole list, every operation and every category of the contract is drawn at some point (nothing is left blank)
    const walked = await page.evaluate(async () => {
      const doc = await (await fetch('/api/openapi.json')).json();
      const wanted = new Set(Object.keys(doc.paths));
      const tags = new Set(Object.values(doc.paths).flatMap((p) => Object.values(p).flatMap((o) => o?.tags ?? [])));
      const root = document.querySelector('app-swagger-host').shadowRoot;
      const box = root.querySelector('.scroll');
      const paths = new Set(), seenTags = new Set();
      box.scrollTop = 0;
      for (let at = 0; at <= box.scrollHeight + box.clientHeight; at += Math.max(100, box.clientHeight / 2)) {
        box.scrollTop = at;
        await new Promise((r) => setTimeout(r, 120));
        root.querySelectorAll('.opblock-summary-path').forEach((e) => paths.add(e.getAttribute('data-path')));
        root.querySelectorAll('.opblock-tag').forEach((e) => seenTags.add(e.getAttribute('data-tag')));
      }
      return { paths: [...wanted].filter((p) => !paths.has(p)), tags: [...tags].filter((t) => !seenTags.has(t)), total: wanted.size, tagTotal: tags.size };
    });
    check(walked.paths.length === 0 && walked.tags.length === 0, `${tag}: walking the list draws all ${walked.total} paths and ${walked.tagTotal} categories${walked.paths.length ? ` (missing paths: ${walked.paths.slice(0, 3)})` : ''}${walked.tags.length ? ` (missing categories: ${walked.tags.slice(0, 3)})` : ''}`);

    // the last operation of the contract opens
    const opened = await page.evaluate(async () => {
      const doc = await (await fetch('/api/openapi.json')).json();
      const methods = ['get', 'post', 'put', 'patch', 'delete'];
      const paths = Object.keys(doc.paths);
      const path = paths[paths.length - 1];
      const method = methods.filter((m) => doc.paths[path][m]).pop();
      const root = document.querySelector('app-swagger-host').shadowRoot;
      const box = root.querySelector('.scroll');
      box.scrollTop = box.scrollHeight;
      await new Promise((r) => setTimeout(r, 600));
      const block = [...root.querySelectorAll(`.opblock-${method}`)].find((b) => b.querySelector('.opblock-summary-path')?.getAttribute('data-path') === path);
      if (!block) return { path, method, found: false };
      block.scrollIntoView({ block: 'center' });
      await new Promise((r) => setTimeout(r, 300));
      block.querySelector('.opblock-summary-control')?.click();
      await new Promise((r) => setTimeout(r, 500));
      return { path, method, found: true, open: block.classList.contains('is-open'), tryIt: !!block.querySelector('.try-out__btn') };
    });
    check(opened.found && opened.open && opened.tryIt, `${tag}: the last operation of the contract (${opened.method?.toUpperCase()} ${opened.path}) opens`);
    check(errors.length === 0, `${tag}: no error in the page${errors.length ? ` (${errors[0]})` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
