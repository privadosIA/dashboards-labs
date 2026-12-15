import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BusyService, type BusyActive, type BusyScopeRef } from '@lab/busy-ui';
import { Subject, firstValueFrom, throwError } from 'rxjs';

import { InMemoryVideoclip } from '../port/in-memory.adapter';
import type { Chop, HeardWords } from '../port/model';
import { VideoclipFailed } from '../port/port';
import { VIDEOCLIP } from '../port/tokens';
import { fingerprint } from './chop-history';
import { VideoclipStore } from './videoclip.store';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const go = <T>(o: import('rxjs').Observable<T>) => firstValueFrom(o);

async function ready() {
  const port = new InMemoryVideoclip();
  TestBed.configureTestingModule({ providers: [VideoclipStore, { provide: VIDEOCLIP, useValue: port }] });
  const store = TestBed.inject(VideoclipStore);
  await go(port.chop(SONG, { way: 'fixed', everySeconds: 6 }));
  store.open(SONG);
  return { port, store };
}
const cuts = (store: VideoclipStore) => fingerprint(store.chop());

describe('the history of the hand edits of the cuts', () => {
  it('has nothing to undo before an edit, and offers Undo after one', async () => {
    const { store } = await ready();
    expect(store.nextUndo()).toBeNull();
    expect(store.nextRedo()).toBeNull();
    store.editChop({ op: 'join', piece: 2 });
    expect(store.nextUndo()).toMatchObject({ op: 'join', piece: 2 });
    expect(store.nextRedo()).toBeNull();
    expect(store.lastStep()).toMatchObject({ kind: 'did', op: 'join', piece: 2 });
  });

  it('takes an edit back to the very same cuts and does it again', async () => {
    const { store } = await ready();
    const start = cuts(store);
    store.editChop({ op: 'join', piece: 2 });
    const joined = cuts(store);
    expect(joined).not.toBe(start);
    store.undoChop();
    expect(cuts(store)).toBe(start);
    expect(store.nextUndo()).toBeNull();
    expect(store.nextRedo()).toMatchObject({ op: 'join', piece: 2 });
    expect(store.lastStep()).toMatchObject({ kind: 'undid', op: 'join' });
    store.redoChop();
    expect(cuts(store)).toBe(joined);
    expect(store.nextRedo()).toBeNull();
    expect(store.lastStep()).toMatchObject({ kind: 'redid' });
  });

  it('takes three edits back one by one and forward again, and a new edit empties Redo', async () => {
    const { store } = await ready();
    const c0 = cuts(store);
    store.editChop({ op: 'split', piece: 2, at: 9, noSnap: true });
    const c1 = cuts(store);
    store.editChop({ op: 'delete_cut', piece: 3 });
    const c2 = cuts(store);
    store.editChop({ op: 'move', piece: 2, at: 8.1, noSnap: true });
    const c3 = cuts(store);
    store.undoChop();
    expect(cuts(store)).toBe(c2);
    store.undoChop();
    expect(cuts(store)).toBe(c1);
    store.undoChop();
    expect(cuts(store)).toBe(c0);
    store.redoChop();
    store.redoChop();
    store.redoChop();
    expect(cuts(store)).toBe(c3);
    store.undoChop();
    store.editChop({ op: 'join', piece: 1 });
    expect(store.nextRedo()).toBeNull();
    expect(store.nextUndo()).toMatchObject({ op: 'join', piece: 1 });
  });

  it('keeps the history and says the server\'s words when an undo is refused', async () => {
    const { store, port } = await ready();
    store.editChop({ op: 'join', piece: 2 });
    const joined = cuts(store);
    port.editChop = () => throwError(() => new VideoclipFailed('busy', 409, 'a run is in progress'));
    store.undoChop();
    expect(store.editFailure()?.message).toBe('a run is in progress');
    expect(cuts(store)).toBe(joined);
    expect(store.nextUndo()).toMatchObject({ op: 'join', piece: 2 });
    expect(store.busy()).toBeNull();
  });

  it('empties it for a new chop, for hearing the words again and for opening the song again', async () => {
    const { store } = await ready();
    store.editChop({ op: 'join', piece: 2 });
    store.chopSong({ way: 'fixed', everySeconds: 6 });
    expect(store.nextUndo()).toBeNull();
    store.editChop({ op: 'join', piece: 2 });
    expect(store.nextUndo()).not.toBeNull();
    store.hearWords('auto', { way: 'fixed', everySeconds: 6 });
    expect(store.nextUndo()).toBeNull();
    store.editChop({ op: 'join', piece: 3 });
    store.open(SONG);
    expect(store.nextUndo()).toBeNull();
    expect(store.lastStep()).toBeNull();
  });

  it('stops offering it when the chop is no longer the one the edits left, and starts a new history with the next edit', async () => {
    const { store, port } = await ready();
    store.editChop({ op: 'join', piece: 2 });
    expect(store.nextUndo()).not.toBeNull();
    await go(port.editChop(SONG, { op: 'join', piece: 1 })); // another dashboard changes the cuts
    store.reload();
    expect(store.nextUndo()).toBeNull();
    store.editChop({ op: 'split', piece: 1, at: 3, noSnap: true });
    expect(store.nextUndo()).toMatchObject({ op: 'split', piece: 1 });
    store.undoChop();
    expect(store.nextUndo()).toBeNull();
  });

  it('counts the prompts the server dropped for the pieces that changed, which Undo does not bring back', async () => {
    const { store, port } = await ready();
    await go(port.writeTreatment(SONG, 'x', {}));
    await go(port.saveTreatment(SONG, { logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }], approved: true }));
    await go(port.writePrompts(SONG, false, {}));
    store.reload();
    const prompts = store.direction().prompts.length;
    expect(prompts).toBeGreaterThan(2);
    store.editChop({ op: 'join', piece: 2 });
    expect(store.promptsDropped()).toBeGreaterThan(0);
    expect(store.direction().prompts.length).toBeLessThan(prompts);
    const remaining = store.direction().prompts.length;
    store.undoChop();
    expect(store.direction().prompts.length).toBeLessThanOrEqual(remaining);
  });

  describe('taking the hand cuts away', () => {
    it('undoes every step down to the chop the person started with, and Redo goes forward again', async () => {
      const { store } = await ready();
      const start = cuts(store);
      store.editChop({ op: 'split', piece: 2, at: 9, noSnap: true });
      const c1 = cuts(store);
      store.editChop({ op: 'join', piece: 4 });
      store.editChop({ op: 'move', piece: 2, at: 7.2, noSnap: true });
      expect(store.undoCount()).toBe(3);
      store.undoAll();
      expect(cuts(store)).toBe(start);
      expect(store.undoAllRun()).toEqual({ total: 3, undone: 3 });
      expect(store.undoCount()).toBe(0);
      expect(store.nextRedo()).toMatchObject({ op: 'split', piece: 2 });
      store.redoChop();
      expect(cuts(store)).toBe(c1);
    });

    it('does nothing with one step, which is what Undo is for', async () => {
      const { store } = await ready();
      store.editChop({ op: 'join', piece: 2 });
      expect(store.undoCount()).toBe(1);
      store.undoAll();
      expect(store.undoAllRun()).toBeNull();
      expect(store.nextUndo()).not.toBeNull();
    });

    it('stops at the first refusal with the server\'s words, says how far it got and keeps the steps it did not undo', async () => {
      const { store, port } = await ready();
      store.editChop({ op: 'split', piece: 2, at: 9, noSnap: true });
      store.editChop({ op: 'join', piece: 4 });
      store.editChop({ op: 'move', piece: 2, at: 7.2, noSnap: true });
      const real = port.editChop.bind(port);
      let calls = 0;
      port.editChop = (song, edit) => (++calls === 2 ? throwError(() => new VideoclipFailed('busy', 409, 'a run is in progress')) : real(song, edit));
      store.undoAll();
      expect(store.undoAllRun()).toEqual({ total: 3, undone: 1 });
      expect(store.editFailure()?.message).toBe('a run is in progress');
      expect(store.undoCount()).toBe(2);
      expect(store.nextRedo()).toMatchObject({ op: 'move' });
      expect(store.busy()).toBeNull();
    });

    it('goes back to the automatic cuts with the options of the chop that is on the server, not the form\'s, and without the hand cuts', async () => {
      const { store, port } = await ready();
      await go(port.chop(SONG, { way: 'fixed', everySeconds: 4, size: '1024x576', fps: 24 }));
      store.open(SONG);
      store.editChop({ op: 'join', piece: 2 });
      expect(store.chop()?.edited).toBe(true);
      const chop = vi.spyOn(port, 'chop');
      store.resetCuts({ way: 'auto', minSeconds: 4, maxSeconds: 8, size: '1280x720', fps: 25, keepEdits: true });
      expect(chop).toHaveBeenCalledTimes(1);
      const used = chop.mock.calls[0][1];
      expect(used).toMatchObject({ way: 'fixed', everySeconds: 4, size: '1024x576', fps: 24, keepEdits: false });
      expect(store.chop()?.edited).toBeUndefined();
      expect(store.undoCount()).toBe(0);
      expect(store.nextUndo()).toBeNull();
    });

    it('works after the page was opened again, which is when there is no history', async () => {
      const { store, port } = await ready();
      store.editChop({ op: 'split', piece: 2, at: 9, noSnap: true });
      store.open(SONG);
      expect(store.undoCount()).toBe(0);
      expect(store.chop()?.edited).toBe(true);
      store.resetCuts({});
      expect(store.chop()?.edited).toBeUndefined();
      expect(cuts(store)).toBe(fingerprint((await go(port.load(SONG))).chop));
    });

    it('keeps the options of the chop read by the page for the form, and refills them only when the page reads the song', async () => {
      const { store } = await ready();
      const reads = store.optionsRead();
      expect(store.storedOptions()).toMatchObject({ way: 'fixed', everySeconds: 6 });
      store.editChop({ op: 'join', piece: 2 });
      expect(store.optionsRead()).toBe(reads);
      expect(store.storedOptions()).toMatchObject({ way: 'fixed' });
      store.chopSong({ way: 'line' });
      // The options follow the chop the person made, for a form made again later; a live form is not refilled (the counter does not move).
      expect(store.storedOptions()).toMatchObject({ way: 'line' });
      expect(store.optionsRead()).toBe(reads);
      store.reload();
      expect(store.optionsRead()).toBe(reads + 1);
    });
  });
});

