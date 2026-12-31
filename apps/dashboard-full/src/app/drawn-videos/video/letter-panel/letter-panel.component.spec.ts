import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';
import { of } from 'rxjs';

import { provideAppDynamicForms } from '../../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { FilmPlan } from '../../drawn-videos.types';
import { PictureQueue } from '../../picture/picture-queue';
import { PREVIEW_DELAY_MS } from '../preview-picture/preview-picture.component';
import { LetterPanelComponent, LetterPanelData } from './letter-panel.component';

const t = (name: string) => ({ es: name, en: name });
const list = (...names: string[]) => names.map((name) => ({ name, title: t(name) }));
const letters = {
  fonts: [{ name: 'space-grotesk', title: 'Space Grotesk', weights: [700] }, { name: 'fraunces', title: 'Fraunces', weights: [400] }],
  colors: [{ name: 'ink', title: t('Tinta'), lights: { day: '#111111', night: '#eeeeee' } }, { name: 'glow', title: t('Ámbar'), lights: { night: '#ffcc00' } }],
  sizes: list('small', 'normal'),
  places: list('below', 'over'),
  enters: list('word'),
  bigs: [{ name: 'over', title: t('over'), not_in_vertical: true }, ...list('behind', 'none')],
  own: { font: 'space-grotesk', weight: 700, size: 'normal', color: 'ink', accent: 'ink', place: 'below', enter: 'word', big: 'over' },
};
const scene = (start: number, over: object = {}) => ({ start, end: start + 10, objects: ['figure'], shot: 'close', join: 'window', light: 'day', ...over });
const plan = { version: 1, look: 'diagram', thread: 'x', lettering: { big: 'behind' }, scenes: [scene(0), scene(10, { light: 'night', lettering: { size: 'small' } })] } as unknown as FilmPlan;
const data: LetterPanelData = { pieceId: 'p', plan, saved: plan, letters: letters as LetterPanelData['letters'], index: 0, pictures: ['/a', '/b'], pending: false };

describe('LetterPanelComponent', () => {
  let fixture: ComponentFixture<LetterPanelComponent>;
  const ref = { close: vi.fn(), setTitle: vi.fn() };
  const api = { preview: vi.fn(() => of(new Blob(['x']))), picture: vi.fn(() => of(new Blob(['x']))) };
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
  const write = async (id: string, patch: object) => {
    const form = fixture.debugElement.queryAll(By.directive(DynamicFormComponent)).map((d) => d.componentInstance as DynamicFormComponent).find((f) => (f.schema() as { id: string }).id === id)!;
    form.model.set({ ...Object.assign(form.model() as object, patch) });
    await settle();
  };
  const kept = () => ref.close.mock.calls.at(-1)![0];

  beforeEach(async () => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    TestBed.configureTestingModule({
      providers: [provideAppDynamicForms({ lang: 'en' }), PictureQueue, { provide: DrawnVideosApi, useValue: api }, { provide: LAB_WINDOW_DATA, useValue: data }, { provide: LabWindowRef, useValue: ref }],
    });
    fixture = TestBed.createComponent(LetterPanelComponent);
    await settle();
  });

  it('has the letter of the video chosen and only the colours read in every light', () => {
    expect(q('[data-testid="font-space-grotesk"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-testid="color-ink"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-testid="color-glow"]')).toBeNull();
    // a new film says that its large word stands behind the figure, though the look's own is over the picture
    expect(q('[data-testid="letter-big"]')!.textContent).toContain('behind');
    expect(q('[data-testid="letter-apart"]')).toBeNull();
    expect(api.preview).not.toHaveBeenCalled();
  });

  it('lists whatever typefaces the server has, those the browser does not carry too', async () => {
    letters.fonts.push({ name: 'rubik-glitch', title: "Rubik's Glitch", weights: [400] });
    fixture.destroy();
    fixture = TestBed.createComponent(LetterPanelComponent);
    await settle();
    const font = q('[data-testid="font-rubik-glitch"]')!;
    expect(font.textContent!.trim()).toBe("Rubik's Glitch");
    expect(font.style.fontFamily).toContain('var(--lab-font)');
    await click('font-rubik-glitch');
    expect(font.getAttribute('aria-pressed')).toBe('true');
    letters.fonts.pop();
  });

  it('shows another typeface on a picture and gives it back to be applied', async () => {
    vi.useFakeTimers();
    q('[data-testid="font-fraunces"]')!.click();
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(PREVIEW_DELAY_MS);
    vi.useRealTimers();
    await settle();
    expect(api.preview).toHaveBeenCalledWith('p', expect.objectContaining({ lettering: { big: 'behind', font: 'fraunces' } }), 5);
    await write('drawn-letter', { size: 'small' });
    await click('panel-keep');
    expect(kept()).toEqual({ letter: { lettering: { big: 'behind', font: 'fraunces', size: 'small' } } });
  });

  it('goes through the scenes and says that one has its own', async () => {
    await click('letter-next');
    expect(q('[data-testid="letter-scene"]')!.textContent).toContain('2');
    expect(q('[data-testid="letter-apart"]')).not.toBeNull();
    await click('letter-previous');
    await click('letter-previous');
    expect(q('[data-testid="letter-apart"]')).not.toBeNull();
  });

  it('turns the words off, keeping how they look for when they come back', async () => {
    await write('drawn-silent', { silent: true });
    expect(q('app-drawn-letter-choices')).toBeNull();
    expect(q('[data-testid="letter-again"]')).not.toBeNull();
    await click('panel-keep');
    expect(kept()).toEqual({ letter: { letter: false, lettering: { big: 'behind' } } });
  });

  it('does not offer the word over the picture in a vertical video, and leaves what the plan says of it', async () => {
    fixture.destroy();
    const wide = { plan: data.plan, saved: data.saved };
    const over = { ...plan, lettering: {} };
    Object.assign(data, { vertical: true, plan: over, saved: over });
    fixture = TestBed.createComponent(LetterPanelComponent);
    await settle();
    const form = fixture.debugElement.queryAll(By.directive(DynamicFormComponent)).map((d) => d.componentInstance as DynamicFormComponent).find((f) => (f.schema() as { id: string }).id === 'drawn-letter')!;
    const big = (form.schema() as unknown as { fields: { key: string; options: { value: string }[] }[] }).fields.find((f) => f.key === 'big')!;
    expect(big.options.map((o) => o.value)).toEqual(['behind', 'none']);
    // the plan says nothing, which is over the picture: it is drawn behind the figure and is not written
    expect(q('[data-testid="letter-big"]')!.textContent).toContain('behind');
    await write('drawn-letter', { size: 'small' });
    await click('panel-keep');
    expect(kept()).toEqual({ letter: { lettering: { size: 'small' } } });
    Object.assign(data, { vertical: false, ...wide });
  });
});
