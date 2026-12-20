import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { closeAllWindows, openWindows } from '@lab/window-ui/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { BusyService } from '@lab/busy-ui';
import { provideServerConnection } from '@lab/server-connection';

import { signal } from '@angular/core';

import { App } from './app';
import { PhoneService } from './core/phone.service';
import { SimpleModeStore } from './core/simple-mode.store';

describe('App shell', () => {
  afterEach(() => {
    closeAllWindows();
  });

  it('has the Connection button, which opens the connection box', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideServerConnection({ lang: 'en' })] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="connection"]')!;
    button.click();
    expect(openWindows()).toHaveLength(1);
  });

  it('asks which model tasks can run and which providers they use, so the controls that cannot work are not offered', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideServerConnection({ lang: 'en' })] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(http.match('/api/models/availability')).toHaveLength(1);
    expect(http.match('/api/routing')).toHaveLength(1);
  });

  it('is one busy scope: a blocking job makes the navigation and the screen inert, and both are usable again when it ends', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideServerConnection({ lang: 'en' })] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const scope = el.querySelector('lab-busy-scope.busy-shell') as HTMLElement;
    const content = scope.querySelector(':scope > [data-testid="busy-content"]') as HTMLElement;
    expect(content.querySelector('mat-nav-list')).not.toBeNull();
    expect(content.querySelector('router-outlet')).not.toBeNull();
    expect(content.hasAttribute('inert')).toBe(false);
    const job = TestBed.inject(BusyService).start({ label: 'Working…' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(content.hasAttribute('inert')).toBe(true);
    job.end();
    fixture.detectChanges();
    expect(content.hasAttribute('inert')).toBe(false);
  });

  const NAV = [
    '/create',
    '/projects',
    '/runs',
    '/statistics',
    '/gallery',
    '/library',
    '/models',
    '/environment',
    '/api-docs',
    '/settings',
  ];
  const hrefsOf = (el: HTMLElement) => Array.from(el.querySelectorAll('mat-nav-list a')).map((a) => a.getAttribute('href'));


  it('shows only Create and Gallery in the simple version', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideServerConnection({ lang: 'en' })] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(SimpleModeStore).set(true);
    fixture.detectChanges();
    expect(hrefsOf(fixture.nativeElement as HTMLElement)).toEqual(['/create', '/gallery']);
  });

  describe('the current entry', () => {
    const routes = [
      { path: 'projects', children: [{ path: ':id/music', children: [] }] },
      { path: 'runs', children: [{ path: ':id', children: [] }] },
    ];
    async function current(url: string): Promise<string[]> {
      TestBed.configureTestingModule({ providers: [provideRouter(routes), provideServerConnection({ lang: 'en' })] });
      const fixture = TestBed.createComponent(App);
      await TestBed.inject(Router).navigateByUrl(url);
      fixture.detectChanges();
      return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-nav-list a[aria-current="page"]')).map((a) => a.getAttribute('href') ?? '');
    }

    it('is Projects on the projects list and on the page of a project, a music one included', async () => {
      for (const url of ['/projects', '/projects/p1/music']) {
        TestBed.resetTestingModule();
        expect(await current(url), url).toEqual(['/projects']);
      }
    });

    it('is Projects on the list of music projects too: it is the same list, with a mode shown on its own', async () => {
      expect(await current('/projects?mode=music')).toEqual(['/projects']);
    });

    it('is the area on its own addresses', async () => {
      expect(await current('/runs/r1')).toEqual(['/runs']);
    });

    it('marks the active entry with the indicator class too, not only aria-current', async () => {
      TestBed.configureTestingModule({ providers: [provideRouter(routes), provideServerConnection({ lang: 'en' })] });
      const fixture = TestBed.createComponent(App);
      await TestBed.inject(Router).navigateByUrl('/runs/r1');
      fixture.detectChanges();
      const active = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-nav-list a.rail__item--active')).map((a) => a.getAttribute('href'));
      expect(active).toEqual(['/runs']);
    });
  });
});

describe('App shell: the side navigation folds to icons', () => {
  async function open(phone = false) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideServerConnection({ lang: 'en' }), { provide: PhoneService, useValue: { phone: signal(phone) } }],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  const click = (el: HTMLElement, testid: string) => (el.querySelector(`[data-testid="${testid}"]`) as HTMLElement).click();
  const rail = (el: HTMLElement) => el.querySelector('mat-sidenav');

  beforeEach(() => localStorage.removeItem('lab-rail-open'));
  afterEach(() => localStorage.removeItem('lab-rail-open'));

  it('starts open, folds to a column of icons with the hamburger and opens again', async () => {
    const { fixture, el } = await open();
    expect(rail(el)?.classList).not.toContain('rail--collapsed');
    click(el, 'rail-collapse');
    fixture.detectChanges();
    expect(rail(el)?.classList).toContain('rail--collapsed');
    expect(rail(el)?.querySelectorAll('mat-icon').length).toBeGreaterThan(8);
    click(el, 'rail-expand');
    fixture.detectChanges();
    expect(rail(el)?.classList).not.toContain('rail--collapsed');
  });

  it('remembers the choice in this browser', async () => {
    const { fixture, el } = await open();
    click(el, 'rail-collapse');
    fixture.detectChanges();
    expect(localStorage.getItem('lab-rail-open')).toBe('0');
    TestBed.resetTestingModule();
    const again = await open();
    expect(rail(again.el)?.classList).toContain('rail--collapsed');
  });

  it('does not offer the fold-away button on a phone, which has its own drawer', async () => {
    const { el } = await open(true);
    expect(el.querySelector('[data-testid="rail-collapse"]')).toBeNull();
    expect(rail(el)?.classList).not.toContain('rail--collapsed');
  });
});

describe('App shell: section windows', () => {
  const routes = [
    { path: 'projects', children: [] },
    { path: 'runs', children: [] },
  ];

  async function openAt(url: string, phone = false) {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideServerConnection({ lang: 'en' }), { provide: PhoneService, useValue: { phone: signal(phone) } }],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  const frame = (el: HTMLElement) => ({
    header: el.querySelector('[data-testid="section-header"]') !== null,
    rail: el.querySelector('mat-sidenav, .rail') !== null,
    brand: el.querySelector('[data-testid="brand"]') !== null,
    topbar: el.querySelector('.topbar') !== null,
    tabBar: el.querySelector('app-tab-bar') !== null,
  });

  afterEach(() => {
    closeAllWindows();
  });


  it('draws the other areas with the side navigation and without the header', async () => {
    for (const url of ['/projects', '/runs']) {
      TestBed.resetTestingModule();
      const { el } = await openAt(url);
      expect(frame(el), url).toMatchObject({ header: false, rail: true, brand: true });
    }
  });



  it('keeps the side navigation and the drawer button of a phone outside the sections', async () => {
    const { el } = await openAt('/projects', true);
    expect(frame(el)).toMatchObject({ header: false, topbar: true });
  });


});

