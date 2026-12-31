import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { of, throwError } from 'rxjs';

import { EnvironmentStore } from '../../../../core/environment.store';
import { provideAppDynamicForms } from '../../../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../../../drawn-videos.api';
import { LookDetail } from '../../../drawn-videos.types';
import { GESTURE_JOB_KEY, GESTURE_POLL_MS, GestureJobStore } from '../../../gestures/gesture-job.store';
import { GesturesApi } from '../../../gestures/gestures.api';
import { GestureJob } from '../../../gestures/gestures.types';
import { MyGesturesStore } from '../../../gestures/my-gestures.store';
import { WriteGestureComponent, cutShort } from './write-gesture.component';

const t = (name: string) => ({ es: name, en: name });
const look = {
  name: 'miniature',
  pieces: [],
  sets: [{ name: 'street', title: t('Street') }],
  gestures: [
    { name: 'walk', title: t('Walks') },
    { name: 'sit', title: t('Sits down'), sets: ['room'] },
  ],
} as unknown as LookDetail;

const attempt = (n: number, state = 'ready', extra: object = {}) => ({ n, seed: n, state, ...(state === 'ready' ? { preview: `/api/music-motion/gestures/jobs/j1/attempts/${n}/preview` } : {}), ...extra });
const job = (extra: object = {}) =>
  ({
    id: 'j1',
    state: 'done',
    say: 'walks with a limp and stops to look back at the sea',
    look: 'miniature',
    seconds: 9,
    understood: { en: 'a person limps', you: 'a person limps' },
    there: [],
    without: [],
    attempts: [attempt(1), attempt(2), attempt(3)],
    notes: [],
    started_at: '',
    ...extra,
  }) as unknown as GestureJob;