describe('the lines of a piece corrected by hand', () => {
  it('replaces the chop with the one the server answers, and leaves the history of the cuts alone', async () => {
    const { store } = await ready();
    store.editChop({ op: 'join', piece: 2 });
    const cutsNow = cuts(store);
    const text = vi.fn();
    store.editLines({ op: 'edit', piece: 1, line: 1, text: ' What was sung ' }, text);
    expect(text).toHaveBeenCalledOnce();
    expect(store.chop()?.pieces[0].lines[0]).toMatchObject({ text: 'What was sung', heard: 'yes', edited: true });
    expect(store.chop()?.linesEdited).toBe(true);
    expect(cuts(store)).toBe(cutsNow);
    expect(store.nextUndo()).toMatchObject({ op: 'join', piece: 2 });
    expect(store.lastStep()).toMatchObject({ kind: 'did', op: 'join' });
    expect(store.busy()).toBeNull();
    expect(store.editFailure()).toBeNull();
    store.undoChop();
    expect(store.chop()?.pieces[0].lines[0].text).toBe('What was sung');
  });

  it('deletes and adds a line, and the piece keeps its limits', async () => {
    const { store } = await ready();
    const [start, end] = [store.chop()!.pieces[0].start, store.chop()!.pieces[0].end];
    store.editLines({ op: 'delete', piece: 1, line: 1 });
    expect(store.chop()?.pieces[0].lines).toEqual([]);
    store.editLines({ op: 'add', piece: 1, after: 0, text: 'A line' });
    expect(store.chop()?.pieces[0].lines).toEqual([{ text: 'A line', start, end, heard: 'yes', edited: true }]);
    expect([store.chop()?.pieces[0].start, store.chop()?.pieces[0].end]).toEqual([start, end]);
  });

  it('keeps the chop and says the server words when it is refused, and the next edit clears them', async () => {
    const { store } = await ready();
    const before = store.chop();
    const done = vi.fn();
    store.editLines({ op: 'edit', piece: 1, line: 9, text: 'x' }, done);
    expect(done).not.toHaveBeenCalled();
    expect(store.chop()).toBe(before);
    expect(store.editFailure()).toMatchObject({ kind: 'refused', status: 422 });
    expect(store.busy()).toBeNull();
    store.editLines({ op: 'edit', piece: 1, line: 1, text: 'fine' });
    expect(store.editFailure()).toBeNull();
  });

  it('does nothing while something else runs', async () => {
    const { store } = await ready();
    store.busy.set('chop');
    store.editLines({ op: 'delete', piece: 1, line: 1 });
    expect(store.chop()?.pieces[0].lines).toHaveLength(1);
  });
});

