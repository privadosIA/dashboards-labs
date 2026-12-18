import '@lab/confirm-ui/testing';
import { TestBed } from '@angular/core/testing';

import { provideVideoclip } from '../../../provide-videoclip';
import type { LaunchFacts } from './launch-facts';
import { LaunchSummary, type GoTo } from './launch-summary';

const FACTS: LaunchFacts = {
  counts: { total: 24, own: 15, continuing: 3, redrawn: 6, animated: 24 },
  imageModel: 'models/intorealismKrea2_v40.safetensors',
  animationEngine: 'ltx-2.3',
  continuity: { exact: true, continuity: 'cast' },
  lyricsIn: true,
  cardsByHand: null,
  sharing: { mode: 'phase', animates: [1], busy: [0] },
  estimate: { state: 'ready', seconds: 7200, source: 'history', cachedPhases: 2 },
  checks: [],
};

function show(facts: LaunchFacts, lang: 'en' | 'es' = 'en') {
  TestBed.configureTestingModule({ providers: [provideVideoclip({ lang, memory: true })] });
  const fixture = TestBed.createComponent(LaunchSummary);
  fixture.componentRef.setInput('facts', facts);
  const seen = { confirmed: 0, cancelled: 0, goTo: [] as GoTo[] };
  fixture.componentInstance.confirmed.subscribe(() => seen.confirmed++);
  fixture.componentInstance.cancelled.subscribe(() => seen.cancelled++);
  fixture.componentInstance.goTo.subscribe((g) => seen.goTo.push(g));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, seen, dialog: el.querySelector('dialog') as HTMLDialogElement };
}
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];

