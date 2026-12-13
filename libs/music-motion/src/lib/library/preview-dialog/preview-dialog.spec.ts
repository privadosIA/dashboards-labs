import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';
import { provideLabForms } from '@lab/forms-kit';

import { InMemoryAnimation } from '../../animation/in-memory.adapter';
import { ANIMATION } from '../../animation/tokens';
import { MUSIC_MOTION_OPTIONS } from '../../core/options';
import { stubStorage } from '../../../testing/memory-storage';
import { assistTestProviders } from '../../../testing/assist';
import { ACCENT, DARK, LIGHT } from '../paint';
import { POSE_MS, PreviewDialog, type PreviewData } from './preview-dialog';

const settle = async (fixture: ComponentFixture<unknown>) => {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
};
const get = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const decode = (src: string | null): string => decodeURIComponent((src ?? '').replace(/^data:image\/svg\+xml;charset=utf-8,/, ''));
const src = (el: HTMLElement, id = 'preview-picture') => get(el, id)?.getAttribute('src') ?? null;

const setTitle = vi.fn();

async function open(data: PreviewData, { port = new InMemoryAnimation({ stepMs: 100 }), reduced = false, lang = 'en' as 'es' | 'en' } = {}) {
  stubStorage();
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduced && q.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }));
  TestBed.configureTestingModule({
    providers: [...assistTestProviders(), { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideLabForms({ lang }), { provide: ANIMATION, useValue: port }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: { setTitle, close: () => undefined } }],
  });
  const fixture = TestBed.createComponent(PreviewDialog);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, port };
}

describe('PreviewDialog', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows a character large, painted with the colours of a piece, with a button for each pose and each expression', async () => {
    const { el } = await open({ kind: 'character', name: 'bot' });
    expect(setTitle).toHaveBeenCalledWith(expect.stringContaining('bot'));
    expect(src(el)).toMatch(/^data:image\/svg\+xml/);
    expect(decode(src(el))).not.toContain('var(--');
    expect(get(el, 'pose-idle')!.getAttribute('aria-pressed')).toBe('true');
    expect(get(el, 'pose-wave')).not.toBeNull();
    expect(get(el, 'expression-neutral')).not.toBeNull();
    expect(get(el, 'expression-happy')).not.toBeNull();
    expect(get(el, 'preview-stage')!.style.background).not.toBe('');
  });

  it('changes the picture with the pose and the expression, and with the Dark and Light choice', async () => {
    // a character that paints with the colours of a piece, like the program\'s robot
    const port = new InMemoryAnimation({ stepMs: 100 });
    const svg = (arm: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect fill="var(--accent)" stroke="var(--fg)" width="${arm}" height="4"/><g class="expr expr-happy"/></svg>`;
    await new Promise<void>((resolve) =>
      port
        .addLibraryItem('character', { manifest: { version: 1, name: 'painted', description: '', width: 10, height: 10, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy', 'sad'], poses: { idle: 'idle.svg', wave: 'wave.svg' } }, files: { 'idle.svg': svg(4), 'wave.svg': svg(8) } })
        .subscribe({ complete: resolve }),
    );
    const { fixture, el } = await open({ kind: 'character', name: 'painted' }, { port });
    const first = src(el);
    expect(decode(first)).toContain(`fill="${ACCENT}"`);
    get(el, 'pose-wave')!.click();
    await settle(fixture);
    expect(src(el)).not.toBe(first);
    expect(get(el, 'pose-wave')!.getAttribute('aria-pressed')).toBe('true');
    get(el, 'expression-sad')!.click();
    await settle(fixture);
    expect(decode(src(el))).toContain('.expr-sad{display:inline}');
    const dark = decode(src(el));
    expect(dark).toContain(`stroke="${LIGHT}"`); // light ink on the dark background
    get(el, 'mode-light')!.click();
    await settle(fixture);
    expect(decode(src(el))).toContain(`stroke="${DARK}"`); // and the reverse
    expect(get(el, 'preview-stage')!.style.background).toContain('rgb(244, 241, 234)');
  });

  it('goes through the poses when Play is pressed, one after the other, and stops on Pause and when it closes; it does not start by itself', async () => {
    vi.useFakeTimers();
    try {
      const { fixture, el } = await open({ kind: 'character', name: 'bot' });
      const pose = () => (get(el, 'pose-idle')!.getAttribute('aria-pressed') === 'true' ? 'idle' : 'wave');
      await vi.advanceTimersByTimeAsync(POSE_MS * 3);
      expect(pose()).toBe('idle'); // nothing moves before Play
      get(el, 'preview-play')!.click();
      await vi.advanceTimersByTimeAsync(POSE_MS + 10);
      fixture.detectChanges();
      expect(pose()).toBe('wave');
      await vi.advanceTimersByTimeAsync(POSE_MS);
      fixture.detectChanges();
      expect(pose()).toBe('idle');
      get(el, 'preview-pause')!.click();
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(POSE_MS * 3);
      fixture.detectChanges();
      expect(pose()).toBe('idle');
      get(el, 'preview-play')!.click();
      const cleared = vi.spyOn(globalThis, 'clearInterval');
      fixture.destroy(); // the timer stops with the dialog
      expect(cleared).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('turns Play off, with a note, for a person who asked for reduced motion, and the pose buttons still work', async () => {
    const { fixture, el } = await open({ kind: 'character', name: 'bot' }, { reduced: true });
    expect((get(el, 'preview-play') as HTMLButtonElement).disabled).toBe(true);
    expect(get(el, 'preview-reduced')).not.toBeNull();
    get(el, 'pose-wave')!.click();
    await settle(fixture);
    expect(get(el, 'pose-wave')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the character over a background of the library when one is chosen, and says the placement is approximate', async () => {
    const { fixture, el } = await open({ kind: 'character', name: 'bot' });
    expect(get(el, 'preview-backdrop')).toBeNull();
    const select = get(el, 'preview-backdrop-select') as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toContain('stage');
    select.value = 'stage';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(get(el, 'preview-backdrop')).not.toBeNull();
    expect(get(el, 'preview-picture')!.className).toContain('on-back');
    expect(get(el, 'preview-approx')).not.toBeNull();
  });

  it('shows a background large, with no pose or expression buttons', async () => {
    const { el } = await open({ kind: 'background', name: 'stage' });
    expect(src(el)).toMatch(/^data:image\/svg\+xml/);
    expect(get(el, 'preview-stage')!.className).toContain('is-background');
    expect(el.querySelector('[data-testid^="pose-"]')).toBeNull();
    expect(get(el, 'preview-backdrop-select')).toBeNull();
  });

  it('says an item that is gone is no longer in the library', async () => {
    const { el } = await open({ kind: 'character', name: 'ghost' });
    expect(get(el, 'preview-error')!.textContent).toContain('no longer in the library');
  });

  it('is in Spanish when the host is', async () => {
    const { el } = await open({ kind: 'character', name: 'bot' }, { lang: 'es' });
    expect(setTitle).toHaveBeenCalledWith(expect.stringContaining('Previsualización'));
    expect(get(el, 'preview-play')!.textContent).toContain('Reproducir');
  });
});
