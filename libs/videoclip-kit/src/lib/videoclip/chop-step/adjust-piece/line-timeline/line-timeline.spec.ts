import { TestBed } from '@angular/core/testing';

import { LanguageService } from '../../../../core/language';
import type { ChopPiece } from '../../../../port/model';
import { LineTimeline } from './line-timeline';

const piece: ChopPiece = {
  n: 3,
  start: 10,
  end: 20,
  seconds: 10,
  frames: 250,
  outro: false,
  doubtful: false,
  audio: '003.wav',
  lines: [
    { text: 'First', start: 10.5, end: 13 },
    { text: 'Second', start: 14, end: 15, heard: 'squeezed' },
    { text: 'Third', start: 16, end: 19 },
  ],
};

describe('lab-line-timeline', () => {
  function mount(over: { from?: number; to?: number; now?: number | null } = {}) {
    TestBed.configureTestingModule({ providers: [{ provide: LanguageService, useValue: { lang: 'en' } }] });
    const fixture = TestBed.createComponent(LineTimeline);
    fixture.componentRef.setInput('piece', piece);
    fixture.componentRef.setInput('index', 1);
    fixture.componentRef.setInput('from', over.from ?? 14);
    fixture.componentRef.setInput('to', over.to ?? 15);
    fixture.componentRef.setInput('now', over.now ?? null);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const ranges: { from: number; to: number }[] = [];
    const seeks: number[] = [];
    fixture.componentInstance.rangeChange.subscribe((r) => ranges.push(r));
    fixture.componentInstance.seek.subscribe((s) => seeks.push(s));
    return { fixture, el, q, ranges, seeks };
  }

  it('places the line as a stretch of the piece, with the other lines as bars and the moment the player is at', () => {
    const { el, q } = mount({ now: 15 });
    expect(q('timeline-chosen').style.left).toBe('40%');
    expect(q('timeline-chosen').style.width).toBe('10%');
    expect(el.querySelectorAll('.other')).toHaveLength(2);
    expect(q('timeline-head').style.left).toBe('50%');
  });

  it('says what the stretch lasts, in words', () => {
    const { q } = mount({ from: 14, to: 17.25 });
    expect(q('timeline-summary').textContent).toContain('Starts at 0:14.0');
    expect(q('timeline-summary').textContent).toContain('ends at 0:17.3');
    expect(q('timeline-summary').textContent).toContain('lasts 3.3 s');
  });

  it('has no head until the player has played', () => {
    expect(mount().q('timeline-head')).toBeNull();
  });

  it('moves an end with the arrows (a little) and Shift (a lot), and never past the other end or out of the piece', () => {
    const { q, ranges } = mount({ from: 14, to: 15 });
    q('timeline-to').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    q('timeline-to').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
    q('timeline-from').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    q('timeline-from').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
    expect(ranges).toEqual([
      { from: 14, to: 15.05 },
      { from: 14, to: 15.5 },
      { from: 13.95, to: 15 },
      { from: 14.5, to: 15 },
    ]);
    ranges.length = 0;
    q('timeline-from').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
    expect(ranges[0].from).toBeLessThanOrEqual(15 - 0.1);
  });

  it('takes the player to the moment pressed on the strip, and not when an end is pressed', () => {
    const { q, seeks } = mount();
    const strip = q('timeline-strip');
    vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 200, bottom: 80, width: 200, height: 80, x: 0, y: 0, toJSON: () => ({}) });
    strip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 100 }));
    expect(seeks).toEqual([15]);
    q('timeline-from').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 100 }));
    expect(seeks).toEqual([15]);
  });

  it('names its ends for a reader and says where they are', () => {
    const { q } = mount({ from: 14, to: 15 });
    expect(q('timeline-from').getAttribute('role')).toBe('slider');
    expect(q('timeline-from').getAttribute('aria-label')).toBe('Start of the line');
    expect(q('timeline-from').getAttribute('aria-valuenow')).toBe('14');
    expect(q('timeline-to').getAttribute('aria-valuetext')).toBe('0:15.0');
  });
});
