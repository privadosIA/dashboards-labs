import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '@lab/confirm-ui';
import { of } from 'rxjs';

import { GESTURE_JOB_KEY, GestureJobStore } from '../gesture-job.store';
import { GesturesApi } from '../gestures.api';
import { GestureJob } from '../gestures.types';
import { DiscardGestureComponent } from './discard-gesture.component';

describe('DiscardGestureComponent', () => {
  let fixture: ComponentFixture<DiscardGestureComponent>;
  let confirmed = true;
  const job = { id: 'j1', state: 'done', say: 'limps', attempts: [{ n: 1, seed: 1, state: 'ready' }] } as unknown as GestureJob;
  const api = { job: vi.fn(() => of(job)), stop: vi.fn(() => of(null)) };
  const confirm = { ask: vi.fn(() => Promise.resolve({ confirmed, option: false })) };
  const store = () => TestBed.inject(GestureJobStore);
  const press = async () => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="discard-gesture"]')!.click();
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    confirmed = true;
    localStorage.setItem(GESTURE_JOB_KEY, JSON.stringify({ id: 'j1', scene: { pieceId: 'p', index: 0 } }));
    TestBed.configureTestingModule({ providers: [{ provide: GesturesApi, useValue: api }, { provide: ConfirmService, useValue: confirm }] });
    fixture = TestBed.createComponent(DiscardGestureComponent);
    await store().open();
    store().say.set('limps');
  });

  afterEach(() => localStorage.clear());

  it('asks first, and with a yes lets the request go so that nothing waits any more', async () => {
    await press();
    expect(confirm.ask).toHaveBeenCalledWith(expect.objectContaining({ lost: [expect.stringContaining('limps')] }));
    expect(api.stop).toHaveBeenCalledWith('j1');
    expect(store().job()).toBeNull();
    expect(store().pending()).toBeNull();
    expect(store().say()).toBe('');
    expect(localStorage.getItem(GESTURE_JOB_KEY)).toBeNull();
  });

  it('keeps it all with a no', async () => {
    confirmed = false;
    await press();
    expect(api.stop).not.toHaveBeenCalled();
    expect(store().pending()).toBe('choose');
    expect(localStorage.getItem(GESTURE_JOB_KEY)).not.toBeNull();
  });
});
