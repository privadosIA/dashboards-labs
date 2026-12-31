import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { LibrarySong } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { AvailabilityStore } from '../../core/availability.store';
import { RoutingStore } from '../../core/routing.store';
import { provideAppDynamicForms } from '../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../drawn-videos.api';
import { Look } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { NewDrawnVideoComponent } from './new-page.component';

// the whole film takes twice what the drawing does
const look = (name: string, title: string, secondsPerSecond: number): Look => ({
  name,
  title: { en: title, es: title },
  description: { en: `${title} look`, es: `Estilo ${title}` },
  seconds_per_second: secondsPerSecond,
  total_seconds_per_second: secondsPerSecond * 2,
  // measured apart: not the wide figures times the area
  vertical_seconds_per_second: secondsPerSecond * 1.5,
  vertical_total_seconds_per_second: secondsPerSecond * 2.5,
  still: `/api/music-motion/looks/${name}/still`,
});
const SONG = { key: 'rock/anthem/1', project: 'rock', track_id: 'anthem', variant: 1, seed: 1, title: 'Himno', file: 'a.mp3', audio_seconds: 120, lyrics: 'la', generator: 'ace-step', client: 'x' } as LibrarySong;

describe('NewDrawnVideoComponent', () => {
  let fixture: ComponentFixture<NewDrawnVideoComponent>;
  let binaries: string[];
  let brokenBrowser = false;
  const assistant = signal(true);
  const available = signal<boolean | null>(true);
  const vertical = signal(false);
  const api = {
    create: vi.fn(() => of({ id: 'api-mm-1' })),
    startFilm: vi.fn((): ReturnType<DrawnVideosApi['startFilm']> => of({})),
    picture: vi.fn(() => throwError(() => new Error('no picture here'))),
    plan: vi.fn(() => of({ film_plan: { version: 1, look: 'diagram', scenes: [] } })),
    savePlan: vi.fn(() => of({ film_plan: {} })),
  };
  let listed: LibrarySong[];
  const asked: { parts?: string }[] = [];

  const q = <T extends HTMLElement = HTMLElement>(sel: string) => (fixture.nativeElement as HTMLElement).querySelector<T>(sel);
  const button = () => q<HTMLButtonElement>('[data-testid="make"]')!;
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };

  async function open(inputs: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppDynamicForms({ lang: 'en' }),
        { provide: DrawnVideosApi, useValue: api },
        {
          provide: ApiService,
          useValue: {
            artifactUrl: (project: string, file: string) => `http://x/${project}/${file}`,
            listLibrarySongs: (query: { parts?: string }) => {
              asked.push(query);
              return of({ items: listed, total: listed.length });
            },
            getEnvironment: () => of({ binaries: [...binaries.map((name) => ({ name, present: true })), ...(brokenBrowser ? [{ name: 'chrome', present: false, broken: true }] : [])], transcription: [{ name: 'ggml' }] }),
          },
        },
        { provide: FilmLooksStore, useValue: { available, vertical, looks: signal([look('miniature', 'Miniature', 3), look('diagram', 'Diagram', 1)]), load: () => Promise.resolve() } },
        { provide: AvailabilityStore, useValue: { known: signal(true), available: () => assistant(), load: () => Promise.resolve() } },
        { provide: RoutingStore, useValue: { task: () => ({ model: 'qwen' }), load: () => Promise.resolve() } },
      ],
    });
    fixture = TestBed.createComponent(NewDrawnVideoComponent);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await settle();
  }

  beforeEach(() => {
    binaries = ['chrome', 'whisper-cli'];
    brokenBrowser = false;
    listed = [SONG];
    assistant.set(true);
    available.set(true);
    vertical.set(false);
    vi.clearAllMocks();
    sessionStorage.clear();
    asked.length = 0;
  });

  it('leaves the separated tracks of a song out of the list until the box is ticked', async () => {
    await open();
    expect(asked.at(-1)?.parts).toBe('false');
    q<HTMLInputElement>('[data-testid="song-parts"] input')!.click();
    await settle();
    expect(asked.at(-1)?.parts).toBeUndefined();
    q<HTMLInputElement>('[data-testid="song-parts"] input')!.click();
    await settle();
    expect(asked.at(-1)?.parts).toBe('false');
  });

  it('makes a video with a song and a look: the piece is created, its film started and its page opened', async () => {
    await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    expect(button().disabled).toBe(true);
    q<HTMLButtonElement>('[data-testid="pick-rock/anthem/1"]')!.click();
    q<HTMLButtonElement>('[data-testid="look-miniature"]')!.click();
    await settle();
    // the card and the line below say the whole film, never the drawing alone
    expect(q('[data-testid="look-miniature"]')!.textContent).toContain('En total: unos 12 min');
    expect(q('[data-testid="look-miniature"]')!.textContent).not.toContain('Dibujar');
    expect(q('[data-testid="expect"]')!.textContent).toContain('Hacer 2:00 de vídeo lleva unos 12 min');
    button().click();
    await settle();
    expect(api.create).toHaveBeenCalledWith(SONG, 'miniature', '', 'horizontal');
    expect(api.startFilm).toHaveBeenCalledWith('api-mm-1');
    expect(navigate).toHaveBeenCalledWith(['/drawn-videos', 'api-mm-1'], {});
  });

  it('turns the words off in the plan before it asks for the film', async () => {
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    q<HTMLInputElement>('[data-testid="drawn-silent"] input, mat-checkbox input')!.click();
    await settle();
    button().click();
    await settle();
    expect(api.savePlan).toHaveBeenCalledWith('api-mm-1', expect.objectContaining({ letter: false }));
    expect(api.startFilm).toHaveBeenCalledWith('api-mm-1');
    expect(api.savePlan.mock.invocationCallOrder[0]).toBeLessThan(api.startFilm.mock.invocationCallOrder[0]);

  });

  it('does not ask for the film when the words could not be turned off', async () => {
    api.savePlan.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })) as never);
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    q<HTMLInputElement>('[data-testid="drawn-silent"] input, mat-checkbox input')!.click();
    await settle();
    button().click();
    await settle();
    expect(api.startFilm).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenLastCalledWith(['/drawn-videos', 'api-mm-1'], { state: { problem: expect.objectContaining({ message: expect.stringContaining('No se ha podido quitar la letra') }) } });
  });

  it('opens with the song the address names', async () => {
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    expect(q('[data-testid="song-chosen"]')!.textContent).toContain('Himno');
  });

  it('plays a song before choosing it, and pauses it with the same button', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    await open();
    q<HTMLButtonElement>('[data-testid="listen-rock/anthem/1"]')!.click();
    await settle();
    expect(play).toHaveBeenCalled();
    expect(q<HTMLAudioElement>('[data-testid="song-audio"]')!.src).toContain('/rock/a.mp3');
    expect(q('[data-testid="listen-rock/anthem/1"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-testid="song-chosen"]')).toBeNull();
    q<HTMLButtonElement>('[data-testid="listen-rock/anthem/1"]')!.click();
    await settle();
    expect(q('[data-testid="listen-rock/anthem/1"]')!.getAttribute('aria-pressed')).toBe('false');
    vi.restoreAllMocks();
  });

  it('says there is no browser, with a link to Environment, and disables the button', async () => {
    binaries = ['whisper-cli'];
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    await settle();
    expect(q('[data-testid="no-browser"] a')!.getAttribute('href')).toBe('/environment');
    expect(button().disabled).toBe(true);
  });

  it('says the browser is there and does not start (not that there is none), still with a link to Environment', async () => {
    binaries = ['whisper-cli'];
    brokenBrowser = true;
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    await settle();
    expect(q('[data-testid="browser-broken"]')?.textContent).toContain('no arranca');
    expect(q('[data-testid="no-browser"]')?.textContent).not.toContain('no tiene navegador');
    expect(q('[data-testid="no-browser"] a')!.getAttribute('href')).toBe('/environment');
    expect(button().disabled).toBe(true);
  });

  it('says there is no assistant, and that without Whisper the times are estimated', async () => {
    binaries = ['chrome'];
    assistant.set(false);
    await open();
    expect(q('[data-testid="no-assistant"]')).not.toBeNull();
    expect(q('[data-testid="no-whisper"]')!.textContent).toContain('estimados');
  });

  it('says that an older server cannot make them', async () => {
    available.set(false);
    await open();
    expect(q('[data-testid="no-looks"]')).not.toBeNull();
    expect(q('[data-testid="make"]')).toBeNull();
  });

  it('keeps the choices and shows the reason when the piece is refused', async () => {
    api.create.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: { error: { message: 'the song is gone' } } })) as never);
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    await settle();
    button().click();
    await settle();
    const said = q('[data-testid="make-problem"]')!;
    expect(said.querySelector('[role="alert"]')!.textContent).toContain('no acepta lo elegido');
    expect(said.querySelector('details')!.textContent).toContain('the song is gone');
    expect(api.startFilm).not.toHaveBeenCalled();
    expect(button().disabled).toBe(false);
  });

  it('opens the page of the video with the reason when the piece was made but the work did not start', async () => {
    api.startFilm.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { error: { message: '"Other" is being made' } } })));
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    q<HTMLButtonElement>('[data-testid="look-diagram"]')!.click();
    await settle();
    button().click();
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/drawn-videos', 'api-mm-1'], { state: { problem: { message: expect.stringContaining('ocupado'), detail: '"Other" is being made' } } });
  });

  it('asks no format of a server that draws only wide', async () => {
    await open();
    expect(q('[data-testid="format-vertical"]')).toBeNull();
  });

  it('asks where it will be seen, horizontal chosen, and tells and makes what is chosen', async () => {
    vertical.set(true);
    await open({ project: 'rock', track: 'anthem', variant: '1' });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    q<HTMLButtonElement>('[data-testid="look-miniature"]')!.click();
    await settle();
    expect(q('[data-testid="format-horizontal"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-testid="expect"]')!.textContent).toContain('unos 12 min');
    q<HTMLButtonElement>('[data-testid="format-vertical"]')!.click();
    await settle();
    // what the server says a vertical film takes: 120 s at 7.5
    expect(q('[data-testid="look-miniature"]')!.textContent).toContain('En total: unos 15 min');
    expect(q('[data-testid="expect"]')!.textContent).toContain('unos 15 min');
    button().click();
    await settle();
    expect(api.create).toHaveBeenCalledWith(SONG, 'miniature', '', 'vertical');
  });
});