describe('what the person says before drawing a member of the cast', () => {
  async function withCast() {
    const r = await ready();
    r.store.writeTreatment('an idea', {});
    r.store.loadCastModels();
    const spy = vi.spyOn(r.port, 'drawReference');
    const evan = () => r.store.treatment()!.cast.find((m) => m.name === 'Evan')!;
    return { ...r, spy, evan };
  }

  it('lists the models once and starts the box on the description and the select on Automatic', async () => {
    const { store, port, evan } = await withCast();
    const models = vi.spyOn(port, 'castModels');
    store.loadCastModels();
    expect(models).not.toHaveBeenCalled();
    expect(store.castModels().map((m) => m.id)).toEqual(['ideogram-4.6-q4', 'flux-kontext-q4', 'qwen-image-edit-q4']);
    expect(store.castText(evan())).toBe(evan().description);
    expect(store.castModel(evan())).toBe('');
  });

  it('sends neither the text nor the model when the person touched nothing', async () => {
    const { store, spy } = await withCast();
    store.drawPicture('Evan');
    expect(spy).toHaveBeenCalledWith(SONG, 'Evan', {});
  });

  it('sends what was changed, then keeps the model on the next draw and the text the server kept', async () => {
    const { store, spy, evan } = await withCast();
    store.setCastText('Evan', 'an octopus in a sailor hat');
    store.setCastModel('Evan', 'ideogram-4.6-q4');
    store.drawPicture('Evan');
    expect(spy).toHaveBeenLastCalledWith(SONG, 'Evan', { prompt: 'an octopus in a sailor hat', model: 'ideogram-4.6-q4' });
    expect(evan()).toMatchObject({ referenceModel: 'ideogram-4.6-q4', referencePrompt: 'an octopus in a sailor hat' });
    expect(store.castText(evan())).toBe('an octopus in a sailor hat');
    expect(store.castModel(evan())).toBe('ideogram-4.6-q4');
    store.drawPicture('Evan');
    expect(spy).toHaveBeenLastCalledWith(SONG, 'Evan', { model: 'ideogram-4.6-q4' });
  });

  it('sends an empty text to go back to the description, either emptied or written as the description', async () => {
    const { store, spy, evan } = await withCast();
    store.setCastText('Evan', 'an octopus');
    store.drawPicture('Evan');
    store.setCastText('Evan', '');
    store.drawPicture('Evan');
    expect(spy).toHaveBeenLastCalledWith(SONG, 'Evan', { prompt: '', model: 'ideogram-4.6-q4' });
    expect(evan().referencePrompt).toBeNull();
    store.setCastText('Evan', 'an octopus');
    store.drawPicture('Evan');
    store.setCastText('Evan', evan().description);
    store.drawPicture('Evan');
    expect(spy).toHaveBeenLastCalledWith(SONG, 'Evan', { prompt: '', model: 'ideogram-4.6-q4' });
  });

  it('keeps what was typed and the picture when the server refuses the model, and does not take the approval back by typing', async () => {
    const { store, evan } = await withCast();
    store.drawPicture('Evan');
    store.drawPicture('Mara');
    store.approveCast();
    expect(store.treatment()?.castApproved).toBe(true);
    store.setCastText('Evan', 'an octopus');
    store.setCastModel('Evan', 'qwen-image-edit-q4');
    expect(store.treatment()?.castApproved).toBe(true);
    const before = evan().reference;
    store.drawPicture('Evan');
    expect(store.failure()?.message).toContain('cannot draw now');
    expect(store.castText(evan())).toBe('an octopus');
    expect(store.castModel(evan())).toBe('qwen-image-edit-q4');
    expect(evan().reference).toBe(before);
    expect(store.treatment()?.castApproved).toBe(true);
  });

  it('sends no model when the server lists none, even for a picture drawn with one', async () => {
    const { store, spy } = await withCast();
    store.drawPicture('Evan');
    store.castModels.set([]);
    store.drawPicture('Evan');
    expect(spy).toHaveBeenLastCalledWith(SONG, 'Evan', {});
  });
});

