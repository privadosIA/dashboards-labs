import { TestBed } from '@angular/core/testing';

import type { Script, SongMap } from '@lab/animation-core';

import { MOTION_EDITOR_LANG } from '../provide-motion-editor';
import type { Selection } from './selection';
import { fixTexts, markKey } from './text-fixes';
import { splitKeyword, textBlocks } from './text-lanes';
import { MotionTimeline } from './timeline';

const MAP: SongMap = {
  duration: 60,
  bpm: 120,
  beats: [],
  beatBase: 0,
  gridAnchored: true,
  sections: [],
  words: [
    { text: 'hola', start: 2, end: 3, line: 0 },
    { text: 'mundo', start: 3, end: 4, line: 0 },
  ],
  wordsEstimated: false,
  loudnessHop: 0.5,
  loudness: [],
};

const SCRIPT: Script = {
  version: 1,
  pieces: [
    { id: 'p1', start: 0, end: 30, part: 'counter', lines: [{ text: 'libre', start: 10, end: 14 }, { line: 0 }] },
    { id: 'p2', start: 30, end: 60, part: 'toggle', lines: [{ text: 'otro', start: 12, end: 16 }] },
  ],
};

function setup() {
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
  const fixture = TestBed.createComponent(MotionTimeline);
  fixture.componentRef.setInput('songMap', MAP);
  fixture.componentRef.setInput('script', SCRIPT);
  fixture.componentRef.setInput('zoom', 10);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const chosen: (Selection | null)[] = [];
  const removed: Selection[] = [];
  fixture.componentInstance.choose.subscribe((s) => chosen.push(s));
  fixture.componentInstance.removeLine.subscribe((s) => removed.push(s));
  return { fixture, el, chosen, removed };
}

describe('textBlocks', () => {
  it('lists every text of every piece in the order they appear, with the times of a line of the song', () => {
    expect(textBlocks(SCRIPT, MAP).map((b) => [b.piece, b.n, b.text, b.start, b.end])).toEqual([
      ['p1', 1, 'hola mundo', 2, 4],
      ['p1', 0, 'libre', 10, 14],
      ['p2', 0, 'otro', 12, 16],
    ]);
  });
});

describe('the layer of texts on the timeline', () => {
  it('is folded at first: a summary lane and no lane for each text', () => {
    const { el } = setup();
    expect(el.querySelector('[data-testid="texts-label"]')?.textContent).toContain('Texts (3)');
    expect(el.querySelectorAll('[data-testid="text-lane"]').length).toBe(0);
  });

  it('unfolds into one lane for each text, so the ones that overlap are seen', () => {
    const { fixture, el } = setup();
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid="text-lane"]').length).toBe(3);
    expect(el.querySelectorAll('[data-testid="text-label"]').length).toBe(3);
  });

  it('chooses the text when its block is pressed, and removes it from its own lane', () => {
    const { fixture, el, chosen, removed } = setup();
    const seeks: number[] = [];
    fixture.componentInstance.seek.subscribe((t) => seeks.push(t));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    (el.querySelectorAll('[data-testid="text-block"]')[1] as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(chosen).toEqual([{ piece: 'p1', line: 0 }]);
    expect(seeks).toEqual([10]);
    fixture.componentRef.setInput('selection', chosen[0]);
    fixture.detectChanges();
    (el.querySelector('[data-testid="text-remove"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(removed).toEqual([{ piece: 'p1', line: 0 }]);
  });

  it('asks for a new text at the playhead from the button of the unfolded layer', () => {
    const { fixture, el } = setup();
    const times: number[] = [];
    fixture.componentInstance.addText.subscribe((t) => times.push(t));
    fixture.componentRef.setInput('playhead', 7);
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    (el.querySelector('[data-testid="text-add"]') as HTMLElement).click();
    expect(times).toEqual([7]);
  });

  it('widens the column of labels with the arrows of its edge, within limits', () => {
    const { fixture, el } = setup();
    const handle = el.querySelector('[data-testid="labels-handle"]') as HTMLElement;
    const before = Number(handle.getAttribute('aria-valuenow'));
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }));
    fixture.detectChanges();
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(before + 48);
    for (let i = 0; i < 30; i++) handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }));
    fixture.detectChanges();
    expect(Number(handle.getAttribute('aria-valuenow'))).toBe(480);
  });

  it('takes the playhead to the start of a text when its label is pressed', () => {
    const { fixture, el, chosen } = setup();
    const seeks: number[] = [];
    fixture.componentInstance.seek.subscribe((t) => seeks.push(t));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    (el.querySelectorAll('[data-testid="text-label"]')[1] as HTMLElement).click();
    expect(chosen).toEqual([{ piece: 'p1', line: 0 }]);
    expect(seeks).toEqual([10]);
  });
});

