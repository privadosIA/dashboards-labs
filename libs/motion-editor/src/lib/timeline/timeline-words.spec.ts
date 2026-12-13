import { TestBed } from '@angular/core/testing';

import type { Script, SongMap, SongMapWord } from '@lab/animation-core';

import { MOTION_EDITOR_LANG } from '../provide-motion-editor';
import { MotionTimeline } from './timeline';

const w = (text: string, start: number, end: number, extra: Partial<SongMapWord> = {}): SongMapWord => ({ text, start, end, line: 0, ...extra });
const MAP: SongMap = {
  duration: 120,
  bpm: 120,
  beats: [],
  beatBase: 0,
  gridAnchored: true,
  sections: [{ tag: 'verse', start: 0, end: 120 }],
  words: [
    w('one', 1, 1.5, { heard: true, confidence: 0.9 }),
    w('two', 2, 2.5, { heard: false, confidence: 0 }),
    w('three', 3, 3.6, { heard: true, confidence: 0.8, snapped: 'attack' }),
    w('four', 4, 4.5, { heard: true, confidence: 0.2 }),
    w('five', 5, 5.5, { heard: true, confidence: 0.95, snapped: 'beat' }),
    w('six', 6, 6.5),
  ],
  wordsEstimated: false,
  wordsSource: 'heard-voice',
  loudnessHop: 0.5,
  loudness: [0.5, 0.5],
};
const SCRIPT: Script = { version: 1, pieces: [{ id: 'p1', start: 0, end: 120, part: 'toggle' }] };
/** Pixels a second: 80 makes a half-second word 40 px wide, enough to be drawn. */
const ZOOM = 80;

function setup({ editable = true, lang = 'en' as 'en' | 'es', zoom = ZOOM } = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: lang }] });
  const fixture = TestBed.createComponent(MotionTimeline);
  fixture.componentRef.setInput('songMap', MAP);
  fixture.componentRef.setInput('script', SCRIPT);
  fixture.componentRef.setInput('zoom', zoom);
  fixture.componentRef.setInput('wordsEditable', editable);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const moves: { index: number; start: number; end: number }[] = [];
  const seeks: number[] = [];
  const edits: unknown[] = [];
  fixture.componentInstance.wordMove.subscribe((m) => moves.push(m));
  fixture.componentInstance.seek.subscribe((s) => seeks.push(s));
  fixture.componentInstance.edit.subscribe((e) => edits.push(e));
  const lanes = el.querySelector('.lanes') as HTMLElement;
  const hit = (index: number) => el.querySelector(`[data-testid="word"][data-index="${index}"]`) as SVGElement;
  const text = (index: number) => hit(index).querySelector('text.word') as SVGElement;
  const x = (seconds: number) => seconds * ZOOM;
  const down = (index: number, seconds: number) => hit(index).dispatchEvent(new MouseEvent('pointerdown', { clientX: x(seconds), bubbles: true, button: 0 }));
  const move = (seconds: number, init: MouseEventInit = {}) => lanes.dispatchEvent(new MouseEvent('pointermove', { clientX: x(seconds), bubbles: true, ...init }));
  const up = () => lanes.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
  const key = (index: number, k: string, init: KeyboardEventInit = {}) => text(index).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
  const titleOf = (index: number) => hit(index).querySelector('title')!.textContent!;
  return { fixture, el, moves, seeks, edits, down, move, up, key, hit, text, titleOf };
}