describe('the jobs of the videoclip that block the page', () => {
  /** A scope that only remembers its jobs, so the veil is tested through the jobs the store declares. */
  class Scope implements BusyScopeRef {
    readonly jobs: BusyActive[] = [];
    page = (): boolean => true;
    attach(job: BusyActive): void {
      this.jobs.push(job);
    }
    detach(job: BusyActive): void {
      this.jobs.splice(this.jobs.indexOf(job), 1);
    }
  }

  async function withScope() {
    const made = await ready();
    const scope = new Scope();
    const busy = TestBed.inject(BusyService);
    busy.register(scope);
    return { ...made, scope, busy };
  }

  it('declares the chop as a job that says what it does, and ends it when the answer comes', async () => {
    const { port, store, scope, busy } = await withScope();
    const answer = new Subject<Chop>();
    vi.spyOn(port, 'chop').mockReturnValue(answer);
    store.chopSong({});
    expect(busy.running()).toBe(1);
    expect(scope.jobs.map((j) => j.label())).toEqual(['Chopping the song…']);
    expect(store.busy()).toBe('chop');
    answer.next((await go(port.load(SONG))).chop!);
    answer.complete();
    expect(busy.running()).toBe(0);
    expect(store.busy()).toBeNull();
  });

  it('offers Stop waiting, never Cancel, for what the server cannot stop', async () => {
    const { port, store, scope } = await withScope();
    vi.spyOn(port, 'chop').mockReturnValue(new Subject<Chop>());
    store.chopSong({});
    expect(scope.jobs[0].cancel?.kind).toBe('abort');
  });

  it('stops waiting: the request is abandoned, the page says so and reads what the server holds', async () => {
    const { port, store, scope, busy } = await withScope();
    const answer = new Subject<Chop>();
    vi.spyOn(port, 'chop').mockReturnValue(answer);
    const load = vi.spyOn(port, 'load');
    store.chopSong({});
    load.mockClear();
    scope.jobs[0].requestCancel();
    expect(answer.observed).toBe(false);
    expect(busy.running()).toBe(0);
    expect(store.busy()).toBeNull();
    expect(store.stopped()).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.failure()).toBeNull();
  });

  it('forgets that the wait was stopped when the next job starts', async () => {
    const { port, store, scope } = await withScope();
    vi.spyOn(port, 'chop').mockReturnValue(new Subject<Chop>());
    store.chopSong({});
    scope.jobs[0].requestCancel();
    expect(store.stopped()).toBe(true);
    store.chopSong({});
    expect(store.stopped()).toBe(false);
  });

  it('keeps the guard of the store: a second call is refused while the first runs', async () => {
    const { port, store } = await withScope();
    const edits = vi.spyOn(port, 'editChop').mockReturnValue(new Subject<Chop>());
    store.editChop({ op: 'join', piece: 2 });
    store.editChop({ op: 'join', piece: 2 });
    expect(edits).toHaveBeenCalledTimes(1);
  });

  it('declares hearing the words and chopping again as one job, and stopping the wait stops both calls', async () => {
    const { port, store, scope, busy } = await withScope();
    const hearing = new Subject<HeardWords>();
    vi.spyOn(port, 'hearWords').mockReturnValue(hearing);
    store.hearWords('auto', {});
    expect(scope.jobs.map((j) => j.label())).toEqual(['Hearing the words and chopping again…']);
    scope.jobs[0].requestCancel();
    expect(hearing.observed).toBe(false);
    expect(busy.running()).toBe(0);
    expect(store.stopped()).toBe(true);
  });

  it('declares the edits of the lines as one job even when they are two calls, and veils the window when there is one', async () => {
    const { port, store, scope, busy } = await withScope();
    const window = new Scope();
    busy.register(window);
    store.windowScope.set(window);
    const first = new Subject<Chop>();
    vi.spyOn(port, 'editLines').mockReturnValue(first);
    const piece = store.chop()!.pieces[0];
    store.retimeLine(1, 1, 'x', piece.start + 0.1, piece.start + 0.5);
    expect(window.jobs.map((j) => j.label())).toEqual(['Changing the lines…']);
    expect(scope.jobs).toEqual([]);
    expect(busy.running()).toBe(1);
  });

  it('holds the screen across all the steps of Undo all, and lets it go when they are done', async () => {
    const { store, scope, busy } = await withScope();
    store.editChop({ op: 'join', piece: 2 });
    store.editChop({ op: 'join', piece: 2 });
    const seen: number[] = [];
    const watch = vi.spyOn(scope, 'attach').mockImplementation((job) => {
      scope.jobs.push(job);
      seen.push(scope.jobs.length);
    });
    store.undoAll();
    expect(busy.running()).toBe(0);
    expect(Math.max(...seen)).toBeGreaterThanOrEqual(2);
    watch.mockRestore();
  });
});

describe('what the store keeps for the Render step', () => {
  it('keeps the choices the project was made with, so the launch summary can say them', async () => {
    const { store } = await ready();
    store.makeProject({ id: 'clip', yaml: 'y', continuity: 'look', lyrics: 'none', imageModel: 'krea-2-turbo' });
    await vi.waitFor(() => expect(store.made()?.id).toBe('clip'));
    expect(store.made()?.choices).toMatchObject({ id: 'clip', continuity: 'look', imageModel: 'krea-2-turbo' });
  });

  it('goes to a step on a piece, and the step takes that piece once', async () => {
    const { store } = await ready();
    expect(store.takeFocus()).toBeNull();
    store.goToPiece('prompts', 7);
    expect(store.step()).toBe('prompts');
    expect(store.takeFocus()).toBe(7);
    expect(store.takeFocus()).toBeNull();
    store.goToPiece('chop', null);
    expect(store.step()).toBe('chop');
    expect(store.takeFocus()).toBeNull();
  });
});