describe('a text that starts outside its piece', () => {
  const LATE: Script = {
    version: 1,
    pieces: [
      { id: 'p1', start: 0, end: 5, part: 'counter', lines: [{ line: 0 }] },
      { id: 'p2', start: 5, end: 60, part: 'toggle' },
    ],
  };

  it('is told apart, with the piece where it sounds', () => {
    expect(textBlocks(LATE, MAP).map((b) => [b.text, b.outside, b.target])).toEqual([['hola mundo', false, undefined]]);
    const moved: Script = { ...LATE, pieces: [{ ...LATE.pieces[0], end: 1 }, { ...LATE.pieces[1], start: 1, end: 3 }, { id: 'p3', start: 3, end: 60, part: 'toggle' }] };
    expect(textBlocks(moved, MAP).map((b) => [b.outside, b.target])).toEqual([[true, 'p2']]);
  });

  it('is told apart too when it starts inside its piece but sounds mostly in the next one', () => {
    const script: Script = {
      version: 1,
      pieces: [
        { id: 'p3', start: 5.63, end: 8.57, part: 'counter', lines: [{ text: 'late la caja', start: 8.39, end: 10.5 }] },
        { id: 'p4', start: 8.57, end: 11.52, part: 'toggle' },
      ],
    };
    expect(textBlocks(script, MAP).map((b) => [b.outside, b.target])).toEqual([[true, 'p4']]);
    const fine: Script = { ...script, pieces: [{ ...script.pieces[0], lines: [{ text: 'ok', start: 6, end: 9 }] }, script.pieces[1]] };
    expect(textBlocks(fine, MAP).map((b) => [b.outside, b.target])).toEqual([[false, undefined]]);
  });

  it('is marked as cut, with no place to move it to, when it mostly sounds in its piece but runs past the end', () => {
    const script: Script = {
      version: 1,
      pieces: [
        { id: 'p1', start: 0, end: 10, part: 'counter', lines: [{ text: 'a', start: 6, end: 11 }] },
        { id: 'p2', start: 10, end: 20, part: 'toggle' },
      ],
    };
    expect(textBlocks(script, MAP).map((b) => [b.outside, b.cut, b.target])).toEqual([[false, true, undefined]]);
    const fine: Script = { ...script, pieces: [{ ...script.pieces[0], lines: [{ text: 'a', start: 6, end: 10.02 }] }, script.pieces[1]] };
    expect(textBlocks(fine, MAP).map((b) => b.cut)).toEqual([false]);
  });

  it('shows a mark and a button that asks to move it', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', MAP);
    fixture.componentRef.setInput('script', { version: 1, pieces: [{ id: 'p1', start: 0, end: 1, part: 'counter', lines: [{ line: 0 }] }, { id: 'p2', start: 1, end: 60, part: 'toggle' }] } satisfies Script);
    fixture.componentRef.setInput('zoom', 10);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const asked: unknown[] = [];
    fixture.componentInstance.moveText.subscribe((m) => asked.push(m));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="text-outside"]')).not.toBeNull();
    (el.querySelector('[data-testid="text-move"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(asked).toEqual([{ piece: 'p1', line: 0, to: 'p2' }]);
  });
});

