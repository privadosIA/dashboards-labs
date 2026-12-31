import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, throwError } from 'rxjs';

import { DrawnVideosApi } from '../../drawn-videos.api';
import { PictureQueue } from '../../picture/picture-queue';
import { GesturesApi } from '../gestures.api';
import { GestureVideoComponent } from './gesture-video.component';

describe('GestureVideoComponent', () => {
  let asked: { address: string; answer: Subject<Blob> }[] = [];
  const api = {
    video: vi.fn((address: string): Observable<Blob> => {
      const answer = new Subject<Blob>();
      asked.push({ address, answer });
      return answer;
    }),
  };
  const one = (fixture: ComponentFixture<GestureVideoComponent>, id: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);
  const settle = async (fixture: ComponentFixture<GestureVideoComponent>) => {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const create = async (src: string | null) => {
    const fixture = TestBed.createComponent(GestureVideoComponent);
    fixture.componentRef.setInput('name', 'Limp');
    fixture.componentRef.setInput('src', src);
    await settle(fixture);
    return fixture;
  };
  const arrive = (i: number) => {
    asked[i].answer.next(new Blob(['v']));
    asked[i].answer.complete();
  };

  beforeEach(() => {
    asked = [];
    vi.clearAllMocks();
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
    TestBed.configureTestingModule({ providers: [PictureQueue, { provide: DrawnVideosApi, useValue: {} }, { provide: GesturesApi, useValue: api }] });
  });

  it('says it is loading until the server answers, which the first time takes some seconds', async () => {
    const fixture = await create('/a');
    expect(one(fixture, 'gesture-loading')).not.toBeNull();
    expect(one(fixture, 'gesture-video')).toBeNull();
    arrive(0);
    await settle(fixture);
    expect(one(fixture, 'gesture-loading')).toBeNull();
    expect(fixture.nativeElement.querySelector('video').getAttribute('src')).toBe('blob:1');
  });

  it('asks for them one at a time, so that the other calls are not held up', async () => {
    const first = await create('/a');
    const second = await create('/b');
    expect(asked.map((a) => a.address)).toEqual(['/a']);
    expect(one(second, 'gesture-loading')).not.toBeNull();
    arrive(0);
    await settle(first);
    await settle(second);
    expect(asked.map((a) => a.address)).toEqual(['/a', '/b']);
  });

  it('says there is no picture when the server has none', async () => {
    api.video.mockReturnValueOnce(throwError(() => new Error('503')));
    const fixture = await create('/c');
    expect(one(fixture, 'gesture-no-video')).not.toBeNull();
    expect(one(fixture, 'gesture-loading')).toBeNull();
  });

  it('has nothing to load without an address', async () => {
    const fixture = await create(null);
    expect(one(fixture, 'gesture-no-video')).not.toBeNull();
    expect(api.video).not.toHaveBeenCalled();
  });

  it('one that is picked plays by itself and, pressed, says so instead of pausing', async () => {
    const fixture = TestBed.createComponent(GestureVideoComponent);
    fixture.componentRef.setInput('name', 'Attempt 1');
    fixture.componentRef.setInput('src', '/a');
    fixture.componentRef.setInput('mode', 'pick');
    const pressed = vi.fn();
    fixture.componentInstance.pressed.subscribe(pressed);
    await settle(fixture);
    arrive(0);
    await settle(fixture);
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video.autoplay).toBe(true);
    video.dispatchEvent(new Event('play'));
    await settle(fixture);
    (one(fixture, 'gesture-video') as HTMLButtonElement).click();
    expect(pressed).toHaveBeenCalled();
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    expect(one(fixture, 'gesture-video')!.getAttribute('aria-label')).toMatch(/Attempt 1/);
  });
});