describe('the words lane: how each word was timed', () => {
  it('draws a heard word, a guess, a word on the attack, a doubtful one and a word of an older map with their own marks', () => {
    const { el, text, hit } = setup();
    expect(text(0).classList.contains('heard')).toBe(true);
    expect(text(1).classList.contains('guessed')).toBe(true);
    expect(hit(1).querySelector('.guess-line')).not.toBeNull();
    expect(text(2).classList.contains('snapped-attack')).toBe(true);
    expect(hit(2).querySelector('path.snap-attack')).not.toBeNull();
    expect(text(3).classList.contains('low')).toBe(true);
    expect(text(4).classList.contains('snapped-beat')).toBe(true);
    expect(hit(4).querySelector('circle.snap-beat')).not.toBeNull();
    expect(Array.from(text(5).classList)).toEqual(['word']);
    expect(hit(5).querySelector('.snap, .guess-line')).toBeNull();
    expect(el.querySelectorAll('[data-testid="word"]')).toHaveLength(6);
  });

  it('gives each word a tooltip and an accessible label with its times and how it was timed', () => {
    const { titleOf, text } = setup({ editable: false });
    expect(titleOf(2)).toBe('3.00 → 3.60 s · heard 0.80 · on the attack of the voice');
    expect(titleOf(1)).toBe('2.00 → 2.50 s · not heard: its time is a guess');
    expect(text(3).getAttribute('aria-label')).toBe('four: 4.00 → 4.50 s · heard 0.20 · low confidence');
    expect(titleOf(5)).toBe('6.00 → 6.50 s');
  });

  it('says it in Spanish with the editor in Spanish', () => {
    const { titleOf } = setup({ editable: false, lang: 'es' });
    expect(titleOf(1)).toBe('2.00 → 2.50 s · no oída: su tiempo es una estimación');
  });
});

describe('the words lane: moving a word', () => {
  it('follows the pointer inside its neighbours, keeps its length and asks the host once on release, without touching the map', () => {
    const { down, move, up, moves, text, edits, fixture } = setup();
    down(3, 4.1);
    move(4.1 + 0.3);
    fixture.detectChanges();
    expect(text(3).classList.contains('word')).toBe(true);
    expect(moves).toEqual([]);
    move(4.1 + 0.3);
    up();
    expect(moves).toEqual([{ index: 3, start: 4.3, end: 4.8 }]);
    expect(edits).toEqual([]);
    expect(fixture.componentInstance.songMap()).toBe(MAP);
  });

  it('draws the word where the pointer has it while it is dragged', () => {
    const { down, move, hit, fixture } = setup();
    down(3, 4.1);
    move(4.6);
    fixture.detectChanges();
    expect(hit(3).classList.contains('moving')).toBe(true);
    expect(hit(3).getAttribute('x')).toBe(String(4.5 * ZOOM));
  });

  it('is held 40 ms from the start of the word before and the word after', () => {
    const a = setup();
    a.down(3, 4.1);
    a.move(0.5);
    a.up();
    expect(a.moves).toEqual([{ index: 3, start: 3.04, end: 3.54 }]);
    TestBed.resetTestingModule();
    const b = setup();
    b.down(3, 4.1);
    b.move(9);
    b.up();
    expect(b.moves).toEqual([{ index: 3, start: 4.96, end: 5.46 }]);
  });

  it('moves only the start while Shift is held', () => {
    const { down, move, up, moves } = setup();
    down(3, 4.1);
    move(4.3, { shiftKey: true });
    up();
    expect(moves).toEqual([{ index: 3, start: 4.2, end: 4.5 }]);
  });

  it('is a click, which puts the playhead there and moves nothing, when the pointer does not travel', () => {
    const { down, up, moves, seeks } = setup();
    down(3, 4.1);
    up();
    expect(moves).toEqual([]);
    expect(seeks).toEqual([4]);
  });

  it('asks nothing when the word comes back to where it was', () => {
    const { down, move, up, moves } = setup();
    down(3, 4.1);
    move(4.6);
    move(4.1);
    up();
    expect(moves).toEqual([]);
  });

  it('can be moved with the arrows by 10 ms, 100 ms with Shift, and the host is asked on Enter', () => {
    const { key, moves, fixture, hit } = setup();
    key(3, 'ArrowRight');
    key(3, 'ArrowRight');
    key(3, 'ArrowRight', { shiftKey: true });
    fixture.detectChanges();
    expect(hit(3).getAttribute('x')).toBe(String(4.12 * ZOOM));
    expect(moves).toEqual([]);
    key(3, 'Enter');
    expect(moves).toEqual([{ index: 3, start: 4.12, end: 4.62 }]);
    key(3, 'ArrowLeft', { shiftKey: true });
    key(3, 'Enter');
    expect(moves).toHaveLength(2);
  });

  it('asks the host when a word that was moved with the keys loses the focus, and Escape puts it back', () => {
    const { key, text, moves } = setup();
    key(2, 'ArrowLeft');
    text(2).dispatchEvent(new FocusEvent('blur'));
    expect(moves).toEqual([{ index: 2, start: 2.99, end: 3.59 }]);
    key(4, 'ArrowRight');
    key(4, 'Escape');
    text(4).dispatchEvent(new FocusEvent('blur'));
    expect(moves).toHaveLength(1);
  });

  it('holds the keys at the neighbours too', () => {
    const { key, moves } = setup();
    for (let i = 0; i < 20; i++) key(3, 'ArrowLeft', { shiftKey: true });
    key(3, 'Enter');
    expect(moves).toEqual([{ index: 3, start: 3.04, end: 3.54 }]);
  });

  it('shows a word the host has not answered about at its new place, as pending', () => {
    const { fixture, hit } = setup();
    fixture.componentRef.setInput('pendingWord', { index: 1, start: 2.2, end: 2.7 });
    fixture.detectChanges();
    expect(hit(1).classList.contains('pending')).toBe(true);
    expect(hit(1).getAttribute('x')).toBe(String(2.2 * ZOOM));
    expect(hit(1).querySelector('title')!.textContent).toContain('saving…');
    fixture.componentRef.setInput('pendingWord', null);
    fixture.detectChanges();
    expect(hit(1).classList.contains('pending')).toBe(false);
    expect(hit(1).getAttribute('x')).toBe(String(2 * ZOOM));
  });
});

