import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { FoldersStore } from './folders.store';
import { answer, folder, job, media, refusal } from './folders.fixtures';

describe('FoldersStore', () => {
  let http: HttpTestingController;
  let store: FoldersStore;
  /** Lets the promises of a call that was answered run. */
  const flushPromises = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), FoldersStore, { provide: TicketService, useValue: { withTicket: (url: string) => url } }],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(FoldersStore);
    vi.useFakeTimers();
  });
  afterEach(() => {
    store.ngOnDestroy();
    vi.useRealTimers();
    http.verify();
  });

  it('reads once and does not look again when nothing is going on', async () => {
    const read = store.read();
    http.expectOne('/api/folders').flush(answer());
    await read;
    expect(store.folders().map((f) => f.role)).toEqual(['models', 'media']);
    expect(store.working()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_000);
    http.expectNone('/api/folders');
  });

  it('looks again every second while a copy goes on and stops when it waits for the restart, and then looks less often', async () => {
    const read = store.read();
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'copying' }) }));
    await read;
    expect(store.working()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'copying', bytes_done: 60_000_000_000 }) }));
    await flushPromises();
    expect(store.job()?.bytes_done).toBe(60_000_000_000);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'restart-pending', verified: true }), restart: { pending: true, how: 'automatic' } }));
    await flushPromises();
    expect(store.working()).toBe(false);
    expect(store.waitingForRestart()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectNone('/api/folders');
    await vi.advanceTimersByTimeAsync(4000);
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'restart-pending', verified: true }), restart: { pending: true, how: 'automatic' } }));
  });

  it('shows the same copy after a reload: what the server says is what the card knows', async () => {
    const first = store.read();
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'copying', files_done: 700 }) }));
    await first;
    expect(store.jobOf('models')?.files_done).toBe(700);
    expect(store.jobOf('media')).toBeNull();
  });

  it('is absent on a server without the routes and a failure on any other error, with the card kept when it was read before', async () => {
    const read = store.read();
    http.expectOne('/api/folders').flush({}, { status: 404, statusText: 'Not Found' });
    await read;
    expect(store.absent()).toBe(true);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), FoldersStore, { provide: TicketService, useValue: { withTicket: (url: string) => url } }] });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(FoldersStore);
    const failing = store.read();
    http.expectOne('/api/folders').flush({}, { status: 500, statusText: 'Server Error' });
    await failing;
    expect(store.absent()).toBe(false);
    expect(store.loadFailed()).toBe(true);
  });

  it('keeps what the server refused with the folder, and a change starts looking', async () => {
    const read = store.read();
    http.expectOne('/api/folders').flush(answer());
    await read;
    const started = store.change({ role: 'models', dir: '/mnt/nas/models', mode: 'copy' });
    http.expectOne('/api/folders/change').flush(job({ state: 'checking' }), { status: 202, statusText: 'Accepted' });
    expect((await started).state).toBe('checking');
    expect(store.working()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/folders').flush(answer({ job: job({ state: 'copying' }) }));
    await flushPromises();

    const refused = store.change({ role: 'models', dir: '/mnt/x', mode: 'copy' });
    http.expectOne('/api/folders/change').flush(refusal('busy', { busy: [{ kind: 'run', id: 'r1' }] }), { status: 409, statusText: 'Conflict' });
    await expect(refused).rejects.toBeTruthy();
    const body = store.refuse('models', await refused.catch((e) => e));
    expect(body?.error.reason).toBe('busy');
    expect(store.refused()?.role).toBe('models');
  });

  describe('the restart', () => {
    const pendingAnswer = (how: 'automatic' | 'manual' = 'automatic') =>
      answer({ folders: [folder(), media()], job: job({ state: 'restart-pending', verified: true }), restart: { pending: true, how, command: how === 'manual' ? 'sudo systemctl restart veritmo' : undefined } });
    const backAnswer = () => answer({ folders: [folder({ dir: '/mnt/nas/models', source: 'choice' }), media()], job: job({ state: 'done', verified: true }) });

    async function pending(how: 'automatic' | 'manual' = 'automatic') {
      const read = store.read();
      http.expectOne('/api/folders').flush(pendingAnswer(how));
      await read;
      store.pendingPollMs = 1_000_000;
    }

    it('waits while the server is off, asks again by itself and says the new folder is in use when it is back', async () => {
      await pending();
      const restarting = store.restartNow();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'automatic' }, { status: 202, statusText: 'Accepted' });
      await restarting;
      expect(store.phase()).toBe('waiting');
      expect(store.restarting()?.to).toBe('/mnt/nas/models');
      // the server is off: the connection fails, and that is not shown as an error
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').error(new ProgressEvent('error'));
      await flushPromises();
      expect(store.phase()).toBe('waiting');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(backAnswer());
      await flushPromises();
      expect(store.phase()).toBe('back');
      expect(store.models()?.dir).toBe('/mnt/nas/models');
      expect(store.restart().pending).toBe(false);
      store.dismissBack();
      expect(store.phase()).toBe('idle');
    });

    it('goes on asking while the server answers that it still waits, and says it did not come back after the time', async () => {
      await pending();
      store.restartTimeoutMs = 3000;
      const restarting = store.restartNow();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'automatic' }, { status: 202, statusText: 'Accepted' });
      await restarting;
      for (let i = 0; i < 3; i++) {
        await vi.advanceTimersByTimeAsync(1000);
        http.expectOne('/api/folders').flush(pendingAnswer());
        await flushPromises();
      }
      expect(store.phase()).toBe('late');
      await vi.advanceTimersByTimeAsync(5000);
      http.expectNone('/api/folders');
      store.tryAgain();
      expect(store.phase()).toBe('waiting');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(backAnswer());
      await flushPromises();
      expect(store.phase()).toBe('back');
    });

    it('with a manual restart the server says what to do and the page waits with no limit until it is back', async () => {
      await pending('manual');
      store.restartTimeoutMs = 2000;
      const restarting = store.restartNow();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'manual', command: 'sudo systemctl restart veritmo' });
      await restarting;
      expect(store.phase()).toBe('manual');
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(1000);
        http.expectOne('/api/folders').error(new ProgressEvent('error'));
        await flushPromises();
      }
      expect(store.phase()).toBe('manual');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(backAnswer());
      await flushPromises();
      expect(store.phase()).toBe('back');
    });

    it('keeps the refusal of a restart that nothing asked for', async () => {
      await pending();
      const restarting = store.restartNow();
      http.expectOne('/api/folders/restart').flush(refusal('nothing_pending'), { status: 409, statusText: 'Conflict' });
      await restarting;
      expect(store.phase()).toBe('idle');
      expect(store.refused()?.refusal.error.reason).toBe('nothing_pending');
    });

    it('goes back with the way back between the copy and the restart, and says so when nothing waits', async () => {
      await pending();
      const reverting = store.revert('models');
      const req = http.expectOne('/api/folders/revert');
      expect(req.request.body).toEqual({ role: 'models' });
      req.flush(answer({ job: job({ state: 'cancelled' }) }));
      await reverting;
      expect(store.waitingForRestart()).toBe(false);

      const again = store.revert();
      http.expectOne('/api/folders/revert').flush(refusal('nothing_to_revert'), { status: 409, statusText: 'Conflict' });
      await again;
      expect(store.refused()?.refusal.error.reason).toBe('nothing_to_revert');
    });
  });
});