describe('moving and stretching a text on its lane', () => {
  function drag(el: HTMLElement, target: Element, from: number, to: number): void {
    const lanes = el.querySelector('.lanes') as HTMLElement;
    target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: from, clientY: 100 }));
    lanes.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: to, clientY: 100 }));
    lanes.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: to, clientY: 100 }));
  }

  function setup2() {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', MAP);
    fixture.componentRef.setInput('script', SCRIPT);
    fixture.componentRef.setInput('zoom', 10);
    fixture.componentRef.setInput('magnet', false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const edits: { phase: string; change?: (s: Script) => Script }[] = [];
    fixture.componentInstance.edit.subscribe((e) => edits.push(e));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    return { fixture, el, edits };
  }

  it('stretches the end of a text with the handle of its end, as one step', () => {
    const { el, edits } = setup2();
    const lane = el.querySelectorAll('[data-testid="text-lane"]')[1]; // 'libre', 10–14 s in p1 (line 0)
    drag(el, lane.querySelector('[data-testid="text-end"]')!, 0, 50); // 50 px at 10 px/s: five seconds later
    expect(edits.map((e) => e.phase)).toEqual(['begin', 'update', 'end']);
    const after = edits[1].change!(SCRIPT);
    expect(after.pieces[0].lines![0]).toMatchObject({ text: 'libre', start: 10, end: 19 });
  });

  it('moves a whole text by its bar, keeping its length', () => {
    const { el, edits } = setup2();
    const lane = el.querySelectorAll('[data-testid="text-lane"]')[1];
    drag(el, lane.querySelector('[data-testid="text-block"]')!, 0, 30);
    const after = edits.find((e) => e.phase === 'update')!.change!(SCRIPT);
    expect(after.pieces[0].lines![0]).toMatchObject({ start: 13, end: 17 });
  });
});

describe('putting a piece somewhere else with its grip', () => {
  const FOUR: Script = {
    version: 1,
    pieces: ['a', 'b', 'c'].map((part, k) => ({ id: `p${k + 1}`, start: k * 20, end: k * 20 + 20, part })),
  };

  function setup3() {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', MAP);
    fixture.componentRef.setInput('script', FOUR);
    fixture.componentRef.setInput('zoom', 10);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const edits: { phase: string; change?: (s: Script) => Script }[] = [];
    fixture.componentInstance.edit.subscribe((e) => edits.push(e));
    return { fixture, el, edits };
  }

  function grab(el: HTMLElement, piece: number, to: number): void {
    const lanes = el.querySelector('.lanes') as HTMLElement;
    const grip = el.querySelectorAll('[data-testid="piece-grip"]')[piece];
    grip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 5, clientY: 100 }));
    lanes.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: to, clientY: 100 }));
    lanes.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: to, clientY: 100 }));
  }

  it('swaps with the piece it is dropped on the middle of', () => {
    const { el, edits } = setup3();
    grab(el, 0, 300); // 30 s: the middle of p2 (20–40 s)
    expect(edits.map((e) => e.change!(FOUR).pieces.map((p) => p.part))).toEqual([['b', 'a', 'c']]);
  });

  it('goes after the piece it is dropped on the right edge of, the others shifting back', () => {
    const { el, edits } = setup3();
    grab(el, 0, 590); // 59 s: the right edge of p3 (40–60 s)
    expect(edits.map((e) => e.change!(FOUR).pieces.map((p) => p.part))).toEqual([['b', 'c', 'a']]);
  });

  it('goes before the piece it is dropped on the left edge of', () => {
    const { el, edits } = setup3();
    grab(el, 2, 205); // 20.5 s: the left edge of p2
    expect(edits.map((e) => e.change!(FOUR).pieces.map((p) => p.part))).toEqual([['a', 'c', 'b']]);
  });

  it('has a remove cross on the chosen piece that asks the host to remove it', () => {
    const { fixture, el } = setup3();
    const asked: unknown[] = [];
    fixture.componentInstance.removePiece.subscribe((s) => asked.push(s));
    fixture.componentRef.setInput('selection', { piece: 'p2' });
    fixture.detectChanges();
    (el.querySelector('[data-testid="piece-remove"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(asked).toEqual([{ piece: 'p2' }]);
  });
});