describe('the words lane: read-only', () => {
  it('ignores the pointer and the keys, and has no focus stops, when the host does not let words move', () => {
    const { down, move, up, key, text, moves, seeks } = setup({ editable: false });
    down(3, 4.1);
    move(4.6);
    up();
    key(3, 'ArrowRight');
    key(3, 'Enter');
    expect(moves).toEqual([]);
    expect(text(3).hasAttribute('tabindex')).toBe(false);
    expect(text(3).hasAttribute('role')).toBe(false);
    expect(seeks).toEqual([4]);
  });

  it('is read-only while the timeline is locked', () => {
    const { fixture, down, move, up, key, moves } = setup();
    fixture.componentRef.setInput('locked', true);
    fixture.detectChanges();
    down(3, 4.1);
    move(4.6);
    up();
    key(3, 'ArrowRight');
    key(3, 'Enter');
    expect(moves).toEqual([]);
  });

  it('has a focus stop and a slider role on each word when words can move', () => {
    const { text } = setup();
    expect(text(3).getAttribute('tabindex')).toBe('0');
    expect(text(3).getAttribute('role')).toBe('slider');
    expect(text(3).getAttribute('aria-valuemax')).toBe('120');
  });
});

describe('the words lane at a zoom where no word is wide enough', () => {
  it('says how many words are too narrow to read instead of looking empty', () => {
    const { el } = setup({ zoom: 10 });
    expect(el.querySelectorAll('[data-testid="word"]')).toHaveLength(0);
    expect(el.querySelector('[data-testid="words-zoom-hint"]')!.textContent).toContain('6 words are too narrow');
  });

  it('says it in Spanish too', () => {
    const { el } = setup({ zoom: 10, lang: 'es' });
    expect(el.querySelector('[data-testid="words-zoom-hint"]')!.textContent).toContain('6 palabras son demasiado estrechas');
  });

  it('says nothing when the words are drawn', () => {
    const { el } = setup();
    expect(el.querySelector('[data-testid="words-zoom-hint"]')).toBeNull();
  });
});
