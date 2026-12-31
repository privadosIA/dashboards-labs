import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { fakeConfirm } from '@lab/confirm-ui/testing';
import { of, throwError } from 'rxjs';

import { DrawnVideosApi } from '../drawn-videos.api';
import { DrawnPiece, DrawnQuery } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { DrawnVideosListComponent } from './list-page.component';

const video = (id: string, state: DrawnPiece['state']) => ({ id, look: 'diagram', title: id, state, fps: 30, created_at: '2026-12-20T10:00:00Z', estimate: { frames: 2700 } }) as unknown as DrawnPiece;

const written = signal(false);

describe('DrawnVideosListComponent', () => {
  let fixture: ComponentFixture<DrawnVideosListComponent>;
  let videos: DrawnPiece[];
  let yes: boolean;
  const api = {
    list: vi.fn((query: DrawnQuery) => of({ items: videos.slice(query.offset!, query.offset! + query.limit!), total: videos.length })),
    remove: vi.fn((id: string) => {
      videos = videos.filter((v) => v.id !== id);
      return of(undefined);
    }),
    picture: () => throwError(() => new Error('no picture here')),
    frameAddress: () => '/frame',
  };
  const q = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(sel);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };

  async function open() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: DrawnVideosApi, useValue: api },
        { provide: ConfirmService, useValue: fakeConfirm(() => yes).service },
        { provide: FilmLooksStore, useValue: { looks: signal([]), written, load: () => Promise.resolve() } },
      ],
    });
    fixture = TestBed.createComponent(DrawnVideosListComponent);
    fixture.detectChanges();
    await settle();
  }

  beforeEach(() => {
    videos = Array.from({ length: 12 }, (_, i) => video(`v${i}`, 'done'));
    yes = true;
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('asks the server for drawn videos alone, a page at a time', async () => {
    await open();
    expect(api.list.mock.calls[0][0]).toMatchObject({ look: 'any', limit: 10, offset: 0 });
    expect(q('[data-testid="video-v0"]')!.textContent).toContain('1:30');
    expect(q('[data-testid="video-v11"]')).toBeNull();
    // the card is a link, not text in a sentence: without this mark its title is underlined
    expect(q('[data-testid="video-v0"] a')!.classList).toContain('lab-plain-link');
  });

  it('leads to the movements of the person only with a server that makes them', async () => {
    const link = () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid="my-moves"]');
    await open();
    expect(link()).toBeNull();
    written.set(true);
    fixture.detectChanges();
    expect(link()!.getAttribute('href')).toBe('/drawn-videos/moves');
    written.set(false);
  });

  it('deletes only after confirming', async () => {
    yes = false;
    await open();
    q('[data-testid="video-v0"] [data-testid="delete"]')!.click();
    await settle();
    expect(api.remove).not.toHaveBeenCalled();
    yes = true;
    q('[data-testid="video-v0"] [data-testid="delete"]')!.click();
    await settle();
    expect(api.remove).toHaveBeenCalledWith('v0');
    expect(q('[data-testid="video-v0"]')).toBeNull();
  });

  it('shows why the server did not delete one', async () => {
    api.remove.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { error: { message: 'stop it first' } } })));
    await open();
    q('[data-testid="video-v0"] [data-testid="delete"]')!.click();
    await settle();
    expect(q('[data-testid="delete-problem"]')!.textContent).toContain('stop it first');
  });

  it('says which videos are vertical or an excerpt, and shows the vertical ones whole', async () => {
    videos = [
      video('wide', 'done'),
      { ...video('tall', 'done'), width: 1080, height: 1920, version_of: { id: 'wide', from: 32.25, to: 63.3 } } as DrawnPiece,
    ];
    await open();
    expect(q('[data-testid="video-wide"] [data-testid="chip-vertical"]')).toBeNull();
    expect(q('[data-testid="video-wide"] app-drawn-picture')!.classList).not.toContain('upright');
    expect(q('[data-testid="video-tall"] [data-testid="chip-vertical"]')!.textContent).toContain('Vertical');
    expect(q('[data-testid="video-tall"] [data-testid="chip-excerpt"]')!.textContent).toContain('0:31');
    expect(q('[data-testid="video-tall"] app-drawn-picture')!.classList).toContain('upright');
  });

  it('marks as an excerpt what was made again from one, which was not cut itself', async () => {
    videos = [{ ...video('again', 'done'), width: 1920, height: 1080, version_of: { id: 'part' }, excerpt: { from: 32.25, to: 56.26 } } as DrawnPiece];
    await open();
    expect(q('[data-testid="video-again"] [data-testid="chip-excerpt"]')!.textContent).toContain('0:24');
  });
});
