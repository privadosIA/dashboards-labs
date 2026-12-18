import { TestBed } from '@angular/core/testing';
import { BusyService, type BusyActive, type BusyScopeRef } from '@lab/busy-ui';
import { STORY, StoryFailed, type Beat, type Story, type StoryPort, type Treatment, type Writer } from '@lab/story-kit';
import { Observable, Subject, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../core/options';
import { POLL_MS, StoryStore } from './story.store';

const story = (over: Partial<Story> = {}): Story => ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'story', working: null, ...over });
const treatment = (over: Partial<Treatment> = {}): Treatment => ({ logline: 'L', look: { palette: 'p' }, arc: 'A', cast: [], sets: [], costumes: [], by: 'director', approved: false, castApproved: false, extra: {}, ...over });
const writing = story({ working: { task: 'treatment', done: 0, of: 0, seconds: 1 } });

interface Fake extends StoryPort {
  loads: Observable<Story>[];
  gives: Observable<Story>[];
  saves: Treatment[];
  deletes: Observable<void>[];
  beats: { writer?: Writer; saved?: readonly Beat[]; approved?: boolean }[];
  beatAnswers: Observable<Story>[];
  calls: string[];
}

/** A port whose answers the test chooses, in order; what is asked is recorded. */
function fakePort(): Fake {
  const f = { loads: [] as Observable<Story>[], gives: [] as Observable<Story>[], saves: [] as Treatment[], deletes: [] as Observable<void>[], beats: [] as Fake['beats'], beatAnswers: [] as Observable<Story>[], calls: [] as string[] };
  const port = {
    ...f,
    load: (p: string) => {
      port.calls.push(`load ${p}`);
      return port.loads.shift() ?? of(story());
    },
    writeBeats: (p: string, writer?: Writer) => {
      port.calls.push(`writeBeats ${p}`);
      port.beats.push({ writer });
      return port.beatAnswers.shift() ?? of(story({ next: 'approve-beats', treatment: treatment({ approved: true }), plan: { beats: [], approved: false, by: 'director', note: '' } }));
    },
    saveBeats: (p: string, saved: readonly Beat[], approved?: boolean) => {
      port.calls.push(`saveBeats ${p}`);
      port.beats.push({ saved, approved });
      return port.beatAnswers.shift() ?? of(story({ next: approved ? 'cast' : 'approve-beats', treatment: treatment({ approved: true }), plan: { beats: [...saved], approved: approved === true, by: 'user', note: '' } }));
    },
    deleteStory: (p: string) => {
      port.calls.push(`delete ${p}`);
      return port.deletes.shift() ?? of(undefined);
    },
    give: (p: string) => {
      port.calls.push(`give ${p}`);
      return port.gives.shift() ?? of(story({ next: 'approve-treatment', treatment: treatment() }));
    },
    saveTreatment: (p: string, t: Treatment) => {
      port.calls.push(`save ${p}`);
      port.saves.push(t);
      return of(story({ next: t.approved ? 'beats' : 'approve-treatment', treatment: t }));
    },
  };
  return port as unknown as Fake;
}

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

function setup(port: Fake) {
  TestBed.configureTestingModule({ providers: [StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang: 'en' } }] });
  return TestBed.inject(StoryStore);
}