describe('stretching a line of the song', () => {
  it('warns that it becomes a text of its own while it is stretched, and changes nothing when it comes back to where it was', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', MAP);
    fixture.componentRef.setInput('script', SCRIPT);
    fixture.componentRef.setInput('zoom', 10);
    fixture.componentRef.setInput('magnet', false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const edits: { phase: string; change?: (s: Script) => Script }[] = [];
    fixture.componentInstance.edit.subscribe((e) => edits.push(e));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    const lane = el.querySelectorAll('[data-testid="text-lane"]')[0]; // 'hola mundo', line 0 of the song, 2–4 s
    const lanes = el.querySelector('.lanes') as HTMLElement;
    lane.querySelector('[data-testid="text-end"]')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 40, clientY: 100 }));
    lanes.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 90, clientY: 100 }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="drag-note"]')?.textContent).toContain('text of its own');
    lanes.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 40, clientY: 100 }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="drag-note"]')).toBeNull();
    lanes.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 40, clientY: 100 }));
    const last = edits.filter((e) => e.phase === 'update').at(-1)!;
    expect(last.change!(SCRIPT)).toBe(SCRIPT);
  });
});

describe('a text that runs past the end of its piece', () => {
  it('can make the piece last as long as the text, without touching the text', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const script: Script = {
      version: 1,
      pieces: [
        { id: 'p1', start: 0, end: 3, part: 'counter', lines: [{ line: 0 }] },
        { id: 'p2', start: 3, end: 60, part: 'toggle' },
      ],
    };
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', { ...MAP, words: [{ text: 'hola', start: 1, end: 2, line: 0 }, { text: 'mundo', start: 2, end: 4.5, line: 0 }] });
    fixture.componentRef.setInput('script', script);
    fixture.componentRef.setInput('zoom', 10);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const edits: { phase: string; change?: (s: Script) => Script }[] = [];
    fixture.componentInstance.edit.subscribe((e) => edits.push(e));
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    (el.querySelector('[data-testid="text-extend"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const next = edits[0].change!(script);
    expect(next.pieces.map((p) => [p.id, p.start, p.end])).toEqual([['p1', 0, 4.5], ['p2', 4.5, 60]]);
    expect(next.pieces[0].lines).toEqual([{ line: 0 }]);
  });
});

describe('putting right every marked text', () => {
  const map = { ...MAP, words: [{ text: 'a', start: 5, end: 7, line: 0 }, { text: 'b', start: 12, end: 16, line: 1 }] };
  const bad: Script = {
    version: 1,
    pieces: [
      { id: 'p1', start: 0, end: 4, part: 'counter', lines: [{ line: 0 }] },
      { id: 'p2', start: 4, end: 14, part: 'toggle', lines: [{ line: 1 }] },
      { id: 'p3', start: 14, end: 60, part: 'toggle' },
    ],
  };

  it('moves the text that sounds elsewhere and makes the piece that cuts one longer, leaving lines of the song as they are', () => {
    const fix = fixTexts(bad, map);
    expect(fix).toMatchObject({ moved: 1, extended: 1 });
    expect(fix.script.pieces.map((p) => [p.id, p.start, p.end, p.lines?.length ?? 0])).toEqual([['p1', 0, 4, 0], ['p2', 4, 16, 2], ['p3', 16, 60, 0]]);
    expect(fix.script.pieces[1].lines).toEqual([{ line: 0 }, { line: 1 }]);
    expect(textBlocks(fix.script, map).some((b) => b.outside || b.cut)).toBe(false);
  });

  it('gives the script back as it came when there is nothing to put right', () => {
    const ok = fixTexts(fixTexts(bad, map).script, map);
    expect(ok.moved + ok.extended).toBe(0);
    const clean: Script = { version: 1, pieces: [{ id: 'p1', start: 0, end: 30, part: 'counter', lines: [{ text: 'x', start: 1, end: 3 }] }, { id: 'p2', start: 30, end: 60, part: 'toggle' }] };
    expect(fixTexts(clean, MAP).script).toBe(clean);
  });

  it('shows a button with how many are marked and asks for the whole fix as one step', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', map);
    fixture.componentRef.setInput('script', bad);
    fixture.componentRef.setInput('zoom', 10);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const edits: { phase: string; change?: (s: Script) => Script }[] = [];
    fixture.componentInstance.edit.subscribe((e) => edits.push(e));
    const button = el.querySelector('[data-testid="texts-fix"]') as HTMLButtonElement;
    expect(button.textContent).toContain('2');
    button.click();
    expect(edits.map((e) => e.phase)).toEqual(['apply']);
    expect(textBlocks(edits[0].change!(bad), map).some((b) => b.outside || b.cut)).toBe(false);
  });
});

