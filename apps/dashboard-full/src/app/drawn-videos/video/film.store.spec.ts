import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { DrawnVideosApi } from '../drawn-videos.api';
import { DrawnPiece, FilmPlan, FilmPlanAnswer, FilmStep } from '../drawn-videos.types';
import { FilmStore, HIDDEN_POLL_MS, POLL_MS } from './film.store';

const answer = (over: object = {}) => ({ film_plan: { scenes: [] }, ...over }) as unknown as FilmPlanAnswer;
const piece = (step: FilmStep) => ({ id: 'p', state: 'running', film: { step, done: 0, total: 0, started_at: '' } }) as DrawnPiece;

describe('FilmStore', () => {
  let step: FilmStep;
  let hidden: boolean;
  const api = {
    piece: vi.fn(() => of(piece(step))),
    plan: vi.fn(() => of(answer())),
    startFilm: vi.fn(() => {
      step = 'drawing';
      return of({});
    }),
    stopFilm: vi.fn(() => {
      step = 'cancelled';
      return of({});
    }),
    thinkAgain: vi.fn(() => of(answer())),
    savePlan: vi.fn(() => of(answer())),
  };
  let store: FilmStore;
  const reads = () => api.piece.mock.calls.length;
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    step = 'drawing';
    hidden = false;
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => (hidden ? 'hidden' : 'visible'));
    TestBed.configureTestingModule({ providers: [FilmStore, { provide: DrawnVideosApi, useValue: api }] });
    store = TestBed.inject(FilmStore);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reads again every two seconds while the film is made, and stops when it is done', async () => {
    await store.load('p');
    expect(reads()).toBe(1);
    await wait(POLL_MS);
    expect(reads()).toBe(2);
    step = 'done';
    await wait(POLL_MS);
    expect(reads()).toBe(3);
    await wait(HIDDEN_POLL_MS * 3);
    expect(reads()).toBe(3);
  });

  it('reads every fifteen seconds while the page is hidden, and at once when it is seen again', async () => {
    hidden = true;
    await store.load('p');
    await wait(POLL_MS * 3);
    expect(reads()).toBe(1);
    await wait(HIDDEN_POLL_MS - POLL_MS * 3);
    expect(reads()).toBe(2);
    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await wait(0);
    expect(reads()).toBe(3);
  });

  it('stops and goes on again', async () => {
    await store.load('p');
    await store.stop();
    expect(store.piece()!.film!.step).toBe('cancelled');
    const before = reads();
    await wait(HIDDEN_POLL_MS);
    expect(reads()).toBe(before);
    await store.resume();
    expect(api.startFilm).toHaveBeenCalledWith('p');
    await wait(POLL_MS);
    expect(reads()).toBe(before + 2);
  });

  it('keeps the reason the server gives when it does not obey', async () => {
    api.startFilm.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { error: { message: '"Other" is being made' } } })));
    step = 'failed';
    await store.load('p');
    await store.resume();
    expect(store.problem()).toEqual({ message: expect.stringContaining('ocupado'), detail: '"Other" is being made' });
  });

  it('waits for another story and then draws the video with it', async () => {
    step = 'done';
    await store.load('p');
    api.thinkAgain.mockReturnValueOnce(of(answer({ planning: true })));
    api.plan.mockReturnValueOnce(of(answer({ planning: true })));
    await store.think(false);
    expect(api.thinkAgain).toHaveBeenCalledWith('p', false);
    expect(api.startFilm).not.toHaveBeenCalled();
    await wait(POLL_MS);
    expect(api.startFilm).toHaveBeenCalledWith('p');
  });

  it('says why another story was not thought, and draws nothing', async () => {
    step = 'done';
    await store.load('p');
    api.thinkAgain.mockReturnValueOnce(of(answer({ planning: true })));
    api.plan.mockReturnValueOnce(of(answer({ error: 'the model did not plan the film: no answer' })));
    await store.think(true);
    expect(store.problem()).toEqual({ message: expect.stringContaining('otra historia'), detail: 'the model did not plan the film: no answer' });
    expect(api.startFilm).not.toHaveBeenCalled();
  });

  it('says a video is missing and asks no more; a silent server is asked again', async () => {
    api.piece.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
    await store.load('p');
    expect(store.error()).toBe('missing');
    await wait(HIDDEN_POLL_MS);
    expect(reads()).toBe(1);
    api.piece.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    await store.load('p');
    expect(store.error()).toBe('unreachable');
    await wait(POLL_MS);
    expect(store.error()).toBe('');
  });
});
