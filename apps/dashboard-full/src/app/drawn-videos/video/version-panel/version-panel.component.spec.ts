import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';
import { of, throwError } from 'rxjs';

import { provideAppDynamicForms } from '../../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { DrawnPiece } from '../../drawn-videos.types';
import { VersionPanelComponent, VersionPanelData } from './version-panel.component';

const WIDE = { id: 'p', width: 1280, height: 720 } as DrawnPiece;
const TALL = { id: 'p', width: 1080, height: 1920 } as DrawnPiece;
const EXCERPTS = [
  { from: 32.25, to: 56.26, why: 'chorus' as const, first_line: 'city lights after rain' },
  { from: 112.51, to: 136, why: 'loudest' as const },
];

describe('VersionPanelComponent', () => {
  let fixture: ComponentFixture<VersionPanelComponent>;
  const ref = { close: vi.fn(), setTitle: vi.fn() };
  const made = vi.fn();
  const api = {
    excerpts: vi.fn(() => of({ excerpts: EXCERPTS, words_estimated: false })),
    version: vi.fn((_id: string, body: { from?: number; to?: number }): ReturnType<DrawnVideosApi['version']> => of({ id: 'new', version_of: { id: 'p', from: body.from, to: body.to } } as DrawnPiece)),
  };
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => (fixture.nativeElement as HTMLElement).querySelector<T>(sel);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const click = async (testid: string) => {
    q(`[data-testid="${testid}"]`)!.click();
    await settle();
  };

  async function open(over: Partial<VersionPanelData> = {}) {
    const data: VersionPanelData = { piece: WIDE, mode: 'excerpt', video: 'http://x/v.mp4', duration: 136, look: { seconds_per_second: 3, vertical_seconds_per_second: 4 }, pending: false, made, ...over };
    TestBed.configureTestingModule({
      providers: [provideAppDynamicForms({ lang: 'en' }), { provide: DrawnVideosApi, useValue: api }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: ref }],
    });
    fixture = TestBed.createComponent(VersionPanelComponent);
    await settle();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom has no player: without this, closing a window complains
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  it('asks for the whole video in the other format, saying what it takes', async () => {
    await open({ mode: 'whole' });
    expect(api.excerpts).not.toHaveBeenCalled();
    // the drawing alone, at what a vertical film takes: 136 s at 4
    expect(q('[data-testid="version-time"]')!.textContent).toContain('9 min');
    await click('version-make');
    expect(api.version).toHaveBeenCalledWith('p', { format: 'vertical' });
    expect(made).toHaveBeenCalledWith('new');
    expect(ref.close).toHaveBeenCalledWith(undefined);
  });

  it('asks a vertical video in horizontal', async () => {
    await open({ mode: 'whole', piece: TALL });
    // the large wide one, of which the server says nothing: 136 s at 3, over its area
    expect(q('[data-testid="version-time"]')!.textContent).toContain('15 min');
    await click('version-make');
    expect(api.version).toHaveBeenCalledWith('p', { format: 'horizontal' });
  });

  it('shows the parts the server proposes, vertical chosen, and makes the one chosen as it is', async () => {
    await open();
    expect(api.excerpts).toHaveBeenCalledWith('p', 30);
    expect(q('[data-testid="excerpt-0"]')!.textContent).toContain('0:32 – 0:56');
    expect(q('[data-testid="excerpt-0"]')!.textContent).toContain('city lights after rain');
    expect(q('[data-testid="format-vertical"]')!.getAttribute('aria-pressed')).toBe('true');
    await click('excerpt-1');
    await click('version-make');
    expect(api.version).toHaveBeenCalledWith('p', { format: 'vertical', from: 112.51, to: 136 });
    expect(q('[data-testid="version-moved"]')).toBeNull();
  });

  /** A player that plays and pauses, which jsdom's does not. */
  function player() {
    const video = q<HTMLVideoElement>('[data-testid="version-player"]')!;
    let paused = true;
    Object.defineProperty(video, 'paused', { get: () => paused });
    const play = vi.fn(() => {
      paused = false;
      return Promise.resolve();
    });
    const pause = vi.fn(() => {
      paused = true;
      video.dispatchEvent(new Event('pause'));
    });
    Object.assign(video, { play, pause });
    return { video, play, pause };
  }
  const icon = (testid: string) => q(`[data-testid="${testid}"] mat-icon`)!.textContent!.trim();

  it('plays a part of the video there is, up to where it ends', async () => {
    await open();
    const { video, pause } = player();
    await click('listen-0');
    expect(video.currentTime).toBe(32.25);
    expect(icon('listen-0')).toBe('stop');
    video.currentTime = 57;
    video.dispatchEvent(new Event('timeupdate'));
    await settle();
    expect(pause).toHaveBeenCalled();
    expect(icon('listen-0')).toBe('play_arrow');
  });

  it('turns the button of what is playing into the one that stops it', async () => {
    await open();
    const { video, play, pause } = player();
    await click('listen-0');
    await click('listen-1');
    expect(icon('listen-0')).toBe('play_arrow');
    expect(icon('listen-1')).toBe('stop');
    await click('listen-1');
    expect(pause).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(2);
    expect(icon('listen-1')).toBe('play_arrow');
    await click('excerpt-mine');
    await click('listen-mine');
    expect(q('[data-testid="listen-mine"]')!.textContent).toContain('Parar');
    // paused with the player's own button
    video.pause();
    await settle();
    expect(q('[data-testid="listen-mine"]')!.textContent).toContain('Escuchar');
  });

  it('stops the sound when the window goes away', async () => {
    await open();
    const { pause } = player();
    await click('listen-0');
    fixture.destroy();
    expect(pause).toHaveBeenCalled();
  });

  it('has no labels over the thumbs: the line below says the times', async () => {
    await open();
    await click('excerpt-mine');
    expect(q('.mdc-slider__value-indicator')).toBeNull();
    expect(q('[data-testid="excerpt-bounds"]')!.textContent).toContain('0:32');
  });

  it('says where the excerpt was left when the server moved the cut', async () => {
    api.version.mockReturnValueOnce(of({ id: 'new', version_of: { id: 'p', from: 31, to: 57 } } as DrawnPiece));
    await open();
    await click('version-make');
    expect(q('[data-testid="version-moved"]')!.textContent).toContain('0:31');
    expect(q('[data-testid="version-moved"]')!.textContent).toContain('0:57');
    expect(ref.close).not.toHaveBeenCalled();
    await click('version-see');
    expect(ref.close).toHaveBeenCalled();
  });

  it('says where the excerpt was left in the whole song, when the video it is cut from is already a part', async () => {
    api.version.mockReturnValueOnce(of({ id: 'new', version_of: { id: 'p', from: 31, to: 57 }, excerpt: { from: 91, to: 117 } } as DrawnPiece));
    await open();
    await click('version-make');
    expect(q('[data-testid="version-moved"]')!.textContent).toContain('1:31');
  });

  it('offers the nearest places when there is none where it was asked', async () => {
    api.version.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 422, error: { error: { reason: 'excerpt_no_place', message: 'no place', values: { from_before: 32.25, from_after: 38.52 } } } })),
    );
    await open();
    await click('excerpt-mine');
    await click('version-make');
    expect(q('[data-testid="version-problem"]')!.textContent).not.toContain('no place');
    await click('place-from_after');
    expect(q('[data-testid="version-problem"]')).toBeNull();
    expect(q('[data-testid="excerpt-bounds"]')!.textContent).toContain('0:39');
    await click('version-make');
    expect(api.version).toHaveBeenLastCalledWith('p', { format: 'vertical', from: 38.52, to: 56.26 });
  });

  it('says that changes not applied would not be in it, and offers to apply them first', async () => {
    await open({ pending: true });
    expect(q('[data-testid="version-pending"]')).not.toBeNull();
    await click('version-apply');
    expect(ref.close).toHaveBeenCalledWith('apply');
    expect(api.version).not.toHaveBeenCalled();
  });

  it('never says that drawing takes longer than the whole film', async () => {
    // the drawing alone as measured, and the whole film corrected with what the machine has taken
    await open({ mode: 'whole', look: { seconds_per_second: 5, vertical_seconds_per_second: 20.3, total_seconds_per_second: 3.7, vertical_total_seconds_per_second: 8.8 } });
    expect(q('[data-testid="version-time"]')!.textContent).toContain('20 min');
  });

  it('says no time of a vertical video when the server gives none', async () => {
    await open({ mode: 'whole', look: { seconds_per_second: 3 } });
    expect(q('[data-testid="version-time"]')).toBeNull();
    expect(q<HTMLButtonElement>('[data-testid="version-make"]')!.disabled).toBe(false);
  });

  it('has no excerpt of a song shorter than one', async () => {
    await open({ duration: 12 });
    expect(q('[data-testid="version-short"]')).not.toBeNull();
    expect(q<HTMLButtonElement>('[data-testid="version-make"]')!.disabled).toBe(true);
    expect(api.excerpts).not.toHaveBeenCalled();
  });
});
