import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { LabWindowService } from '@lab/window-ui';
import { of, throwError } from 'rxjs';

import { DrawnVideosApi } from '../drawn-videos.api';
import { DrawnPiece, Film, FilmPlanAnswer } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { DrawnVideoPageComponent } from './video-page.component';
import { GestureJobStore } from '../gestures/gesture-job.store';
import { GesturesApi } from '../gestures/gestures.api';
import { GestureJob } from '../gestures/gestures.types';

const SCENES = 25;
const scene = (i: number) => ({ start: i * 5, end: i * 5 + 5, repeats: -1, metaphor: 'x', objects: ['figure'], shot: 'close', join: 'window', by: i === 2 ? 'person' : 'model', lines: [{ words: [{ text: 'line' }, { text: String(i + 1) }] }] });
const planAnswer = (): FilmPlanAnswer =>
  ({ film_plan: { version: 1, look: 'miniature', thread: 'window', scenes: Array.from({ length: SCENES }, (_, i) => scene(i)), unsung: ['one', 'two'] } }) as FilmPlanAnswer;
const film = (over: Partial<Film>): Film => ({ step: 'drawing', done: 28, total: 100, started_at: '', notes: [], ...over });

describe('DrawnVideoPageComponent', () => {
  let fixture: ComponentFixture<DrawnVideoPageComponent>;
  let made: DrawnPiece;
  let plan: FilmPlanAnswer;
  const api = {
    transcribe: vi.fn(() => of({})),
    // `source` is the horizontal video some of these are made from
    piece: (id: string) => of(id === 'source' ? ({ ...made, id, width: 1280, height: 720 } as DrawnPiece) : made),
    plan: () => of(plan),
    startFilm: vi.fn(() => of({})),
    stopFilm: vi.fn(() => of({})),
    picture: vi.fn((): ReturnType<DrawnVideosApi['picture']> => throwError(() => new Error('no picture here'))),
    preview: vi.fn((): ReturnType<DrawnVideosApi['preview']> => of(new Blob(['as it would be']))),
    frameAddress: (id: string, t: number) => `/frame/${id}/${t}`,
    mediaUrl: (address: string) => `http://x${address}`,
    look: vi.fn(() => of({ name: 'miniature' })),
    list: vi.fn(() => of({ items: [] as DrawnPiece[], total: 0 })),
    savePlan: vi.fn((_id: string, sent: FilmPlanAnswer['film_plan']): ReturnType<DrawnVideosApi['savePlan']> => of({ film_plan: sent })),
    thinkAgain: vi.fn(() => of(plan)),
  };
  /** What the panel answers with, and what the confirmation answers. */
  let chosen: unknown;
  const closeWindow = vi.fn();
  type Opened = { data: { made: (id: string) => void; mode: string } };
  const windows = { open: vi.fn((_panel?: unknown, _config?: Opened) => ({ afterClosed: () => of(chosen), close: closeWindow })) };
  let looks: object[] = [];
  const vertical = signal(false);
  const confirm = { ask: vi.fn(() => Promise.resolve({ confirmed: false, option: false })) };
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  /** Opens the panel of the first scene and keeps it in another light. */
  const changeFirst = async () => {
    chosen = { scene: { ...plan.film_plan.scenes[0], light: 'night' } };
    q('[data-testid="scene-1"] [data-testid="change"]')!.click();
    await settle();
  };
  const q = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(sel);
  const all = (sel: string) => (fixture.nativeElement as HTMLElement).querySelectorAll(sel);
  const piece = (state: DrawnPiece['state'], f?: Film, over: Partial<DrawnPiece> = {}) =>
    ({ id: 'p', look: 'miniature', title: 'City lights', state, film: f, script: { pieces: Array.from({ length: SCENES }, (_, i) => ({ id: `s${i + 1}` })) }, ...over }) as unknown as DrawnPiece;

  async function open(p: DrawnPiece) {
    made = p;
    plan = planAnswer();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: DrawnVideosApi, useValue: api },
        { provide: FilmLooksStore, useValue: { looks: signal(looks), load: () => Promise.resolve(), written: signal(true), vertical } },
        { provide: GesturesApi, useValue: { job: () => of(null) } },
        { provide: LabWindowService, useValue: windows },
        { provide: ConfirmService, useValue: confirm },
      ],
    });
    fixture = TestBed.createComponent(DrawnVideoPageComponent);
    fixture.componentRef.setInput('id', 'p');
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  /** The server starts drawing when it is asked to. */
  const starts = () =>
    api.startFilm.mockImplementationOnce(() => {
      made = piece('running', film({ step: 'drawing', done: 0, total: 100 }));
      return of({});
    });

  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom has no player: without this, opening a window complains
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    looks = [];
    vertical.set(false);
  });

  it('opens a scene in the shared window, which keeps nothing when it is closed and does not outlive the page', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    chosen = undefined;
    q('[data-testid="scene-1"] [data-testid="change"]')!.click();
    await settle();
    expect(windows.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ size: 'large', flush: true, maximized: true }));
    expect(q('app-drawn-apply-bar')).toBeNull();
    fixture.destroy();
    expect(closeWindow).toHaveBeenCalled();
  });

  it('marks the scene whose movement waits to be chosen, and its button opens the panel on it', async () => {
    looks = [];
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    const jobs = TestBed.inject(GestureJobStore);
    expect(q('[data-testid="gesture-waiting"]')).toBeNull();
    jobs.scene.set({ pieceId: 'p', index: 1 });
    jobs.job.set({ id: 'j1', state: 'done', attempts: [{ n: 1, seed: 1, state: 'ready' }] } as unknown as GestureJob);
    await settle();
    expect(all('[data-testid="gesture-waiting"]')).toHaveLength(1);
    q('[data-testid="scene-2"] [data-testid="back-to-gesture"]')!.click();
    await settle();
    expect(windows.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: expect.objectContaining({ index: 1, write: true }) }));
    expect(q('[data-testid="scene-2"] [data-testid="discard-gesture"]')).not.toBeNull();
  });

  it('has every scene with its line and its picture while the video is drawn', async () => {
    await open(piece('running', film({})));
    expect(all('[data-testid^="scene-"]')).toHaveLength(SCENES);
    expect(q('[data-testid="scene-25"]')!.textContent).toContain('line 25');
    expect(q('[data-testid="step-drawing"]')!.textContent).toContain('28 %');
    expect(q('[data-testid="step-writing"]')).toBeNull();
    expect(q('[data-testid="stop"]')).not.toBeNull();
    await vi.waitFor(() => expect(api.picture).toHaveBeenCalledTimes(SCENES));
    expect(q('[data-testid="scene-3"] [data-testid="by-person"]')).not.toBeNull();
    expect(q('[data-testid="unsung"]')!.textContent).toContain('2');
  });

  it('shows on a changed card how it would be, and the saved picture again once the change is discarded', async () => {
    const made = URL.createObjectURL;
    URL.createObjectURL = vi.fn((blob: Blob) => (blob.size === 5 ? 'blob:saved' : 'blob:preview'));
    api.picture.mockImplementation(() => of(new Blob(['saved'])));
    try {
      await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
      const shown = (n: number) => q(`[data-testid="scene-${n}"] img`)?.getAttribute('src');
      await vi.waitFor(() => expect(shown(1)).toBe('blob:saved'));
      await changeFirst();
      await vi.waitFor(() => expect(shown(1)).toBe('blob:preview'));
      expect(shown(2)).toBe('blob:saved');
      expect(api.preview).toHaveBeenCalledTimes(1);
      expect(api.preview).toHaveBeenCalledWith('p', expect.objectContaining({ scenes: expect.arrayContaining([expect.objectContaining({ light: 'night' })]) }), expect.any(Number));
      confirm.ask.mockResolvedValueOnce({ confirmed: true, option: false });
      q('[data-testid="discard"]')!.click();
      await settle();
      expect(shown(1)).toBe('blob:saved');
    } finally {
      URL.createObjectURL = made;
      api.picture.mockImplementation(() => throwError(() => new Error('no picture here')));
    }
  });

  it('keeps Stop usable while the server is busy with the drawing', async () => {
    await open(piece('running', film({ step: 'drawing', done: 40, total: 100 })));
    const stop = q('[data-testid="stop"]') as HTMLButtonElement;
    // what the busy mode of the dashboard leaves on: a button marked to cancel
    expect(stop.matches('[data-cancel]')).toBe(true);
    expect(stop.disabled).toBe(false);
    stop.click();
    expect(api.stopFilm).toHaveBeenCalledWith('p');
  });

  it('moves the bar of a step that cannot be counted and says how long it has been', async () => {
    await open(piece('running', film({ step: 'listening', done: 0, total: 1, started_at: new Date(Date.now() - 155_000).toISOString() })));
    const step = q('[data-testid="step-listening"]')!;
    expect(step.querySelector('mat-progress-bar')!.getAttribute('mode')).toBe('indeterminate');
    expect(step.querySelector('[data-testid="elapsed"]')!.textContent).toContain('2:35');
    expect(q('[data-testid="time-left"]')).toBeNull();
  });

  it('says what is left only when the server does', async () => {
    await open(piece('running', film({ step: 'drawing', done: 1, total: 100, seconds_left: 300 })));
    expect(q('[data-testid="time-left"]')!.textContent).toContain('5 min');
  });

  it('goes to the second of a scene from its picture and marks the one that sounds', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    expect(q('[data-testid="playing"]')).toBeNull();
    q('[data-testid="scene-3"] [data-testid="seek"]')!.click();
    fixture.detectChanges();
    expect((q('[data-testid="player"]') as HTMLVideoElement).currentTime).toBe(10);
    expect(play).toHaveBeenCalled();
    expect(q('[data-testid="scene-3"]')!.getAttribute('aria-current')).toBe('true');
    expect(q('[data-testid="scene-3"] [data-testid="playing"]')).not.toBeNull();
    expect(all('[data-testid="playing"]')).toHaveLength(1);
    play.mockRestore();
  });

  it('has no picture to press while there is no video', async () => {
    await open(piece('running', film({})));
    expect(q('[data-testid="seek"]')).toBeNull();
  });

  it('shows the percentage of the drawing', async () => {
    await open(piece('running', film({ step: 'drawing', done: 43, total: 100 })));
    expect(q('[data-testid="step-drawing"]')!.textContent).toContain('43 %');
  });

  it('shows no scenes while the story is being thought', async () => {
    await open(piece('running', film({ step: 'planning', done: 0, total: 1 })));
    expect(q('[data-testid="scenes"]')).toBeNull();
  });

  it('shows the reason of a failure and continues', async () => {
    await open(piece('failed', film({ step: 'failed', error: 'the browser closed' })));
    expect(q('[data-testid="failed"] [role="alert"]')!.textContent).toContain('a medias');
    expect(q('[data-testid="failed"] details')!.textContent).toContain('the browser closed');
    q('[data-testid="continue"]')!.click();
    expect(api.startFilm).toHaveBeenCalledWith('p');
  });

  it('plays and offers the download of a finished one', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    expect(q('[data-testid="player"]')!.getAttribute('src')).toBe('http://x/api/v.mp4');
    expect(q('[data-testid="download"]')!.getAttribute('download')).toBe('City lights.mp4');
    expect(q('[data-testid="work"]')).toBeNull();
  });

  it('keeps what was chosen and then goes where the panel asks', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    chosen = { scene: { ...plan.film_plan.scenes[0], light: 'night' }, also: [], goTo: '/environment' };
    q('[data-testid="scene-1"] [data-testid="change"]')!.click();
    await settle();
    expect(q('[data-testid="scene-1"] [data-testid="pending"]')).not.toBeNull();
    expect(go).toHaveBeenCalledWith('/environment');
  });

  it('keeps a changed scene on the page and applies it with one plan and one film', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    expect(q('[data-testid="apply"]')).toBeNull();
    await changeFirst();
    expect(q('[data-testid="scene-1"] [data-testid="pending"]')).not.toBeNull();
    expect(q('[data-testid="apply"]')!.textContent).toContain('1 escena');
    expect(api.savePlan).not.toHaveBeenCalled();
    expect(q('[data-testid="think-again"]')!.hasAttribute('disabled')).toBe(true);
    q('[data-testid="apply"]')!.click();
    await settle();
    expect(api.savePlan).toHaveBeenCalledTimes(1);
    expect(api.savePlan.mock.calls[0][1].scenes[0].light).toBe('night');
    expect(api.savePlan.mock.calls[0][1].scenes).toHaveLength(SCENES);
    expect(api.startFilm).toHaveBeenCalledWith('p');
    // the changes are dropped from the page once the drawing is asked
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(q('[data-testid="apply"]')).toBeNull();
    });
  });

  it('shows why the server refused the plan, goes up to it and keeps what was chosen', async () => {
    const up = vi.fn();
    Element.prototype.scrollIntoView = up;
    api.savePlan.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: { error: { message: 'scene 1: its shot is that of the scene before' } } })));
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    await changeFirst();
    q('[data-testid="apply"]')!.click();
    await settle();
    expect(q('[data-testid="order-problem"] [role="alert"]')!.textContent).toContain('no acepta los cambios');
    expect(q('[data-testid="order-problem"] details')!.textContent).toContain('scene 1: its shot');
    expect(q('[data-testid="scene-1"] [data-testid="pending"]')).not.toBeNull();
    expect(q('[data-testid="apply"]')).not.toBeNull();
    expect(api.startFilm).not.toHaveBeenCalled();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(up).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
    });
    expect(up.mock.instances[0]).toBe(q('[data-testid="order-problem"]'));
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('asks before leaving only with changes that are not applied', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    expect(fixture.componentInstance.canLeave()).toBe(true);
    await changeFirst();
    expect(await fixture.componentInstance.canLeave()).toBe(false);
    expect(confirm.ask).toHaveBeenCalledTimes(1);
  });

  it('says that the scenes of the person are kept before asking for another story', async () => {
    confirm.ask.mockResolvedValueOnce({ confirmed: true, option: false });
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    q('[data-testid="think-again"]')!.click();
    await settle();
    expect(confirm.ask).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.stringContaining('se conserva'), option: expect.stringContaining('Descartar') }));
    expect(api.thinkAgain).toHaveBeenCalledWith('p', false);
  });

  it('says the video does not have the changes when the drawing did not start, and draws it', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    expect(q('[data-testid="undrawn"]')).toBeNull();
    api.savePlan.mockImplementationOnce((_id, sent) => {
      made = { ...made, outdated: true };
      return of({ film_plan: sent });
    });
    api.startFilm.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 })));
    starts();
    await changeFirst();
    q('[data-testid="apply"]')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(q('[data-testid="undrawn"]')!.textContent).toContain('últimos cambios');
    });
    q('[data-testid="draw-again"]')!.click();
    await settle();
    expect(api.startFilm).toHaveBeenCalledTimes(2);
    expect(q('[data-testid="undrawn"]')).toBeNull();
  });

  it('still says it on a page opened later, as the server says it', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4', outdated: true }));
    expect(q('[data-testid="undrawn"]')!.textContent).toContain('últimos cambios');
  });

  it('offers no change while the server is working', async () => {
    await open(piece('running', film({})));
    expect(q('[data-testid="change"]')).toBeNull();
    expect(q('[data-testid="think-again"]')).toBeNull();
  });

  it('tells the time of drawing only the changed scenes and the ones before them', async () => {
    // 60 s of drawing for each second of video: the minutes are the seconds drawn again
    looks = [{ name: 'miniature', title: { es: 'Miniatura', en: 'Miniature' }, seconds_per_second: 60 }];
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    await changeFirst();
    expect(q('[data-testid="apply-time"]')!.textContent).toContain('5 min');
    chosen = { scene: { ...plan.film_plan.scenes[9], light: 'night' } };
    q('[data-testid="scene-10"] [data-testid="change"]')!.click();
    await settle();
    // the first, and the tenth with the ninth
    expect(q('[data-testid="apply-time"]')!.textContent).toContain('15 min');
  });

  it('goes up to the progress when the changes are applied and marks what is made again', async () => {
    const up = vi.fn();
    Element.prototype.scrollIntoView = up;
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    await changeFirst();
    expect(all('[data-testid="redoing"]')).toHaveLength(0);
    starts();
    q('[data-testid="apply"]')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(up).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
    });
    expect(up.mock.instances[0]).toBe(q('[data-testid="work"]'));
    expect(all('[data-testid="redoing"]')).toHaveLength(1);
    expect(q('[data-testid="scene-1"] [data-testid="redoing"]')).not.toBeNull();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('marks every scene but the person\'s when the story is thought again, and moves without animation if asked', async () => {
    const up = vi.fn();
    Element.prototype.scrollIntoView = up;
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined }));
    confirm.ask.mockResolvedValueOnce({ confirmed: true, option: false });
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    api.thinkAgain.mockImplementationOnce(() => {
      plan = { ...plan, planning: true };
      return of(plan);
    });
    q('[data-testid="think-again"]')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(up).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
    });
    expect(all('[data-testid="redoing"]')).toHaveLength(SCENES - 1);
    expect(q('[data-testid="scene-3"] [data-testid="redoing"]')).toBeNull();
    fixture.destroy();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    vi.unstubAllGlobals();
  });

  it('keeps a change of the lettering to be applied, and applying it draws the whole video', async () => {
    looks = [{ name: 'miniature', title: { en: 'Miniature', es: 'Maqueta' }, seconds_per_second: 3 }];
    api.look.mockReturnValueOnce(of({ name: 'miniature', lettering: { own: {} } }));
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4' }));
    chosen = { letter: { letter: false } };
    q('[data-testid="open-letter"]')!.click();
    await settle();
    // all 25 scenes of 5 s, at 3 s of drawing each second
    expect(q('[data-testid="apply-time"]')!.textContent).toContain('6 min');
    expect((q('[data-testid="think-again"]') as HTMLButtonElement).disabled).toBe(true);
    starts();
    q('[data-testid="apply"]')!.click();
    await settle();
    expect(api.savePlan).toHaveBeenCalledWith('p', expect.objectContaining({ letter: false }));
    expect(q('[data-testid="apply"]')).toBeNull();
  });

  const ready = (over: Partial<DrawnPiece> = {}) => piece('done', film({ step: 'done' }), { video: '/api/v.mp4', width: 1280, height: 720, ...over });
  const menu = async (item: string) => {
    q('[data-testid="another-version"]')!.click();
    await settle();
    document.querySelector<HTMLElement>(`[data-testid="${item}"]`)!.click();
    await settle();
  };

  it('says nothing of versions with a server that draws only wide', async () => {
    await open(ready());
    expect(q('[data-testid="another-version"]')).toBeNull();
    expect(q('app-drawn-versions')).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
  });

  it('opens the page of the new video when another version is made', async () => {
    vertical.set(true);
    await open(ready());
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    windows.open.mockImplementationOnce((_panel, config) => {
      expect(config!.data.mode).toBe('excerpt');
      config!.data.made('new-one');
      return { afterClosed: () => of(undefined), close: closeWindow };
    });
    await menu('version-excerpt');
    expect(navigate).toHaveBeenCalledWith(['/drawn-videos', 'new-one']);
  });

  it('applies the changes first when the window is closed for that', async () => {
    vertical.set(true);
    await open(ready());
    await changeFirst();
    starts();
    chosen = 'apply';
    await menu('version-whole');
    expect(windows.open).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ data: expect.objectContaining({ mode: 'whole', pending: true }) }));
    expect(api.savePlan).toHaveBeenCalled();
  });

  it('takes the shape of a vertical video, and downloads an excerpt with its name', async () => {
    vertical.set(true);
    await open(ready({ width: 1080, height: 1920, version_of: { id: 'source', from: 32.25, to: 56.26 } }));
    expect(q('.stage')!.classList).toContain('stage--upright');
    expect((fixture.nativeElement as HTMLElement).style.getPropertyValue('--drawn-shape')).toBe('0.5625');
    expect(q('[data-testid="scenes"]')!.classList).toContain('grid--upright');
    expect(q('[data-testid="download"]')!.getAttribute('download')).toBe('City lights vertical 0m32s-0m56s.mp4');
    expect(q('[data-testid="version-source"]')!.textContent).toContain('horizontal');
    expect(q('[data-testid="version-of"]')!.textContent).toContain('0:32');
  });

  it('has nothing of the video before when it goes to another one of its versions', async () => {
    await open(ready());
    await changeFirst();
    expect(q('app-drawn-apply-bar')).not.toBeNull();
    made = ready({ id: 'other' });
    fixture.componentRef.setInput('id', 'other');
    await settle();
    expect(q('app-drawn-apply-bar')).toBeNull();
  });

  it('says each note by its code, with the part of the whole song, and the server sentence of one it does not know', async () => {
    const coded = [
      { code: 'excerpt_moved', values: { from: 3, to: 18, asked_from: 4, asked_to: 19 }, text: 'the excerpt is cut' },
      { code: 'lines_not_heard', values: { count: 3, lines: ['a', 'b', 'c'] }, text: '3 written lines' },
      { code: 'language_unsure', values: { language: 'en', confidence: 0.4 }, text: 'unsure' },
      { code: 'words_not_heard', values: { error: 'whisper: exit 1' }, text: 'not heard' },
      { code: 'voice_mostly_silent', text: 'a note without its figure' },
      { code: 'not_yet_known', text: 'something new' },
    ];
    await open(piece('done', film({ step: 'done', notes: ['joined; notes'], coded_notes: coded }), { video: '/api/v.mp4', excerpt: { from: 35, to: 50 } }));
    const said = [...all('[data-testid="note"]')].map((n) => n.textContent!.trim());
    expect(said[0]).toBe('El trozo va de 0:35 a 0:50, donde la canción deja cortar.');
    expect(said[1]).toContain('3 líneas de la letra');
    expect(said[2]).toContain('inglés');
    expect(said[3]).toContain('(whisper: exit 1)');
    expect(said.slice(4)).toEqual(['a note without its figure', 'something new']);
  });

  it('shows the notes of a film without codes as the server wrote them', async () => {
    await open(piece('done', film({ step: 'done', notes: ['the excerpt is cut from 0:31.5 to 0:51.5, where the song allows'] }), { video: '/api/v.mp4' }));
    expect(q('[data-testid="note"]')!.textContent!.trim()).toBe('the excerpt is cut from 0:31.5 to 0:51.5, where the song allows');
  });

  it('downloads what was made again from an excerpt with the times of the whole song', async () => {
    await open(piece('done', film({ step: 'done' }), { video: '/api/v.mp4', width: 1280, height: 720, version_of: { id: 'source' }, excerpt: { from: 32.25, to: 56.26 } }));
    expect(q('[data-testid="download"]')!.getAttribute('download')).toBe('City lights 0m32s-0m56s.mp4');
  });

  it('says what drawing the changes of a vertical video takes by its own figure', async () => {
    looks = [{ name: 'miniature', title: { en: 'Miniature', es: 'Maqueta' }, seconds_per_second: 3, vertical_seconds_per_second: 6 }];
    api.look.mockReturnValueOnce(of({ name: 'miniature', lettering: { own: {} } }));
    await open(ready({ width: 1080, height: 1920 }));
    chosen = { letter: { letter: false } };
    q('[data-testid="open-letter"]')!.click();
    await settle();
    // all 25 scenes of 5 s, at 6 s of drawing each second
    expect(q('[data-testid="apply-time"]')!.textContent).toContain('13 min');
  });

  it('hears the song again in the language chosen where the note says it is not sure, and draws it', async () => {
    confirm.ask.mockResolvedValueOnce({ confirmed: true, option: false });
    const unsure = { code: 'language_unsure', values: { language: 'en', confidence: 0.4, candidates: [{ language: 'gl', share: 0.5 }] }, text: 'unsure' };
    await open(piece('done', film({ step: 'done', notes: ['unsure'], coded_notes: [unsure] }), { video: '/api/v.mp4' }));
    q('[data-testid="listen-in"]')!.click();
    await settle();
    (document.querySelector('[data-testid="language-es"]') as HTMLElement).click();
    await settle();
    expect(api.transcribe).toHaveBeenCalledWith(expect.any(String), 'es');
    expect(api.startFilm).toHaveBeenCalled();
  });
});
