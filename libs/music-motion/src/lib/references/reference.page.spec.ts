import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideLabForms } from '@lab/forms-kit';
import { TicketService } from '@lab/server-connection';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { MUSIC_MOTION_OPTIONS } from '../core/options';
import { AnimationFailure, type Rhythm, type Shot, type Analysis, type AnimationPort, type Preset, type Reference } from '@lab/animation-core';
import { DesignStub } from './reference.page.fixture';
import { ANIMATION } from '../animation/tokens';
import { stubStorage } from '../../testing/memory-storage';
import { ReferencePage } from './reference.page';

const analysis = (extra: Partial<Analysis> = {}): Analysis => ({
  duration: 90,
  fps: 30,
  width: 1280,
  height: 720,
  frames: ['/f/1.jpg', '/f/2.jpg'],
  colours: [{ hex: '#e63946', share: 0.4 }, { hex: '#264653', share: 0.3 }],
  thirds: [[{ hex: '#e63946', share: 0.5 }], [{ hex: '#264653', share: 0.5 }], [{ hex: '#e9c46a', share: 0.5 }]],
  cuts: 24,
  meanShot: 3.75,
  tempo: 112,
  key: 'A minor',
  description: 'Warm colours on a dark ground.',
  ...extra,
});
const ready = (extra: Partial<Reference> = {}): Reference => ({ id: 'ref-1', title: 'A good video', notes: 'fast cuts', tags: ['pop'], state: 'ready', createdAt: 1, source: 'https://youtu.be/x', analysis: analysis(), ...extra });
const preset = (extra: Partial<Preset> = {}): Preset => ({ id: 'p1', name: 'Warm pop', referenceId: 'ref-1', createdAt: 1, design: DesignStub, rhythm: 6, parts: [], adjustments: [], ...extra });

const settle = async (fixture: ComponentFixture<unknown>) => {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
};

