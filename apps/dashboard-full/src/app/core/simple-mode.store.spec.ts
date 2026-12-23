import { TestBed } from '@angular/core/testing';

import { fakeStorage } from './storage-fake';
import { SimpleModeStore, allowedInSimple, allowedOnScreen } from './simple-mode.store';

function matchMedia(narrow: boolean): void {
  vi.stubGlobal('matchMedia', () => ({ matches: narrow, addEventListener: () => undefined }));
}

describe('SimpleModeStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    TestBed.resetTestingModule();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts simple on a narrow screen and advanced on a wide one', () => {
    matchMedia(true);
    expect(TestBed.inject(SimpleModeStore).simple()).toBe(true);
    TestBed.resetTestingModule();
    matchMedia(false);
    expect(TestBed.inject(SimpleModeStore).simple()).toBe(false);
  });

  it('remembers what the user chose over the default', () => {
    matchMedia(true);
    TestBed.inject(SimpleModeStore).set(false);
    TestBed.resetTestingModule();
    expect(TestBed.inject(SimpleModeStore).simple()).toBe(false);
  });

  it('lets only Create and Gallery through', () => {
    expect(allowedInSimple('/create')).toBe(true);
    expect(allowedInSimple('/gallery?project=x')).toBe(true);
    expect(allowedInSimple('/projects')).toBe(false);
    expect(allowedInSimple('/runs/3')).toBe(false);
  });
});

describe('allowedOnScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps every section of the settings away from a phone, and lets a wider screen have them', () => {
    const urls = ['/settings', '/settings/assistant', '/settings/costs', '/settings/music', '/settings/data', '/settings/system', '/settings/music?x=1'];
    matchMedia(true);
    for (const url of urls) expect(allowedOnScreen(url), url).toBe(false);
    matchMedia(false);
    for (const url of urls) expect(allowedOnScreen(url), url).toBe(true);
  });
});

describe('the API reference in the open demo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is open on a phone and in the simple version, and in the full dashboard it is neither', () => {
    matchMedia(true);
    expect(allowedOnScreen('/api-docs', true)).toBe(true);
    expect(allowedInSimple('/api-docs', true)).toBe(true);
    expect(allowedOnScreen('/api-docs', false)).toBe(false);
    expect(allowedInSimple('/api-docs', false)).toBe(false);
    // the rest of what a phone never opens stays shut, in the demo too
    for (const url of ['/settings', '/installation']) expect(allowedOnScreen(url, true), url).toBe(false);
    expect(allowedInSimple('/projects', true)).toBe(false);
  });
});