describe('LaunchSummary', () => {
  it('opens as a modal, with Run having the focus attribute so Enter launches', () => {
    const { dialog, el } = show(FACTS);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(q(el, 'launch-run')?.hasAttribute('autofocus')).toBe(true);
  });

  it('is the shared window: a bar with its title and a maximize button, and the × cancels once', () => {
    const { el, seen, fixture } = show(FACTS);
    expect(q(el, 'launch-summary-title')?.textContent).toBe('Before you run');
    const maximize = q(el, 'launch-summary-maximize') as HTMLButtonElement;
    maximize.click();
    fixture.detectChanges();
    expect(maximize.getAttribute('aria-pressed')).toBe('true');
    (q(el, 'launch-summary-close') as HTMLButtonElement).click();
    expect(seen).toEqual({ confirmed: 0, cancelled: 1, goTo: [] });
  });

  it('says how it is made: the counts, the models, the continuity, the lyrics, the sharing, the busy card and the time', () => {
    const { el } = show(FACTS);
    expect(q(el, 'launch-scenes')?.textContent).toBe('24 scenes: 15 drawn from their own prompt, 3 going on from another, 6 redrawing a character; 24 animated.');
    expect(q(el, 'launch-image-model')?.textContent).toContain('intorealismKrea2_v40');
    expect(q(el, 'launch-animation')?.textContent).toContain('ltx-2.3');
    expect(q(el, 'launch-retouch')).toBeNull();
    expect(q(el, 'launch-continuity')?.textContent).toBe('Continuity: Cast.');
    expect(q(el, 'launch-lyrics')?.textContent).toBe('The lyrics are in the video.');
    expect(q(el, 'launch-sharing')?.textContent).toContain('Pictures and videos apart');
    expect(q(el, 'launch-sharing')?.textContent).toContain('Card 1 animates');
    expect(q(el, 'launch-busy')?.textContent).toContain('Card 0');
    expect(q(el, 'launch-estimate')?.textContent).toContain('2 h');
    expect(q(el, 'launch-cached')?.textContent).toContain('2 phases');
  });

  it('says the retouch model when the project has one, and that the continuity was read from the scenes when it was', () => {
    const { el } = show({ ...FACTS, retouchModel: 'models/ideogram_4.6-Q4_K_M.gguf', continuity: { exact: false, read: 'cast-pictures' }, lyricsIn: false });
    expect(q(el, 'launch-retouch')?.textContent).toContain('ideogram_4.6-Q4_K_M');
    expect(q(el, 'launch-continuity')?.textContent).toBe('Continuity, as the scenes show it: with cast pictures.');
    expect(q(el, 'launch-lyrics')?.textContent).toBe('The video has no lyrics.');
  });

  it('names the cards the person chose by hand and leaves the sharing out', () => {
    const { el } = show({ ...FACTS, cardsByHand: [1, 0], sharing: null });
    expect(q(el, 'launch-cards')?.textContent).toBe('Cards chosen by you: Card 1, Card 0.');
    expect(q(el, 'launch-sharing')).toBeNull();
    TestBed.resetTestingModule();
    const all2 = show({ ...FACTS, cardsByHand: 'all', sharing: null });
    expect(q(all2.el, 'launch-cards')?.textContent).toBe('Cards chosen by you: all of them.');
  });

  it('leaves the whole "Where" part out when the server gave no plan and nothing was chosen', () => {
    const { el } = show({ ...FACTS, sharing: null });
    expect(q(el, 'launch-where')).toBeNull();
  });

  it('says it is calculating, or that there is no estimate, and never takes Run away', () => {
    const pending = show({ ...FACTS, estimate: { state: 'pending' } });
    expect(q(pending.el, 'launch-estimate')?.textContent).toContain('Calculating');
    expect((q(pending.el, 'launch-run') as HTMLButtonElement).disabled).toBe(false);
    TestBed.resetTestingModule();
    const none = show({ ...FACTS, estimate: { state: 'none' } });
    expect(q(none.el, 'launch-estimate')?.textContent).toContain('No estimate');
    expect((q(none.el, 'launch-run') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says there is nothing to check, or lists what may be wrong with a way to go to each, and Run stays enabled', () => {
    const fine = show(FACTS);
    expect(q(fine.el, 'launch-nothing')).toBeTruthy();
    expect(all(fine.el, 'launch-check')).toHaveLength(0);
    TestBed.resetTestingModule();
    const faulty = show({
      ...FACTS,
      checks: [
        { kind: 'doubtful', step: 'chop', count: 2, piece: 4 },
        { kind: 'review', step: 'prompts', count: 3, piece: 7, message: 'piece 7 shows Luna in a wide shot' },
        { kind: 'estimate', step: 'render', message: 'config: bad' },
      ],
    });
    expect(q(faulty.el, 'launch-nothing')).toBeNull();
    const rows = all(faulty.el, 'launch-check');
    expect(rows.map((r) => r.dataset['kind'])).toEqual(['doubtful', 'review', 'estimate']);
    expect(rows[0].textContent).toContain('2 pieces of the Cut have doubtful words (the first is 4)');
    expect(rows[1].textContent).toContain('3 pieces need a look in Prompts');
    expect(rows[1].textContent).toContain('piece 7 shows Luna in a wide shot');
    expect(rows[2].textContent).toContain('The server refused the estimate: config: bad');
    expect((q(faulty.el, 'launch-run') as HTMLButtonElement).disabled).toBe(false);
  });

  it('goes to the step of a fault on its first piece, closes, and starts nothing', () => {
    const { el, seen, dialog } = show({ ...FACTS, checks: [{ kind: 'review', step: 'prompts', count: 3, piece: 7 }, { kind: 'sharing', step: 'render', message: 'busy' }] });
    all(el, 'launch-goto')[0].click();
    expect(seen.goTo).toEqual([{ step: 'prompts', piece: 7 }]);
    expect(seen).toMatchObject({ confirmed: 0, cancelled: 0 });
    expect(dialog.hasAttribute('open')).toBe(false);
    TestBed.resetTestingModule();
    const second = show({ ...FACTS, checks: [{ kind: 'sharing', step: 'render', message: 'busy' }] });
    all(second.el, 'launch-goto')[0].click();
    expect(second.seen.goTo).toEqual([{ step: 'render' }]);
  });

  it('Run confirms once, Cancel cancels once, and Escape or a close from outside cancels once too', () => {
    const run = show(FACTS);
    q(run.el, 'launch-run')?.click();
    expect(run.seen).toMatchObject({ confirmed: 1, cancelled: 0 });
    expect(run.dialog.hasAttribute('open')).toBe(false);
    TestBed.resetTestingModule();
    const cancel = show(FACTS);
    q(cancel.el, 'launch-cancel')?.click();
    expect(cancel.seen).toMatchObject({ confirmed: 0, cancelled: 1 });
    TestBed.resetTestingModule();
    const escape = show(FACTS);
    escape.dialog.close();
    expect(escape.seen).toMatchObject({ confirmed: 0, cancelled: 1 });
    escape.dialog.dispatchEvent(new Event('close'));
    expect(escape.seen.cancelled).toBe(1);
  });

  it('speaks the page language', () => {
    const { el } = show(FACTS, 'es');
    expect(q(el, 'launch-scenes')?.textContent).toContain('24 escenas');
    expect(q(el, 'launch-run')?.textContent).toContain('Lanzar');
    expect(q(el, 'launch-continuity')?.textContent).toBe('Continuidad: Reparto.');
  });
});