describe('StoryStore', () => {
  afterEach(() => vi.useRealTimers());

  it('reads the story of the project it opens and is ready with it', () => {
    const port = fakePort();
    port.loads.push(of(story({ next: 'approve-treatment', treatment: treatment() })));
    const store = setup(port);
    expect(store.status()).toBe('loading');
    store.open('mar');
    expect(port.calls).toEqual(['load mar']);
    expect(store.status()).toBe('ready');
    expect(store.story()?.next).toBe('approve-treatment');
    expect(store.project()).toBe('mar');
  });

  it('keeps the sentence of the server as it came when the story cannot be read, and reads again on reload', () => {
    const port = fakePort();
    port.loads.push(throwError(() => new StoryFailed('refused', 422, 'project "x" is not a video project')));
    const store = setup(port);
    store.open('x');
    expect(store.status()).toBe('failed');
    expect(store.failure()).toMatchObject({ kind: 'refused', message: 'project "x" is not a video project' });
    store.reload();
    expect(store.status()).toBe('ready');
    expect(store.failure()).toBeNull();
  });

  it('gives the story as a blocking job and replaces what it held with the answer', () => {
    const port = fakePort();
    const store = setup(port);
    store.open('mar');
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    store.give({ text: 'Luna goes to the pier.', mode: 'narrative', language: 'es' });
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0]).toMatchObject({ label: expect.stringMatching(/treatment/i), cancel: { kind: 'abort' } });
    expect(port.calls).toEqual(['load mar', 'give mar']);
    expect(store.story()?.next).toBe('approve-treatment');
    expect(store.busy()).toBeNull();
  });

  it('keeps the refusal of a write as it came, the story it held unchanged, and a 409 as busy', () => {
    const port = fakePort();
    port.loads.push(of(story({ next: 'approve-treatment', treatment: treatment() })));
    const store = setup(port);
    store.open('mar');
    port.gives.push(throwError(() => new StoryFailed('busy', 409, 'a model is writing in this project')));
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    expect(store.failure()).toMatchObject({ kind: 'busy', status: 409, message: 'a model is writing in this project' });
    expect(store.story()?.treatment?.logline).toBe('L');
    expect(store.busy()).toBeNull();
    store.clearFailure();
    expect(store.failure()).toBeNull();
  });

  it('turns an error that is not the library\'s into a failure with its message', () => {
    const port = fakePort();
    const store = setup(port);
    store.open('mar');
    port.gives.push(throwError(() => new Error('boom')));
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    expect(store.failure()).toMatchObject({ kind: 'failed', message: 'boom' });
  });

  it('saves the treatment, and approving is its own job', () => {
    const port = fakePort();
    const store = setup(port);
    store.open('mar');
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    store.saveTreatment(treatment({ logline: 'Other' }));
    store.approveTreatment(treatment());
    expect(run.mock.calls.map((c) => (c[0] as { label: string }).label)).toEqual([expect.stringMatching(/saving/i), expect.stringMatching(/approving/i)]);
    expect(port.saves.map((t) => t.approved)).toEqual([false, true]);
    expect(store.story()?.next).toBe('beats');
  });

  it('reads the story again every two seconds while a model is writing, and stops when it ends', () => {
    vi.useFakeTimers();
    const port = fakePort();
    port.loads.push(of(writing), of(writing), of(story({ next: 'approve-treatment', treatment: treatment() })));
    const store = setup(port);
    store.open('mar');
    expect(store.working()).toMatchObject({ task: 'treatment' });
    expect(store.canWrite()).toBe(false);
    vi.advanceTimersByTime(POLL_MS);
    expect(port.calls).toEqual(['load mar', 'load mar']);
    expect(store.working()).not.toBeNull();
    vi.advanceTimersByTime(POLL_MS);
    expect(port.calls).toHaveLength(3);
    expect(store.working()).toBeNull();
    expect(store.canWrite()).toBe(true);
    vi.advanceTimersByTime(POLL_MS * 5);
    expect(port.calls).toHaveLength(3);
  });

  it('stops reading again when the page goes away', () => {
    vi.useFakeTimers();
    const port = fakePort();
    port.loads.push(of(writing));
    const store = setup(port);
    store.open('mar');
    TestBed.resetTestingModule();
    vi.advanceTimersByTime(POLL_MS * 3);
    expect(port.calls).toEqual(['load mar']);
    expect(store.project()).toBe('mar');
  });

  it('offers no second write while one waits for its answer', () => {
    const port = fakePort();
    const answer = new Subject<Story>();
    const store = setup(port);
    store.open('mar');
    port.gives.push(answer);
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    expect(store.busy()).toBe('give');
    expect(store.canWrite()).toBe(false);
    answer.next(story({ next: 'approve-treatment', treatment: treatment() }));
    answer.complete();
    expect(store.canWrite()).toBe(true);
  });

  it('stopping the wait says so, abandons the request and reads what the server holds', () => {
    const port = fakePort();
    const never = new Subject<Story>();
    const store = setup(port);
    store.open('mar');
    port.gives.push(never);
    const scope = new Scope();
    TestBed.inject(BusyService).register(scope);
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    expect(scope.jobs[0].cancel?.kind).toBe('abort');
    expect(scope.jobs.map((j) => j.label())).toEqual(['The director is writing the treatment…']);
    port.loads.push(of(story({ next: 'approve-treatment', treatment: treatment({ logline: 'Written meanwhile' }) })));
    scope.jobs[0].requestCancel();
    expect(store.stopped()).toBe(true);
    expect(store.busy()).toBeNull();
    expect(port.calls).toEqual(['load mar', 'give mar', 'load mar']);
    expect(store.story()?.treatment?.logline).toBe('Written meanwhile');
    expect(never.observed).toBe(false);
    expect(TestBed.inject(BusyService).running()).toBe(0);
  });

  it('forgets that the wait was stopped when the next job starts', () => {
    const port = fakePort();
    const store = setup(port);
    store.open('mar');
    const scope = new Scope();
    TestBed.inject(BusyService).register(scope);
    port.gives.push(new Subject<Story>());
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    scope.jobs[0].requestCancel();
    expect(store.stopped()).toBe(true);
    store.give({ text: 'x', mode: 'narrative', language: 'es' });
    expect(store.stopped()).toBe(false);
  });

  it('starts from zero as a blocking job: throws the story away, then reads what the server holds', () => {
    const port = fakePort();
    port.loads.push(of(story({ next: 'approve-treatment', treatment: treatment() })));
    const store = setup(port);
    store.open('mar');
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    store.startOver();
    expect(run.mock.calls[0][0]).toMatchObject({ label: 'Leaving the story as new…', cancel: { kind: 'abort' } });
    expect(port.calls).toEqual(['load mar', 'delete mar', 'load mar']);
    expect(store.story()?.next).toBe('story');
    expect(store.story()?.treatment).toBeNull();
    expect(store.busy()).toBeNull();
  });

  it('keeps the story it held and the words of the server when the story cannot be thrown away', () => {
    const port = fakePort();
    port.loads.push(of(story({ next: 'approve-treatment', treatment: treatment() })));
    const store = setup(port);
    store.open('mar');
    port.deletes.push(throwError(() => new StoryFailed('busy', 409, 'this story is being written')));
    store.startOver();
    expect(store.failure()).toMatchObject({ kind: 'busy', status: 409, message: 'this story is being written' });
    expect(store.story()?.treatment?.logline).toBe('L');
    expect(port.calls).toEqual(['load mar', 'delete mar']);
    expect(store.busy()).toBeNull();
  });

  it('stops waiting for starting from zero like for any other job', () => {
    const port = fakePort();
    const store = setup(port);
    store.open('mar');
    const scope = new Scope();
    TestBed.inject(BusyService).register(scope);
    port.deletes.push(new Subject<void>());
    store.startOver();
    expect(scope.jobs.map((j) => j.label())).toEqual(['Leaving the story as new…']);
    scope.jobs[0].requestCancel();
    expect(store.stopped()).toBe(true);
    expect(port.calls).toEqual(['load mar', 'delete mar', 'load mar']);
  });

  describe('the scenes', () => {
    const one: Beat = { action: 'They meet.', place: 0, who: ['Luna'], lines: [{ who: 'Luna', text: 'Hello.' }], seconds: null, review: [], extra: {} };
    const approvedTreatment = story({ next: 'beats', treatment: treatment({ approved: true }) });

    it('has the director write them as a blocking job, with the writer only when one was chosen', () => {
      const port = fakePort();
      port.loads.push(of(approvedTreatment));
      const store = setup(port);
      store.open('mar');
      const run = vi.spyOn(TestBed.inject(BusyService), 'run');
      store.writeBeats();
      store.writeBeats({ provider: 'ollama', model: 'gemma4' });
      expect(run.mock.calls[0][0]).toMatchObject({ label: 'The director is writing the scenes…', cancel: { kind: 'abort' } });
      expect(port.beats).toEqual([{ writer: undefined }, { writer: { provider: 'ollama', model: 'gemma4' } }]);
      expect(store.story()?.next).toBe('approve-beats');
      expect(store.busy()).toBeNull();
    });

    it('saves them keeping the approval they had, and approving is its own job', () => {
      const port = fakePort();
      port.loads.push(of(approvedTreatment));
      const store = setup(port);
      store.open('mar');
      const run = vi.spyOn(TestBed.inject(BusyService), 'run');
      store.saveBeats([one], false);
      expect(run.mock.calls[0][0]).toMatchObject({ label: 'Saving the scenes…' });
      expect(port.beats[0]).toEqual({ saved: [one], approved: false });
      expect(store.story()?.next).toBe('approve-beats');
      store.approveBeats([one]);
      expect(run.mock.calls[1][0]).toMatchObject({ label: 'Approving the scenes…' });
      expect(port.beats[1]).toEqual({ saved: [one], approved: true });
      expect(store.story()?.next).toBe('cast');
    });

    it('keeps the refusal of the server as it came and the story it held, for each of the three', () => {
      const port = fakePort();
      port.loads.push(of(approvedTreatment));
      const store = setup(port);
      store.open('mar');
      const refusal = new StoryFailed('refused', 422, 'the beats cannot be approved: beat 1: Teo speaks but is not in it');
      for (const call of [() => store.writeBeats(), () => store.saveBeats([one], false), () => store.approveBeats([one])]) {
        port.beatAnswers.push(throwError(() => refusal));
        call();
        expect(store.failure()).toMatchObject({ kind: 'refused', status: 422, message: refusal.message });
        expect(store.story()?.next).toBe('beats');
        expect(store.busy()).toBeNull();
        store.clearFailure();
      }
    });

    it('says what is being written while the model writes the scenes, and reads again until it ends', () => {
      vi.useFakeTimers();
      const port = fakePort();
      port.loads.push(of({ ...approvedTreatment, working: { task: 'beats', done: 0, of: 0, seconds: 1 } }), of(story({ next: 'approve-beats', treatment: treatment({ approved: true }), plan: { beats: [], approved: false, by: 'director', note: '' } })));
      const store = setup(port);
      store.open('mar');
      expect(store.working()?.task).toBe('beats');
      expect(store.canWrite()).toBe(false);
      vi.advanceTimersByTime(POLL_MS + 10);
      expect(store.working()).toBeNull();
      expect(store.canWrite()).toBe(true);
    });
  });
});
