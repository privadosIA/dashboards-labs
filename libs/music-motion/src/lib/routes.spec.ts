import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';

import { ANIMATION } from './animation/tokens';
import type { AnimationPort } from '@lab/animation-core';
import { MUSIC_MOTION_OPTIONS } from './core/options';
import { musicMotionRoutes } from './routes';
import { TicketService } from '@lab/server-connection';
import { provideLabForms } from '@lab/forms-kit';

function providers(port: Partial<AnimationPort>) {
  return [
    { provide: MUSIC_MOTION_OPTIONS, useValue: { lang: 'en', client: 'dashboard-full' } },
    { provide: ANIMATION, useValue: port as AnimationPort },
    { provide: TicketService, useValue: { withTicket: (u: string) => `${u}?ticket=T` } },
  ];
}

describe('musicMotionRoutes', () => {
  it('opens the songs at the root of the host and links from there to the pieces', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(musicMotionRoutes()), ...providers({ songs: () => new Subject(), pieces: () => of([]), piecesPage: () => of({ items: [], total: 0 }), songsPage: () => of({ items: [], total: 0 }), piecesCounts: () => of({ draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: 0 }) })] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/songs');
    await harness.navigateByUrl('/pieces');
    harness.detectChanges();
    const links = Array.from(harness.routeNativeElement!.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/songs');
    expect(links).toContain('/new');
  });

  it('works under a section of the host, and its links keep the section', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'animation', children: musicMotionRoutes({ base: '/animation' }) }]), ...providers({ songs: () => new Subject(), pieces: () => of([]), piecesPage: () => of({ items: [], total: 0 }), songsPage: () => of({ items: [], total: 0 }), piecesCounts: () => of({ draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: 0 }) })],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/animation/pieces');
    harness.detectChanges();
    const links = Array.from(harness.routeNativeElement!.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/animation/songs');
    expect(links).toContain('/animation/new');
  });

  it('opens the library, a new item of a kind and an item to change, each under the section of the host', async () => {
    const port = {
      libraryItems: () => of([]),
      libraryPage: () => of({ items: [], total: 0 }),
      songsPage: () => of({ items: [], total: 0 }),
      piecesCounts: () => of({ draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: 0 }),
      libraryItem: () => of({ version: 1, name: 'fox', description: '', source: 'user' as const, poses: ['idle'], expressions: ['happy'], width: 1, height: 1, anchor: { x: 0.5, y: 1 }, defaultPose: 'idle', defaultExpression: 'happy', drawings: { idle: '<svg/>' } }),
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'animation', children: musicMotionRoutes({ base: '/animation' }) }]), provideLabForms({ lang: 'en' }), ...providers(port)],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/animation/library');
    harness.detectChanges();
    expect(harness.routeNativeElement!.localName).toBe('app-library-page');
    const news = Array.from(harness.routeNativeElement!.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
    expect(news).toContain('/animation/library/character/new');
    expect(news).toContain('/animation/library/background/new');
    await harness.navigateByUrl('/animation/library/character/new');
    expect(harness.routeNativeElement!.localName).toBe('app-library-item-editor-page');
    await harness.navigateByUrl('/animation/library/character/fox');
    expect(harness.routeNativeElement!.localName).toBe('app-library-item-editor-page');
  });
});