describe('WriteGestureComponent', () => {
  let fixture: ComponentFixture<WriteGestureComponent>;
  const gesture = { id: 'g1', does: 'mine:g1', title: 'Limp' };
  const api = {
    ask: vi.fn(() => of(job())),
    job: vi.fn(() => of(job())),
    stop: vi.fn(() => of(null as GestureJob | null)),
    keep: vi.fn(() => of(gesture)),
    list: vi.fn(() => of([])),
    video: vi.fn(() => of(new Blob(['v']))),
  };
  const report = signal<{ gestures?: unknown[] } | null>({ gestures: [{ name: 'm' }] });
  const env = { report, refresh: vi.fn(async () => undefined) };
  const used = vi.fn();
  const back = vi.fn();
  const toEnvironment = vi.fn();

  const q = <T extends HTMLElement = HTMLElement>(sel: string) => (fixture.nativeElement as HTMLElement).querySelector<T>(sel);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const write = async (id: string, patch: object) => {
    const form = fixture.debugElement.queryAll(By.directive(DynamicFormComponent)).map((d) => d.componentInstance as DynamicFormComponent).find((f) => (f.schema() as { id: string }).id === id)!;
    const written = form.model() as Record<string, unknown>;
    Object.assign(written, patch);
    form.model.set({ ...written });
    await settle();
  };
  const click = async (sel: string) => {
    q(sel)!.click();
    await settle();
  };
  const create = async () => {
    fixture = TestBed.createComponent(WriteGestureComponent);
    fixture.componentRef.setInput('look', look);
    fixture.componentRef.setInput('scene', { pieceId: 'p', index: 3 });
    fixture.componentRef.setInput('seconds', 9);
    fixture.componentInstance.use.subscribe(used);
    fixture.componentInstance.back.subscribe(back);
    fixture.componentInstance.environment.subscribe(toEnvironment);
    await settle();
  };
  const ask = async (say: string) => {
    await write('drawn-gesture', { say });
    await click('[data-testid="gesture-send"]');
  };

  /** Presses the small picture of an attempt, once it has come. */
  const seeLarge = async (n: number) => {
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(q(`[data-testid="attempt-${n}"] video`)).not.toBeNull();
    });
    await click(`[data-testid="attempt-${n}"] [data-testid="gesture-video"]`);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    URL.createObjectURL = vi.fn(() => 'blob:video');
    URL.revokeObjectURL = vi.fn();
    report.set({ gestures: [{ name: 'm' }] });
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideAppDynamicForms({ lang: 'en' }), { provide: GesturesApi, useValue: api }, { provide: DrawnVideosApi, useValue: {} }, { provide: EnvironmentStore, useValue: env }],
    });
  });

  it('asks for the sentence with the look and the time of the scene, and shows the attempts', async () => {
    await create();
    await ask('walks with a limp');
    expect(api.ask).toHaveBeenCalledWith({ say: 'walks with a limp', look: 'miniature', seconds: 9 });
    expect(q('[data-testid="understood"]')!.textContent).toContain('a person limps');
    // they come one at a time
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('video').length).toBe(3);
    });
    expect(q('[data-testid="built-with"]')!.textContent).toContain('Built with Meta Llama 3');
  });

  it('keeps one with the sentence cut short as its name and puts it in the scene', async () => {
    await create();
    await ask('walks with a limp and stops to look back at the sea');
    await seeLarge(2);
    await click('[data-testid="keep-attempt"]');
    await click('[data-testid="title-keep"]');
    expect(api.keep).toHaveBeenCalledWith('j1', 2, 'walks with a limp and stops to look back');
    expect(used).toHaveBeenCalledWith('mine:g1');
    expect(TestBed.inject(MyGesturesStore).list()).toEqual([gesture]);
    expect(TestBed.inject(GestureJobStore).job()).toBeNull();
    expect(localStorage.getItem(GESTURE_JOB_KEY)).toBeNull();
  });

  it('asks again with what the person corrected, in their words', async () => {
    await create();
    await ask('anda cojeando');
    await click('[data-testid="not-that"]');
    await write('drawn-understood', { understood: 'anda despacio y arrastra un pie' });
    await click('[data-testid="correct-send"]');
    expect(api.ask).toHaveBeenLastCalledWith({ say: 'walks with a limp and stops to look back at the sea', look: 'miniature', seconds: 9, understood: 'anda despacio y arrastra un pie' });
    // the request before is let go
    expect(api.stop).toHaveBeenCalledWith('j1');
  });

  it('offers first, marked, a movement there already is, and takes it with one click', async () => {
    api.ask.mockReturnValueOnce(of(job({ there: [{ name: 'walk', es: 'Camina', en: 'Walks', preview: '/api/music-motion/looks/miniature/gestures/walk/preview' }, { name: 'sit', es: 'Se sienta', en: 'Sits down' }], without: ['chair'] })));
    await create();
    await ask('sits on the chair');
    const there = q('[data-testid="there-walk"]')!;
    expect(there.querySelector('.mark')).not.toBeNull();
    expect(there.textContent).toContain('Camina');
    // apart from the attempts, which are side by side
    expect(q('.attempts [data-testid^="there-"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.attempts li')).toHaveLength(3);
    expect(q('[data-testid="gesture-without"]')!.textContent).toContain('chair');
    // every one of the look is done in any place
    expect(q<HTMLButtonElement>('[data-testid="there-sit"] [data-testid="use-there"]')!.disabled).toBe(false);
    await click('[data-testid="there-walk"] [data-testid="use-there"]');
    expect(used).toHaveBeenCalledWith('walk');
    // one was taken: nothing waits, though the attempts are still there
    expect(TestBed.inject(GestureJobStore).pending()).toBeNull();
    expect(TestBed.inject(GestureJobStore).job()).not.toBeNull();
  });

  it('shows the attempts small, and the one pressed large, where it is kept', async () => {
    await create();
    await ask('walks');
    expect(q('[data-testid="large"]')).toBeNull();
    expect(q('[data-testid="keep-attempt"]')).toBeNull();
    expect(q('[data-testid="press-one"]')).not.toBeNull();
    await seeLarge(3);
    expect(q('[data-testid="large"]')!.textContent).toContain('3');
    expect(q('[data-testid="large"] video')).not.toBeNull();
    expect(q('[data-testid="attempt-3"]')!.classList).toContain('attempt--large');
    // the picture is asked for once, small and large
    expect(api.video).toHaveBeenCalledTimes(3);
    await click('[data-testid="keep-attempt"]');
    expect(q('[data-testid="large"] dynamic-form')).not.toBeNull();
    // looking at another one leaves the name alone
    await seeLarge(1);
    expect(q('[data-testid="large"] dynamic-form')).toBeNull();
  });

  it('notes the scene it was asked for, and it waits there while it is made and until one is taken', async () => {
    const store = () => TestBed.inject(GestureJobStore);
    api.ask.mockReturnValueOnce(of(job({ state: 'making', attempts: [attempt(1, 'making')] })));
    api.job.mockReturnValue(of(job()));
    await create();
    await ask('walks');
    expect(store().scene()).toEqual({ pieceId: 'p', index: 3 });
    expect(store().pending()).toBe('working');
    await store().open();
    expect(store().pending()).toBe('choose');
    expect(JSON.parse(localStorage.getItem(GESTURE_JOB_KEY)!)).toEqual({ id: 'j1', scene: { pieceId: 'p', index: 3 } });
    api.job.mockReturnValue(of(job({ state: 'failed', attempts: [] })));
    await store().open();
    expect(store().pending()).toBeNull();
    api.job.mockImplementation(() => of(job()));
  });

  it('says what is wrong with an attempt, which can still be kept', async () => {
    api.ask.mockReturnValueOnce(of(job({ attempts: [attempt(1, 'ready', { wrong: 'the feet slide' })] })));
    await create();
    await ask('dances flamenco');
    expect(q('[data-testid="attempt-1"] mat-icon')).not.toBeNull();
    await seeLarge(1);
    expect(q('[data-testid="attempt-wrong"]')!.textContent).toContain('the feet slide');
    expect(q('[data-testid="keep-attempt"]')).not.toBeNull();
  });

  it('follows the job by steps and can stop it', async () => {
    await create();
    vi.useFakeTimers();
    try {
      api.ask.mockReturnValueOnce(of(job({ state: 'making', seconds_left: 20, attempts: [attempt(1, 'making')] })));
      await write2('walks');
      expect(q('[data-testid="gesture-progress"]')!.textContent).toContain('20 s');
      expect(q('[data-testid="keep-attempt"]')).toBeNull();
      expect(q('[data-testid="pick-attempt"]')).toBeNull();
      api.job.mockReturnValueOnce(of(job({ state: 'drawing', attempts: [attempt(1, 'drawing')] })));
      await vi.advanceTimersByTimeAsync(GESTURE_POLL_MS);
      fixture.detectChanges();
      // made and not drawn yet: it can already be kept
      q('[data-testid="pick-attempt"]')!.click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(q('[data-testid="keep-attempt"]')).not.toBeNull();
      api.stop.mockReturnValueOnce(of(job({ state: 'cancelled', attempts: [attempt(1)] })));
      q('[data-testid="gesture-stop"]')!.click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(q('[data-testid="gesture-stopped"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }

    async function write2(say: string) {
      const store = TestBed.inject(GestureJobStore);
      store.say.set(say);
      fixture.detectChanges();
      q('[data-testid="gesture-send"]')!.click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
    }
  });

  it('finds the same request when it is opened again, and after the page is loaded anew', async () => {
    await create();
    await ask('walks with a limp');
    fixture.destroy();
    await create();
    expect(api.job).toHaveBeenCalledWith('j1');
    expect(q('[data-testid="attempt-3"]')).not.toBeNull();
    expect((TestBed.inject(GestureJobStore).say())).toBe('walks with a limp');

    fixture.destroy();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideAppDynamicForms({ lang: 'en' }), { provide: GesturesApi, useValue: api }, { provide: DrawnVideosApi, useValue: {} }, { provide: EnvironmentStore, useValue: env }] });
    await create();
    expect(q('[data-testid="attempt-1"]')).not.toBeNull();
  });

  it('comes back to a job that is still running, with what is made of it', async () => {
    localStorage.setItem(GESTURE_JOB_KEY, 'j1');
    api.job.mockReturnValueOnce(of(job({ state: 'making', attempts: [attempt(1), attempt(2, 'making')] })));
    await create();
    expect(q('[data-testid="gesture-progress"]')).not.toBeNull();
    expect(q('[data-testid="attempt-1"] video')).not.toBeNull();
    expect(q('[data-testid="attempt-2"] video')).toBeNull();
    expect(api.stop).not.toHaveBeenCalled();
    await new Promise((done) => setTimeout(done, GESTURE_POLL_MS + 100));
    await settle();
    expect(q('[data-testid="gesture-progress"]')).toBeNull();
    expect(q('[data-testid="attempt-2"] video')).not.toBeNull();
  });

  it('forgets a request the server no longer has', async () => {
    localStorage.setItem(GESTURE_JOB_KEY, JSON.stringify({ id: 'old', scene: { pieceId: 'p', index: 0 } }));
    api.job.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
    await create();
    expect(localStorage.getItem(GESTURE_JOB_KEY)).toBeNull();
    expect(q('[data-testid="gesture-problem"]')).toBeNull();
  });

  it('goes back without keeping anything', async () => {
    await create();
    await ask('walks');
    await click('[data-testid="write-back"]');
    expect(back).toHaveBeenCalled();
    expect(used).not.toHaveBeenCalled();
    expect(api.keep).not.toHaveBeenCalled();
  });

  it('says what is missing when the server refuses it', async () => {
    api.ask.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503, error: { error: { message: 'missing the program kmd-generate' } } })));
    await create();
    await ask('walks');
    expect(q('[data-testid="gesture-problem"]')!.textContent).toContain('missing the program kmd-generate');
  });

  it('with the engine missing says what it needs and leads to Environment', async () => {
    report.set({ gestures: [] });
    await create();
    expect(q('[data-testid="engine-missing"]')!.textContent).toMatch(/9 GB[\s\S]*8 GB/);
    expect(q('dynamic-form')).toBeNull();
    expect(env.refresh).toHaveBeenCalled();
    await click('[data-testid="to-environment"]');
    expect(toEnvironment).toHaveBeenCalled();
  });

  it('leads to Environment too when the server refuses for something it lacks', async () => {
    api.ask.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503, error: { error: { message: 'no Chrome' } } })));
    await create();
    await ask('walks');
    await click('[data-testid="to-environment"]');
    expect(toEnvironment).toHaveBeenCalled();
  });

  it.each([
    ['  walks  ', 'walks'],
    ['walks with a limp and stops to look back at the sea', 'walks with a limp and stops to look back'],
    // never ending on a word that asks for more
    ['Baila flamenco sentado en la silla y se para a mirar atrás', 'Baila flamenco sentado en la silla'],
    ['Camina despacio por la orilla del mar y de la playa', 'Camina despacio por la orilla del mar'],
    ['Walks to the window and then sits down on the floor', 'Walks to the window and then sits down'],
    ['Anda y', 'Anda'],
    // a sentence that fits is whole, though its last word could ask for more in another one
    ['Anda un poco y se para.', 'Anda un poco y se para'],
    // a comma that fits ends it
    ['Levanta los brazos despacio, gira sobre sí y saluda', 'Levanta los brazos despacio'],
    // a first word too long to fit stays whole
    ['Supercalifragilisticoespialidosamentebailando sin parar', 'Supercalifragilisticoespialidosamentebailando'],
  ])('names a movement short and whole: %s', (say, name) => {
    expect(cutShort(say)).toBe(name);
  });
});
