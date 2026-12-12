import { toChopOptions } from './chop-step';

describe('toChopOptions', () => {
  it('sends the limits only for the automatic way', () => {
    expect(toChopOptions({ way: 'auto', minSeconds: 4, maxSeconds: 8, everySeconds: 6, size: '1280x720', fps: 25, audio: 'aac' }, false, false)).toEqual({ way: 'auto', minSeconds: 4, maxSeconds: 8, size: '1280x720', fps: 25, audio: 'aac' });
  });

  it('sends the length of a piece only for the fixed way', () => {
    expect(toChopOptions({ way: 'fixed', minSeconds: 4, everySeconds: 6 }, false, false)).toEqual({ way: 'fixed', everySeconds: 6 });
  });

  it('sends the tail only when the song has a silent end, and keep edits only when there is a chop', () => {
    expect(toChopOptions({ way: 'line', tail: 'outro', keepEdits: true }, false, false)).toEqual({ way: 'line' });
    expect(toChopOptions({ way: 'line', tail: 'outro', keepEdits: true }, true, true)).toEqual({ way: 'line', tail: 'outro', keepEdits: true });
  });

  it('leaves out what is empty', () => {
    expect(toChopOptions({ way: 'auto', minSeconds: null, maxSeconds: '', size: ' ', fps: null }, false, false)).toEqual({ way: 'auto' });
  });
});
