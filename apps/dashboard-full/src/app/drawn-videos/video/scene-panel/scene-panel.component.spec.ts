import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DfOption, DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';
import { firstValueFrom, of, throwError } from 'rxjs';

import { ApiService } from '../../../core/api.service';
import { AvailabilityStore } from '../../../core/availability.store';
import { EnvironmentStore } from '../../../core/environment.store';
import { OptionSourceRegistry } from '../../../shared/dynamic/option-sources';
import { provideAppDynamicForms } from '../../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { FilmLooksStore } from '../../film-looks.store';
import { MyGesturesStore } from '../../gestures/my-gestures.store';
import { FilmPlan, FilmScene } from '../../drawn-videos.types';
import { PictureQueue } from '../../picture/picture-queue';
import { PREVIEW_DELAY_MS } from '../preview-picture/preview-picture.component';
import { ScenePanelComponent, ScenePanelData } from './scene-panel.component';
import { GestureJobStore } from '../../gestures/gesture-job.store';
import { GesturesApi } from '../../gestures/gestures.api';
import { GestureJob } from '../../gestures/gestures.types';

const t = (name: string) => ({ es: name, en: name });
const choice = (name: string, title: string, extra: object = {}) => ({ name, title: t(title), ...extra });
const scene = (over: object = {}) =>
  ({ start: 18, end: 27, repeats: -1, metaphor: 'x', by: 'model', shot: 'close', join: 'window', set: 'street', light: 'day', objects: ['figure', 'cloud'], does: 'walk', lines: [{ words: [{ text: 'I' }, { text: 'walk' }] }], ...over }) as unknown as FilmScene;
const look = {
  name: 'miniature',
  pieces: [
    choice('figure', 'Figura', { sets: ['street', 'room'] }),
    choice('cloud', 'Nube', { sets: ['street'] }),
    choice('clock', 'Reloj', { sets: ['street', 'room'], acts: [choice('runs-back', 'Va hacia atrás'), choice('stops', 'Se para')] }),
    choice('chair', 'Silla', { sets: ['room'] }),
  ],
  gestures: [choice('walk', 'Camina')],
  shots: [choice('close', 'Primer plano'), choice('low', 'Desde abajo'), choice('orbit', 'En círculo')],
  joins: [choice('window', 'Ventana')],
  sets: [choice('street', 'Calle'), choice('room', 'Habitación')],
  lights: [choice('day', 'Día'), choice('night', 'Noche')],
};
// the line of the scene comes back in the third one
const scenes = [scene(), scene({ start: 27, end: 36, lines: [{ words: [{ text: 'alone' }] }] }), scene({ start: 36, end: 45, shot: 'low', lines: [{ words: [{ text: 'I' }, { text: 'walk,' }] }] })];
const data = {
  pieceId: 'p',
  plan: { scenes } as unknown as FilmPlan,
  index: 0,
  number: 1,
  at: '0:18',
  scene: scenes[0],
  saved: scenes[0],
  neighbourShots: ['low'],
  picture: null,
  version: '',
  pending: false,
  look,
} as unknown as ScenePanelData;

