import '@lab/confirm-ui/testing';
import { TestBed } from '@angular/core/testing';
import type { Film } from '@lab/story-kit';

import { STORY_STUDIO_OPTIONS } from '../../../core/options';
import { FilmSummary, type UsedRow } from './film-summary';

const FILM: Film = { id: 'mar', scenes: 4, seconds: 20, warnings: ['one'], scoreLeftOut: '', score: '', subtitles: true, dryRun: true, shots: [] };

const ROWS: UsedRow[] = [
  { id: 'shots', label: 'Pictures of the shots', value: 'Flux' },
  { id: 'animation', label: 'Animation', value: 'LTX 2.3' },
];

function show(lang: 'en' | 'es' = 'en') {
  TestBed.configureTestingModule({ providers: [{ provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const fixture = TestBed.createComponent(FilmSummary);
  fixture.componentRef.setInput('film', FILM);
  fixture.componentRef.setInput('rows', ROWS);
  const seen = { confirmed: 0, cancelled: 0 };
  fixture.componentInstance.confirmed.subscribe(() => seen.confirmed++);
  fixture.componentInstance.cancelled.subscribe(() => seen.cancelled++);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, seen, fixture, dialog: el.querySelector('dialog') as HTMLDialogElement };
}

const text = (el: HTMLElement, id: string) => (el.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('the summary of the film', () => {
  it('says the scenes, each thing it uses and what the server warns about', () => {
    const { el } = show();
    expect(text(el, 'film-summary-made')).toBe('4 scenes, 20 seconds.');
    expect(text(el, 'film-summary-shots')).toBe('Pictures of the shotsFlux');
    expect(text(el, 'film-summary-animation')).toBe('AnimationLTX 2.3');
    expect(text(el, 'film-summary-warnings')).toContain('one');
  });

  it('is the shared window: a bar with its title and a maximize button, and the × cancels once', () => {
    const { el, seen, fixture } = show();
    expect(text(el, 'film-summary-title')).not.toBe('');
    const maximize = el.querySelector('[data-testid="film-summary-maximize"]') as HTMLButtonElement;
    maximize.click();
    fixture.detectChanges();
    expect(maximize.getAttribute('aria-pressed')).toBe('true');
    (el.querySelector('[data-testid="film-summary-close"]') as HTMLButtonElement).click();
    expect(seen).toEqual({ confirmed: 0, cancelled: 1 });
  });

  it('says it also sends the film to the Run, in the button and in the sentence above it', () => {
    const { el } = show();
    expect(text(el, 'film-summary-make')).toBe('Make the film and send it to the Run');
    expect(el.querySelector('.note')?.textContent).toContain('sends it to the Run');
  });

  it('Make confirms once, Cancel cancels once, and Escape cancels once too', () => {
    const make = show();
    (make.el.querySelector('[data-testid="film-summary-make"]') as HTMLButtonElement).click();
    expect(make.seen).toEqual({ confirmed: 1, cancelled: 0 });
    TestBed.resetTestingModule();
    const cancel = show();
    (cancel.el.querySelector('[data-testid="film-summary-cancel"]') as HTMLButtonElement).click();
    expect(cancel.seen).toEqual({ confirmed: 0, cancelled: 1 });
    TestBed.resetTestingModule();
    const escape = show();
    escape.dialog.close();
    escape.dialog.dispatchEvent(new Event('close'));
    expect(escape.seen).toEqual({ confirmed: 0, cancelled: 1 });
  });

  it('is in Spanish when the host says so', () => {
    const { el } = show('es');
    expect(text(el, 'film-summary-made')).toBe('4 escenas, 20 segundos.');
  });
});