describe('marking a text by hand', () => {
  const map = { ...MAP, words: [{ text: 'hola', start: 3, end: 4, line: 0 }, { text: 'mundo', start: 4, end: 7.04, line: 0 }] };
  const script: Script = {
    version: 1,
    pieces: [
      { id: 'p1', start: 0, end: 7, part: 'counter', lines: [{ line: 0, keyword: 'mundo' }] },
      { id: 'p2', start: 7, end: 60, part: 'toggle' },
    ],
  };

  it('is something the lanes do not mark (it ends 0.04 s after its piece, within the margin), and "fix" makes the piece cover it without touching the line', () => {
    const block = textBlocks(script, map)[0];
    expect(block.cut || block.outside).toBe(false);
    expect(fixTexts(script, map).moved + fixTexts(script, map).extended).toBe(0);
    const fix = fixTexts(script, map, new Set([markKey(block)]));
    expect(fix.extended).toBe(1);
    expect(fix.script.pieces.map((p) => [p.id, p.start, p.end])).toEqual([['p1', 0, 7.04], ['p2', 7.04, 60]]);
    expect(fix.script.pieces[0].lines).toEqual([{ line: 0, keyword: 'mundo' }]);
  });

  it('is marked from the flag of the chosen text, and the button that fixes appears for it', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', map);
    fixture.componentRef.setInput('script', script);
    fixture.componentRef.setInput('zoom', 10);
    fixture.componentRef.setInput('selection', { piece: 'p1', line: 0 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="texts-fix"]')).toBeNull();
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    (el.querySelector('[data-testid="text-mark"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="texts-fix"]')?.textContent).toContain('1');
    expect(el.querySelector('[data-testid="text-outside"]')).not.toBeNull();
  });
});

describe('the keyword of a text on its lane', () => {
  it('is the first word that is the keyword, ignoring case and marks, and none when it is not in the text', () => {
    expect(splitKeyword('Cada nota es un recuerdo, cada canción', 'recuerdo')).toEqual({ before: 'Cada nota es un ', word: 'recuerdo', after: ', cada canción' });
    expect(splitKeyword('cada palabra, cada', 'CADA')).toEqual({ before: '', word: 'cada', after: ' palabra, cada' });
    expect(splitKeyword('hola', 'adiós')).toBeNull();
    expect(splitKeyword('hola', undefined)).toBeNull();
  });

  it('is drawn apart inside the bar of the text', () => {
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
    const fixture = TestBed.createComponent(MotionTimeline);
    fixture.componentRef.setInput('songMap', MAP);
    fixture.componentRef.setInput('script', { version: 1, pieces: [{ id: 'p1', start: 0, end: 30, part: 'counter', lines: [{ line: 0, keyword: 'mundo' }] }] } satisfies Script);
    fixture.componentRef.setInput('zoom', 10);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[data-testid="texts-label"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="text-lane"] .keyword')?.textContent).toBe('mundo');
  });
});