async function create(read: () => unknown, overrides: Partial<AnimationPort> = {}, lang: 'es' | 'en' = 'en', features: string[] = []) {
  stubStorage();
  const list = new BehaviorSubject<readonly Reference[]>([]);
  const port = { reference: read, catalog: () => of({ features }), references: () => list.asObservable(), editReference: vi.fn((_id: string, p: object) => of({ ...ready(), ...p })), makePreset: vi.fn(() => of(preset())), learnings: () => of([]), ...overrides } as unknown as AnimationPort;
  TestBed.configureTestingModule({
    providers: [
      { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } },
      provideRouter([]),
      provideLabForms({ lang }),
      { provide: ANIMATION, useValue: port },
      { provide: TicketService, useValue: { withTicket: (u: string) => `${u}?ticket=T` } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['id', 'ref-1']]) } } },
    ],
  });
  const fixture = TestBed.createComponent(ReferencePage);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, port: port as unknown as { editReference: ReturnType<typeof vi.fn>; makePreset: ReturnType<typeof vi.fn> }, list, text: () => el.textContent ?? '' };
}
const get = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`);

describe('ReferencePage', () => {
  it('shows what the server read: the key frames with the ticket, the colours of the video and of each third, the facts and the description', async () => {
    const { el } = await create(() => of(ready()));
    expect(get(el, 'big-frame')!.getAttribute('src')).toBe('/f/1.jpg?ticket=T');
    expect(el.querySelectorAll('[data-testid="frames"] img')).toHaveLength(2);
    expect(el.querySelectorAll('[data-testid="colours"] .swatch')).toHaveLength(2 + 3);
    expect(get(el, 'third-1')).not.toBeNull();
    const facts = get(el, 'facts')!.textContent!;
    for (const part of ['1:30', '1280×720', '24', '3.75', '112', 'A minor']) expect(facts).toContain(part);
    expect(get(el, 'description')!.textContent).toContain('Warm colours on a dark ground.');
    expect(get(el, 'origin')!.textContent).toContain('https://youtu.be/x');
  });

  it('shows another key frame when it is chosen', async () => {
    const { fixture, el } = await create(() => of(ready()));
    el.querySelectorAll<HTMLButtonElement>('[data-testid="frames"] button')[1].click();
    await settle(fixture);
    expect(get(el, 'big-frame')!.getAttribute('src')).toBe('/f/2.jpg?ticket=T');
  });

  it('says why there is no description, and leaves out the tempo and key it does not have', async () => {
    const { el } = await create(() => of(ready({ analysis: analysis({ description: undefined, descriptionNote: 'there is no vision model', tempo: undefined, key: undefined }) })));
    expect(get(el, 'no-description')!.textContent).toContain('there is no vision model');
    expect(get(el, 'tempo')).toBeNull();
    expect(get(el, 'key')).toBeNull();
  });

  it('says it is analysing, follows it until it is ready and then shows the analysis', async () => {
    const analysing = ready({ state: 'analysing', analysis: undefined });
    const { fixture, el, list } = await create(() => of(analysing));
    // the list starts empty, before its first read: that is not "gone"
    expect(get(el, 'missing')).toBeNull();
    expect(get(el, 'analysing')).not.toBeNull();
    expect(get(el, 'analysis')).toBeNull();
    expect((get(el, 'make-preset') as HTMLButtonElement).disabled).toBe(true);
    expect(get(el, 'not-ready')).not.toBeNull();
    list.next([ready()]);
    await settle(fixture);
    expect(get(el, 'analysing')).toBeNull();
    expect(get(el, 'analysis')).not.toBeNull();
    expect((get(el, 'make-preset') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says the reference is gone when the server says so while it was being followed', async () => {
    let first = true;
    const { fixture, el, list } = await create(() => (first ? ((first = false), of(ready({ state: 'analysing', analysis: undefined }))) : throwError(() => new AnimationFailure('missing', 'gone'))));
    list.next([]);
    await settle(fixture);
    expect(get(el, 'missing')).not.toBeNull();
  });

  it('shows the reason a reference failed', async () => {
    const { el } = await create(() => of(ready({ state: 'failed', error: 'no video stream', analysis: undefined })));
    expect(get(el, 'failed')!.textContent).toContain('no video stream');
  });

  it('shows an uploaded video as such', async () => {
    const { el } = await create(() => of(ready({ source: undefined })));
    expect(get(el, 'origin')!.textContent).toContain('Uploaded video');
  });

  it('edits the title, the notes and the tags and shows what the server saved', async () => {
    const { fixture, el, port } = await create(() => of(ready()));
    const title = el.querySelector<HTMLInputElement>('input[id*="_input_title_"]')!;
    expect(title.value).toBe('A good video');
    title.value = 'Renamed';
    title.dispatchEvent(new Event('input'));
    const tags = el.querySelector<HTMLInputElement>('input[id*="_input_tags_"]')!;
    expect(tags.value).toBe('pop');
    tags.value = 'pop, fast';
    tags.dispatchEvent(new Event('input'));
    await settle(fixture);
    (get(el, 'save') as HTMLButtonElement).click();
    await settle(fixture);
    expect(port.editReference).toHaveBeenCalledWith('ref-1', { title: 'Renamed', notes: 'fast cuts', tags: ['pop', 'fast'] });
    expect(get(el, 'saved')).not.toBeNull();
    expect(el.querySelector('h1')!.textContent).toContain('Renamed');
  });

  it('does not save an empty title', async () => {
    const { fixture, el } = await create(() => of(ready()));
    const title = el.querySelector<HTMLInputElement>('input[id*="_input_title_"]')!;
    title.value = '';
    title.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect((get(el, 'save') as HTMLButtonElement).disabled).toBe(true);
  });

  it('makes a style and shows what had to be adjusted of the video\'s colours', async () => {
    const { fixture, el, port } = await create(() => of(ready()), { makePreset: vi.fn(() => of(preset({ adjustments: ['accent #333 became #ff5a3c'] }))) });
    (get(el, 'make-preset') as HTMLButtonElement).click();
    await settle(fixture);
    expect(port.makePreset).toHaveBeenCalledWith('ref-1');
    expect(get(el, 'made')!.textContent).toContain('Warm pop');
    expect(get(el, 'adjustments')!.textContent).toContain('accent #333 became #ff5a3c');
  });

  it('shows the server\'s reason when it cannot make the style', async () => {
    const { fixture, el } = await create(() => of(ready()), { makePreset: () => throwError(() => new AnimationFailure('refused', 'the reference is not ready')) });
    (get(el, 'make-preset') as HTMLButtonElement).click();
    await settle(fixture);
    expect(get(el, 'make-refused')!.textContent).toContain('the reference is not ready');
  });

  it('says the reference does not exist, or why it could not be read', async () => {
    const gone = await create(() => throwError(() => new AnimationFailure('missing', 'reference not found')));
    expect(get(gone.el, 'missing')!.textContent).toContain('no longer exists');
    TestBed.resetTestingModule();
    const broken = await create(() => throwError(() => new AnimationFailure('other', 'down')));
    expect(get(broken.el, 'reason')!.textContent).toContain('down');
  });

  it('speaks Spanish when the language is Spanish', async () => {
    const { text } = await create(() => of(ready()), {}, 'es');
    expect(text()).toContain('Fotogramas clave');
    expect(text()).toContain('Hacer un estilo con ella');
  });

  it('opens the address of the video in another tab, and shows an uploaded one as plain text', async () => {
    const { el } = await create(() => of(ready()));
    const a = get(el, 'origin')!.querySelector<HTMLAnchorElement>('a')!;
    expect(a.getAttribute('href')).toBe('https://youtu.be/x');
    expect(a.target).toBe('_blank');
    expect(a.rel).toContain('noopener');
    TestBed.resetTestingModule();
    const uploaded = await create(() => of(ready({ source: undefined })));
    expect(get(uploaded.el, 'origin')!.querySelector('a')).toBeNull();
  });


  describe('the rhythm sheet, the shots and breaking down again', () => {
    const FEATURES = ['reference-breakdown'];
    const RHYTHM: Rhythm = { cutsPerMinute: [8.1, 3.7, 8.1], firstCut: 32.5, burst: { start: 67, end: 77, cuts: 10 }, hold: { start: 141, end: 196.3 }, longestShot: 55.3, medianShot: 1.4, medianShotByThird: [0.5, 2.4, 1.9], beatCutShare: 0, staticShare: 0.14 };
    const SHOTS: Shot[] = [
      { index: 0, start: 0, end: 30, motion: 0.4, colour: '#e63946' },
      { index: 1, start: 30, end: 60, motion: 0.01, colour: '#264653', beatCut: true },
      { index: 2, start: 60, end: 90, motion: 0.9, colour: '#e9c46a', beatCut: false },
    ];
    const READ: Shot[] = SHOTS.map((s, i) => ({ ...s, read: { subject: (['typography', 'figure', 'unknown'] as const)[i], text: i === 0 ? 'block' : 'none', textSize: i === 0 ? 'huge' : 'unknown', entrance: i === 0 ? 'letter' : 'cut', camera: i === 1 ? 'zoom' : 'static' } }));
    const withSheet = (extra: Partial<Analysis> = {}) => ready({ analysis: analysis({ shots: SHOTS, rhythm: RHYTHM, rhythmText: 'Cuts: 8.1, 3.7, 8.1/min by thirds.', breakdownState: 'done', ...extra }) });
    const text = (el: HTMLElement, id: string) => get(el, id)!.textContent!.replace(/\s+/g, ' ').trim();

    it('shows the numbers of the sheet as a list, the paragraph of the server and the state', async () => {
      const { el } = await create(() => of(withSheet()), {}, 'en', FEATURES);
      expect(text(el, 'rhythm-cuts')).toContain('8.1 · 3.7 · 8.1');
      expect(text(el, 'rhythm-first-cut')).toContain('32.5 s');
      expect(text(el, 'rhythm-burst')).toContain('1:07–1:17 (10 cuts)');
      expect(text(el, 'rhythm-hold')).toContain('55.3 s at 2:21');
      expect(text(el, 'rhythm-median')).toContain('1.4 s');
      expect(text(el, 'rhythm-median-thirds')).toContain('0.5 s · 2.4 s · 1.9 s');
      expect(text(el, 'rhythm-beat-share')).toContain('0 %');
      expect(text(el, 'rhythm-beat-share')).toContain('As good as the beat tracker');
      expect(text(el, 'rhythm-static')).toContain('14 %');
      expect(get(el, 'rhythm-text-led')).toBeNull();
      expect(text(el, 'rhythm-text')).toContain('Cuts: 8.1, 3.7, 8.1/min by thirds.');
      expect(get(el, 'rhythm-text')!.querySelector('blockquote')!.getAttribute('lang')).toBe('en');
      expect(text(el, 'breakdown-state')).toBe('Shots read');
    });

    it('draws a strip with a bar for every shot, scaled to the duration, with a tooltip and a notch for a cut on the beat', async () => {
      const { el } = await create(() => of(withSheet()), {}, 'en', FEATURES);
      const bars = [...el.querySelectorAll<HTMLElement>('[data-testid="shot"]')];
      expect(bars).toHaveLength(3);
      expect(bars.map((b) => b.style.left)).toEqual(['0%', '33.333%', '66.667%']);
      expect(bars.map((b) => b.classList.contains('beat'))).toEqual([false, true, false]);
      expect(bars[0].style.getPropertyValue('--shot-colour')).toBe('#e63946');
      expect(bars[1].getAttribute('title')).toBe('Shot 2 · 0:30–1:00 · static · cut on the beat');
      expect(bars[2].getAttribute('title')).toBe('Shot 3 · 1:00–1:30 · moves 0.90');
      expect(bars[0].querySelector('.glyph')).toBeNull();
      expect(get(el, 'glyph-legend')).toBeNull();
    });

    it('shows a letter and the reading of each read shot, a legend of the letters, the text-led share and the counts', async () => {
      const read = withSheet({ shots: READ, rhythm: { ...RHYTHM, textLedShare: 0.5, entrances: { letter: 12, word: 31, cut: 1 }, subjects: { typography: 38, figure: 9 } } });
      const { el } = await create(() => of(read), {}, 'en', FEATURES);
      const bars = [...el.querySelectorAll<HTMLElement>('[data-testid="shot"]')];
      expect(bars.map((b) => b.querySelector('.glyph')?.textContent)).toEqual(['T', '●', '?']);
      expect(bars[0].getAttribute('title')).toContain('text; a block of text, huge; letter by letter; static camera');
      expect(bars[2].getAttribute('title')).not.toContain('unknown');
      expect(get(el, 'glyph-legend')!.querySelectorAll('li')).toHaveLength(8);
      expect(text(el, 'rhythm-text-led')).toContain('50 %');
      expect(text(el, 'rhythm-entrances')).toContain('word by word 31 · letter by letter 12 · cut 1');
      expect(text(el, 'rhythm-subjects')).toContain('text 38 · a figure 9');
    });

    it('is in Spanish with the page in Spanish', async () => {
      const { el } = await create(() => of(withSheet()), {}, 'es', FEATURES);
      expect(text(el, 'rhythm-burst')).toContain('1:07–1:17 (10 cortes)');
      expect(text(el, 'breakdown-state')).toBe('Planos leídos');
      expect(get(el, 'shot-legend')!.textContent).toContain('altura de la barra');
    });

    it('shows the note of a reading that was skipped, and the rest of the analysis as before without a sheet', async () => {
      const skipped = ready({ analysis: analysis({ breakdownState: 'skipped', breakdownNote: 'there is no vision model to read the shots' }) });
      const { el } = await create(() => of(skipped), {}, 'en', FEATURES);
      expect(text(el, 'breakdown-state')).toBe('Reading skipped');
      expect(text(el, 'breakdown-note')).toContain('no vision model');
      expect(get(el, 'no-sheet')).not.toBeNull();
      expect(get(el, 'no-shots')).not.toBeNull();
      expect(get(el, 'facts')).not.toBeNull();
      expect(get(el, 'description')).not.toBeNull();
    });

    it('shows nothing of the breakdown for an old reference on a server that does not break references down', async () => {
      const { el } = await create(() => of(ready()), {}, 'en', []);
      expect(get(el, 'breakdown')).toBeNull();
      expect(get(el, 'break-down')).toBeNull();
      expect(get(el, 'facts')).not.toBeNull();
    });

    it('breaks the reference down again with the choice to read the shots, and follows it until it is done', async () => {
      const list = [withSheet({ breakdownState: 'done' })];
      const pending = ready({ analysis: analysis({ breakdownState: 'pending' }) });
      // the port puts the reference in its list as it answers, which is where the page follows it
      const holder: { refs?: BehaviorSubject<readonly Reference[]> } = {};
      const breakdownReference = vi.fn(() => {
        holder.refs!.next([pending]);
        return of(pending);
      });
      const { el, fixture, list: refs } = await create(() => of(list[0]), { breakdownReference } as Partial<AnimationPort>, 'en', FEATURES);
      holder.refs = refs;
      get(el, 'read-shots')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle(fixture);
      (get(el, 'break-down') as HTMLButtonElement).click();
      await settle(fixture);
      expect(breakdownReference).toHaveBeenCalledWith('ref-1', false);
      expect(text(el, 'breakdown-state')).toBe('Waiting to be read');
      expect((get(el, 'break-down') as HTMLButtonElement).disabled).toBe(true);
      expect(text(el, 'break-down')).toBe('Breaking down…');
      refs.next([ready({ analysis: analysis({ breakdownState: 'reading' }) })]);
      await settle(fixture);
      expect(text(el, 'breakdown-state')).toBe('Reading the shots');
      refs.next([withSheet({ shots: READ, breakdownState: 'done' })]);
      await settle(fixture);
      expect(text(el, 'breakdown-state')).toBe('Shots read');
      expect(el.querySelectorAll('[data-testid="shot"] .glyph')).toHaveLength(3);
      expect((get(el, 'break-down') as HTMLButtonElement).disabled).toBe(false);
    });

    it('reads the shots by default', async () => {
      const breakdownReference = vi.fn(() => of(ready({ analysis: analysis({ breakdownState: 'pending' }) })));
      const { el, fixture } = await create(() => of(withSheet()), { breakdownReference } as Partial<AnimationPort>, 'en', FEATURES);
      expect((get(el, 'read-shots') as HTMLInputElement).checked).toBe(true);
      (get(el, 'break-down') as HTMLButtonElement).click();
      await settle(fixture);
      expect(breakdownReference).toHaveBeenCalledWith('ref-1', true);
    });

    it('is disabled for a reference made from an uploaded video, saying why', async () => {
      const uploaded = withSheet();
      const { source: _gone, ...noAddress } = uploaded;
      const { el } = await create(() => of(noAddress as Reference), {}, 'en', FEATURES);
      expect((get(el, 'break-down') as HTMLButtonElement).disabled).toBe(true);
      expect(text(el, 'break-uploaded')).toContain('uploaded video');
    });

    it('shows the server\'s reason when it refuses, and can try again', async () => {
      const breakdownReference = vi.fn(() => throwError(() => new AnimationFailure('busy', 'a breakdown is running')));
      const { el, fixture } = await create(() => of(withSheet()), { breakdownReference } as Partial<AnimationPort>, 'en', FEATURES);
      (get(el, 'break-down') as HTMLButtonElement).click();
      await settle(fixture);
      expect(text(el, 'break-refused')).toContain('a breakdown is running');
      expect((get(el, 'break-down') as HTMLButtonElement).disabled).toBe(false);
    });

    it('is not offered for a reference that is not ready', async () => {
      const { el } = await create(() => of(ready({ state: 'failed', error: 'no video stream', analysis: undefined })), {}, 'en', FEATURES);
      expect(get(el, 'break-down')).toBeNull();
    });
  });
});