describe('ScenePanelComponent', () => {
  let fixture: ComponentFixture<ScenePanelComponent>;
  const ref = { close: vi.fn(), setTitle: vi.fn() };
  const proposed = scene({ set: 'room', light: 'night', objects: ['figure', 'clock'], acts: { clock: 'runs-back' } });
  const api = {
    preview: vi.fn(() => of(new Blob(['x']))),
    suggest: vi.fn(() => of({ scene: proposed, left_out: ['a dragon', 'a train'] })),
  };
  let assistant = true;
  const SUGGEST_PATH = '/api/music-motion/pieces/{id}/film-plan/scenes/{n}/suggest';
  let paths: object = {};
  const server = { openapi: vi.fn(() => of({ paths })) };
  const say = async (text: string) => {
    await write('drawn-say', { say: text });
    q('[data-testid="say-send"]')!.click();
    await settle();
  };
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => (fixture.nativeElement as HTMLElement).querySelector<T>(sel);
  const forms = () => fixture.debugElement.queryAll(By.directive(DynamicFormComponent)).map((d) => d.componentInstance as DynamicFormComponent);
  const form = (id: string, nth = 0) => forms().filter((f) => (f.schema() as { id: string }).id === id)[nth];
  /** As the library does: it writes in the object it has and gives that same object back. */
  const write = async (id: string, patch: object, nth = 0) => {
    const written = form(id, nth).model() as Record<string, unknown>;
    Object.assign(written, patch);
    form(id, nth).model.set({ ...written });
    await settle();
  };
  const offered = async (field: string) => (await firstValueFrom(TestBed.inject(OptionSourceRegistry).get(`drawn:${field}`)!({}))).map((o: DfOption) => o.value);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const keep = () => q('[data-testid="panel-keep"]')!.click();
  const kept = () => ref.close.mock.calls.at(-1)![0] as { scene: FilmScene; also: number[] };

  const create = async () => {
    fixture = TestBed.createComponent(ScenePanelComponent);
    await settle();
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    assistant = true;
    paths = { [SUGGEST_PATH]: { post: {} } };
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    TestBed.configureTestingModule({
      providers: [provideAppDynamicForms({ lang: 'en' }), PictureQueue, { provide: AvailabilityStore, useValue: { available: () => assistant } }, { provide: DrawnVideosApi, useValue: api }, { provide: ApiService, useValue: server }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: ref }],
    });
    await create();
  });

  it('titles its window with the number and the time of the scene', () => {
    // the word is in whatever language the test run has; the number and the time are the scene's
    expect(ref.setTitle).toHaveBeenCalledWith(expect.stringContaining(` ${data.number} · ${data.at}`));
  });

  it('shows the line, and offers no shot of the scenes beside', async () => {
    expect(q('[data-testid="panel-line"]')!.textContent).toContain('I walk');
    expect(await offered('shot')).toEqual(['close', 'orbit']);
    expect(await offered('word')).toEqual(['', 'i', 'walk']);
    expect(q('[data-testid="more"]')!.hasAttribute('open')).toBe(false);
    expect(api.preview).not.toHaveBeenCalled();
  });

  it('keeps every thing in any place, and offers every one there', async () => {
    await write('drawn-scene', { set: 'room' });
    expect(q('[data-testid="thing-cloud"]')).not.toBeNull();
    const add = (form('drawn-thing-add').schema() as { fields: { options: DfOption[] }[] }).fields[0].options.map((o) => o.value);
    expect(add).toEqual(data.look.pieces.map((piece) => piece.name).filter((name) => !['figure', 'cloud'].includes(name)));
    keep();
    expect(kept().scene).toMatchObject({ set: 'room', objects: ['figure', 'cloud'], does: 'walk' });
  });

  it('gives a row to each thing, adds one and gives it its movement', async () => {
    expect(q('[data-testid="thing-clock"]')).toBeNull();
    await write('drawn-thing-add', { add: 'clock' });
    expect(q('[data-testid="thing-clock"]')).not.toBeNull();
    // the figure's row is the first form, the clock's the second: the cloud has no movements
    await write('drawn-thing', { act: 'runs-back' }, 1);
    keep();
    expect(kept().scene).toMatchObject({ objects: ['figure', 'cloud', 'clock'], acts: { clock: 'runs-back' }, does: 'walk' });
    expect(q('[data-testid="thing-cloud"] dynamic-form')).toBeNull();
  });

  it('moves a thing up, but not over the figure, and takes one off', async () => {
    await write('drawn-thing-add', { add: 'clock' });
    expect(q('[data-testid="thing-cloud"] [data-testid="thing-up"]')).toBeNull();
    q('[data-testid="thing-clock"] [data-testid="thing-up"]')!.click();
    await settle();
    q('[data-testid="thing-figure"] [data-testid="thing-off"]')!.click();
    await settle();
    keep();
    expect(kept().scene.objects).toEqual(['clock', 'cloud']);
    expect(kept().scene.does).toBeUndefined();
  });

  it('rewrites the phrase, also where the line comes back, and offers only its words in large', async () => {
    expect(q('[data-testid="phrase-sung"]')).toBeNull();
    await write('drawn-phrase', { text: 'our  night' });
    expect(await offered('word')).toEqual(['', 'our', 'night']);
    await write('drawn-phrase-also', { also: true });
    keep();
    expect(kept().scene.text).toBe('our night');
    expect(kept().also).toEqual([2]);
  });

  it('writes nothing, and goes back to what is sung', async () => {
    q('[data-testid="phrase-none"]')!.click();
    await settle();
    keep();
    expect(kept().scene.text).toBe('');
    q('[data-testid="phrase-sung"]')!.click();
    await settle();
    keep();
    expect('text' in kept().scene).toBe(false);
  });

  it('draws how it would look a moment after a choice, and says beside the phrase that it does not fit', async () => {
    api.preview.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: { error: { message: 'the plan cannot be drawn: scene 1: 40 words do not fit in the time of its line: 8 fit' } } })));
    vi.useFakeTimers();
    form('drawn-phrase').model.set({ text: 'a a a' });
    fixture.detectChanges();
    expect(api.preview).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    vi.useRealTimers();
    await settle();
    expect(api.preview).toHaveBeenCalledWith('p', expect.objectContaining({ scenes: expect.arrayContaining([expect.objectContaining({ text: 'a a a' })]) }), 22.5);
    expect(q('[data-testid="phrase-problem"]')!.textContent).toContain('8');
    expect(q<HTMLTextAreaElement>('app-drawn-phrase textarea')!.value).toBe('a a a');
    expect(q<HTMLButtonElement>('[data-testid="panel-keep"]')!.disabled).toBe(true);
  });

  it('takes what the server proposes for a sentence, says what changed and what cannot be shown', async () => {
    expect(q<HTMLButtonElement>('[data-testid="say-send"]')!.disabled).toBe(true);
    await say('  a dragon at night by the clock ');
    expect(api.suggest).toHaveBeenCalledWith('p', 0, 'a dragon at night by the clock');
    expect(q('[data-testid="say-left-out"]')!.textContent!.trim()).toBe('No he sabido hacer: a dragon, a train');
    expect(q('[data-testid="say-changed"]')!.textContent).toContain('el lugar, la luz, las cosas, lo que hacen las cosas');
    // the cloud does not go in the room
    expect(q('[data-testid="thing-cloud"]')).toBeNull();
    keep();
    expect(kept().scene).toMatchObject({ set: 'room', light: 'night', objects: ['figure', 'clock'], acts: { clock: 'runs-back' } });
  });

  it('keeps what the person had changed and the proposal does not touch', async () => {
    await write('drawn-phrase', { text: 'our night' });
    await say('at night');
    keep();
    expect(kept().scene).toMatchObject({ light: 'night', text: 'our night' });
  });

  it('undoes the proposal, until the person chooses something else', async () => {
    await say('at night');
    q('[data-testid="say-undo"]')!.click();
    await settle();
    expect(q('[data-testid="say-changed"]')).toBeNull();
    expect(q('[data-testid="thing-cloud"]')).not.toBeNull();
    keep();
    expect(kept().scene).toMatchObject({ set: 'street', light: 'day', objects: ['figure', 'cloud'] });
    await say('at night');
    await write('drawn-scene', { light: 'day' });
    expect(q('[data-testid="say-undo"]')).toBeNull();
  });

  it('offers no box for words with a server that cannot propose', async () => {
    expect(q('[data-testid="say-text"]')).not.toBeNull();
    fixture.destroy();
    TestBed.resetTestingModule();
    paths = { '/api/music-motion/pieces/{id}/film-plan': { put: {} } };
    TestBed.configureTestingModule({
      providers: [provideAppDynamicForms({ lang: 'en' }), PictureQueue, { provide: AvailabilityStore, useValue: { available: () => true } }, { provide: DrawnVideosApi, useValue: api }, { provide: ApiService, useValue: server }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: ref }],
    });
    await create();
    expect(q('app-drawn-say')).toBeNull();
  });

  it('keeps the picture out of what scrolls, and says when a new one could not be drawn', async () => {
    expect(q('.scroll app-drawn-preview-picture')).toBeNull();
    expect(q('.head app-drawn-preview-picture')).not.toBeNull();
    api.preview.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    vi.useFakeTimers();
    form('drawn-scene').model.set({ set: 'street', light: 'night' });
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    vi.useRealTimers();
    await settle();
    expect(q('[data-testid="preview-failed"]')!.textContent).toContain('No se ha podido dibujar');
    expect(q('[data-testid="preview-problem"]')).toBeNull();
  });

  it('says when what was proposed is a guess, and gives the scene back with Undo', async () => {
    const guess = () => q('[data-testid="say-guessed"]');
    await say('at night');
    expect(guess()).toBeNull();
    // what the server answers as it is saved is not a change, so the guess moves the shot
    api.suggest.mockReturnValueOnce(of({ scene: { ...proposed, shot: 'orbit' }, left_out: [], guessed: true }));
    await say('more romantic');
    expect(guess()).not.toBeNull();
    q('[data-testid="say-undo"]')!.click();
    await settle();
    expect(guess()).toBeNull();
    keep();
    // Undo goes back to how it was before the guess: what the sentence before put is still there
    expect(kept().scene).toMatchObject({ shot: 'close', light: 'night' });
  });

  it('says that there is no assistant when the server says so', async () => {
    api.suggest.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })));
    await say('at night');
    expect(q('[data-testid="say-failed"]')!.textContent).toContain('no hay asistente');
    expect(q('[data-testid="say-changed"]')).toBeNull();
  });

  it('does not have the field without an assistant', async () => {
    assistant = false;
    await create();
    expect(q('app-drawn-say')).toBeNull();
    expect(q('[data-testid="panel-line"]')).not.toBeNull();
  });

  it('gives a scene a letter of its own and goes back to that of the video', async () => {
    const lettering = { fonts: [{ name: 'inter', title: 'Inter', weights: [400] }], colors: [], sizes: [], places: [], enters: [], bigs: [], own: { font: 'space-grotesk' } };
    Object.assign(data.look, { lettering });
    await create();
    expect(q('[data-testid="letter-follows"]')).not.toBeNull();
    q('[data-testid="font-inter"]')!.click();
    await settle();
    keep();
    expect(kept().scene.lettering).toEqual({ font: 'inter' });
    q('[data-testid="letter-as-video"]')!.click();
    await settle();
    keep();
    expect('lettering' in kept().scene).toBe(false);
    delete (data.look as { lettering?: unknown }).lettering;
  });

  it('says at once that a third thing cannot act, and takes it back when one is left alone', async () => {
    const lamp = choice('lamp', 'Farola', { sets: ['street'], acts: [choice('flickers', 'Parpadea')] });
    const house = choice('house', 'Casa', { sets: ['street'], acts: [choice('goes-on', 'Se enciende')] });
    data.look.pieces.push(lamp as never, house as never);
    await create();
    for (const add of ['clock', 'lamp', 'house']) await write('drawn-thing-add', { add });
    // the figure's row is first, then those that move: the cloud has no movements
    await write('drawn-thing', { act: 'stops' }, 1);
    await write('drawn-thing', { act: 'flickers' }, 2);
    expect(q('[data-testid="too-many-acting"]')).toBeNull();
    await write('drawn-thing', { act: 'goes-on' }, 3);
    expect(q('[data-testid="too-many-acting"]')!.textContent).toContain('solo pueden actuar dos cosas');
    expect(q<HTMLButtonElement>('[data-testid="panel-keep"]')!.disabled).toBe(true);
    // taking off a thing that acts leaves two
    q('[data-testid="thing-lamp"] [data-testid="thing-off"]')!.click();
    await settle();
    expect(q('[data-testid="too-many-acting"]')).toBeNull();
    keep();
    expect(kept().scene.acts).toEqual({ clock: 'stops', house: 'goes-on' });
    data.look.pieces.splice(-2);
  });

  it('gives nothing back when it is cancelled', () => {
    q('[data-testid="panel-cancel"]')!.click();
    expect(ref.close).toHaveBeenCalledWith(undefined);
  });

  describe('with a server that makes movements from a sentence', () => {
    const written = signal(true);
    const jobs = { ask: vi.fn(), job: vi.fn(() => of(null)), stop: vi.fn(() => of(null)), video: vi.fn(() => of(new Blob(['v']))) };
    const mine = signal([{ id: 'g1', does: 'mine:g1', title: 'Limp' }]);
    const gestures = { list: mine, load: vi.fn(async () => undefined) };
    const options = () => (form('drawn-thing').schema() as { fields: { options: DfOption[] }[] }).fields[0].options.map((o) => o.value);

    beforeEach(async () => {
      fixture.destroy();
      TestBed.resetTestingModule();
      written.set(true);
      TestBed.configureTestingModule({
        providers: [provideAppDynamicForms({ lang: 'en' }), PictureQueue, { provide: AvailabilityStore, useValue: { available: () => assistant } }, { provide: DrawnVideosApi, useValue: api }, { provide: ApiService, useValue: server }, { provide: FilmLooksStore, useValue: { written } }, { provide: MyGesturesStore, useValue: gestures }, { provide: GesturesApi, useValue: jobs }, { provide: ConfirmService, useValue: { ask: vi.fn(() => Promise.resolve({ confirmed: true, option: false })) } }, { provide: EnvironmentStore, useValue: { report: signal(null), refresh: async () => undefined } }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: ref }],
      });
      await create();
    });

    it('offers the person’s movements on top, and to write one with a button under the list', () => {
      expect(options()).toEqual(['mine:g1', 'walk']);
      expect(q('[data-testid="thing-figure"] [data-testid="write-movement"]')).not.toBeNull();
      expect(gestures.load).toHaveBeenCalled();
    });

    it('writes in place of the choices, and going back leaves the scene as it was', async () => {
      q('[data-testid="write-movement"]')!.click();
      await settle();
      expect(q('app-drawn-write-gesture')).not.toBeNull();
      expect(q('.body')!.hidden).toBe(true);
      expect(q('.foot')!.hidden).toBe(true);
      q('[data-testid="write-back"]')!.click();
      await settle();
      expect(q('app-drawn-write-gesture')).toBeNull();
      expect(form('drawn-thing').model()).toEqual({ act: 'walk' });
      keep();
      expect(kept().scene.does).toBe('walk');
    });

    it('takes a movement of the person, which is done in any place', async () => {
      await write('drawn-thing', { act: 'mine:g1' });
      await write('drawn-scene', { set: 'room' });
      keep();
      expect(kept().scene).toMatchObject({ does: 'mine:g1', set: 'room' });
    });

    it('tells that a movement of this scene waits, and goes back to it', async () => {
      const store = TestBed.inject(GestureJobStore);
      expect(q('[data-testid="panel-gesture"]')).toBeNull();
      store.scene.set({ pieceId: data.pieceId, index: data.index });
      store.job.set({ id: 'j1', state: 'done', say: 'limps', there: [], without: [], attempts: [{ n: 1, seed: 1, state: 'ready' }], notes: [] } as unknown as GestureJob);
      await settle();
      expect(q('[data-testid="panel-gesture"]')!.textContent).toMatch(/waiting|espera/);
      q('[data-testid="panel-gesture-back"]')!.click();
      await settle();
      expect(q('app-drawn-write-gesture')).not.toBeNull();
    });

    it('lets the movement that waits be discarded, and the notice goes', async () => {
      const store = TestBed.inject(GestureJobStore);
      store.scene.set({ pieceId: data.pieceId, index: data.index });
      store.job.set({ id: 'j1', state: 'done', say: 'limps', there: [], without: [], attempts: [{ n: 1, seed: 1, state: 'ready' }], notes: [] } as unknown as GestureJob);
      await settle();
      q('[data-testid="panel-gesture"] [data-testid="discard-gesture"]')!.click();
      await settle();
      expect(store.job()).toBeNull();
      expect(store.pending()).toBeNull();
    });

    it('says nothing of the movement of another scene', async () => {
      const store = TestBed.inject(GestureJobStore);
      store.scene.set({ pieceId: data.pieceId, index: data.index + 1 });
      store.job.set({ id: 'j1', state: 'making', attempts: [] } as unknown as GestureJob);
      await settle();
      expect(q('[data-testid="panel-gesture"]')).toBeNull();
    });

    it('closes towards Environment keeping what was chosen', async () => {
      await write('drawn-scene', { set: 'room' });
      q('[data-testid="write-movement"]')!.click();
      await settle();
      fixture.debugElement.query((e) => e.name === 'app-drawn-write-gesture').componentInstance.environment.emit();
      expect(ref.close).toHaveBeenCalledWith(expect.objectContaining({ goTo: '/environment', scene: expect.objectContaining({ set: 'room', does: 'walk' }) }));
    });

    it('shows nothing of it with an older server', async () => {
      written.set(false);
      await settle();
      expect(options()).toEqual(['walk']);
      expect(q('[data-testid="write-movement"]')).toBeNull();
    });
  });
});

