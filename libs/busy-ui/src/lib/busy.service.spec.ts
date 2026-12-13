import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';

import type { BusyActive, BusyScopeRef } from './busy.model';
import { BusyAbandoned, BusyService } from './busy.service';
import { provideBusyUi } from './provide-busy-ui';

/** A scope that only remembers its jobs, to test the service without drawing anything. */
class FakeScope implements BusyScopeRef {
  readonly jobs: BusyActive[] = [];
  constructor(private readonly isPage = false) {}
  page = (): boolean => this.isPage;
  attach(job: BusyActive): void {
    this.jobs.push(job);
  }
  detach(job: BusyActive): void {
    this.jobs.splice(this.jobs.indexOf(job), 1);
  }
}

describe('BusyService', () => {
  let busy: BusyService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideBusyUi({ lang: 'en' })] });
    busy = TestBed.inject(BusyService);
  });
  afterEach(() => vi.useRealTimers());

  it('tracks a job from start to end, even where no scope exists (a kit on its own)', () => {
    const job = busy.start({ label: 'Working…' });
    expect(busy.running()).toBe(1);
    expect(job.state()).toBe('running');
    job.end();
    expect(busy.running()).toBe(0);
    expect(job.state()).toBe('ended');
    job.end();
    expect(busy.running()).toBe(0);
  });

  it('puts a job in the page scope when it names none, and in its own scope when it does', () => {
    const page = new FakeScope(true);
    const window = new FakeScope();
    busy.register(window);
    busy.register(page);
    const a = busy.start({ label: 'a' });
    const b = busy.start({ label: 'b', scope: window });
    expect(page.jobs.map((j) => j.label())).toEqual(['a']);
    expect(window.jobs.map((j) => j.label())).toEqual(['b']);
    a.end();
    b.end();
    expect(page.jobs).toEqual([]);
    expect(window.jobs).toEqual([]);
  });

  it('says a new sentence and a progress while the job runs', () => {
    const scope = new FakeScope(true);
    busy.register(scope);
    const job = busy.start({ label: 'Chopping…' });
    job.update({ label: 'Hearing…', progress: { done: 2, of: 5 } });
    expect(job.label()).toBe('Hearing…');
    expect(job.progress()).toEqual({ done: 2, of: 5 });
    job.update({ progress: null });
    expect(job.progress()).toBeNull();
  });

  describe('run', () => {
    it('gives the values of the source and ends the job when it completes', () => {
      const values: number[] = [];
      let completed = false;
      busy.run({ label: 'x' }, of(1, 2)).subscribe({ next: (v) => values.push(v), complete: () => (completed = true) });
      expect(values).toEqual([1, 2]);
      expect(completed).toBe(true);
      expect(busy.running()).toBe(0);
    });

    it('ends the job when the source fails, and passes the failure on', () => {
      let failure: unknown;
      busy.run({ label: 'x' }, throwError(() => new Error('refused'))).subscribe({ error: (e) => (failure = e) });
      expect((failure as Error).message).toBe('refused');
      expect(busy.running()).toBe(0);
    });

    it('ends the job when it is unsubscribed, and accepts a promise', async () => {
      const source = new Subject<number>();
      const subscription = busy.run({ label: 'x' }, source).subscribe();
      expect(busy.running()).toBe(1);
      subscription.unsubscribe();
      expect(busy.running()).toBe(0);
      expect(source.observed).toBe(false);
      const value = await new Promise<number>((resolve) => busy.run({ label: 'p' }, Promise.resolve(7)).subscribe(resolve));
      expect(value).toBe(7);
      expect(busy.running()).toBe(0);
    });

    it('does nothing until it is subscribed', () => {
      busy.run({ label: 'x' }, of(1));
      expect(busy.running()).toBe(0);
    });
  });

  describe('Stop waiting (a cancel of kind abort)', () => {
    it('abandons the source, runs `then`, and the observable completes with no value', () => {
      const source = new Subject<number>();
      const then = vi.fn();
      const scope = new FakeScope(true);
      busy.register(scope);
      const values: number[] = [];
      let completed = false;
      busy.run({ label: 'Chopping…', cancel: { kind: 'abort', then } }, source).subscribe({ next: (v) => values.push(v), complete: () => (completed = true) });
      const job = scope.jobs[0];
      job.requestCancel();
      expect(then).toHaveBeenCalledTimes(1);
      expect(source.observed).toBe(false);
      expect(job.state()).toBe('abandoned');
      expect(completed).toBe(true);
      expect(values).toEqual([]);
      expect(scope.jobs).toEqual([]);
      expect(busy.running()).toBe(0);
    });

    it('gives a BusyAbandoned error instead of a silent completion when the caller asked for one', () => {
      const source = new Subject<number>();
      const scope = new FakeScope(true);
      busy.register(scope);
      let failure: unknown;
      let completed = false;
      busy.run({ label: 'Deleting…', onAbandon: 'error', cancel: { kind: 'abort' } }, source).subscribe({ error: (e) => (failure = e), complete: () => (completed = true) });
      scope.jobs[0].requestCancel();
      expect(failure).toBeInstanceOf(BusyAbandoned);
      expect((failure as Error).message).toContain('stopped waiting');
      expect(completed).toBe(false);
      expect(busy.running()).toBe(0);
    });

    it('is only done once, and only while the job runs', () => {
      const then = vi.fn();
      const job = busy.start({ label: 'x', cancel: { kind: 'abort', then } });
      job.requestCancel();
      job.requestCancel();
      expect(then).toHaveBeenCalledTimes(1);
    });
  });

  describe('Cancel (a cancel of kind server)', () => {
    it('asks the server and keeps the job until its source ends', async () => {
      const ask = vi.fn(() => Promise.resolve());
      const source = new Subject<number>();
      const scope = new FakeScope(true);
      busy.register(scope);
      busy.run({ label: 'Rendering…', cancel: { kind: 'server', run: ask } }, source).subscribe();
      const job = scope.jobs[0];
      job.requestCancel();
      expect(ask).toHaveBeenCalledTimes(1);
      expect(job.cancelling()).toBe(true);
      job.requestCancel();
      expect(ask).toHaveBeenCalledTimes(1);
      await Promise.resolve();
      expect(job.state()).toBe('running');
      source.complete();
      expect(job.state()).toBe('ended');
    });

    it('shows the refusal in the server\'s words and goes on running, ready to be asked again', async () => {
      const scope = new FakeScope(true);
      busy.register(scope);
      let answer: 'refuse' | 'accept' = 'refuse';
      const job = busy.start({ label: 'x', cancel: { kind: 'server', run: () => (answer === 'refuse' ? Promise.reject({ error: { error: { message: 'run already finished' } } }) : Promise.resolve()) } });
      job.requestCancel();
      await Promise.resolve();
      await Promise.resolve();
      expect(job.cancelFailure()).toBe('run already finished');
      expect(job.cancelling()).toBe(false);
      expect(job.state()).toBe('running');
      answer = 'accept';
      job.requestCancel();
      expect(job.cancelFailure()).toBeNull();
    });

    it('accepts an observable as the way to ask', () => {
      const ask = vi.fn(() => of(null));
      const job = busy.start({ label: 'x', cancel: { kind: 'server', run: ask } });
      job.requestCancel();
      expect(ask).toHaveBeenCalled();
    });
  });

  it('says a job is taking longer than usual after the default time, or after one and a half times its own', () => {
    const slow = busy.start({ label: 'a' });
    const own = busy.start({ label: 'b', expectedSeconds: 10 });
    expect(slow.slow()).toBe(false);
    vi.advanceTimersByTime(15_000);
    expect(own.slow()).toBe(true);
    expect(slow.slow()).toBe(false);
    vi.advanceTimersByTime(5_000);
    expect(slow.slow()).toBe(true);
  });

  it('ends the jobs of a scope that goes away, and abandons the request only when the job asked for it', () => {
    const kept = new Subject<number>();
    const dropped = new Subject<number>();
    const scope = new FakeScope(true);
    busy.register(scope);
    busy.run({ label: 'kept' }, kept).subscribe();
    busy.run({ label: 'dropped', abortOnDestroy: true, cancel: { kind: 'abort' } }, dropped).subscribe();
    busy.releaseJobs([...scope.jobs]);
    expect(busy.running()).toBe(0);
    expect(kept.observed).toBe(true);
    expect(dropped.observed).toBe(false);
  });
});
