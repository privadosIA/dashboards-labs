import { FilmScene, LookDetail } from '../drawn-videos.types';
import { choiceOf, sameScene, sceneWith, settle, shotsFor, wordsOf, redrawnWith, secondsOf } from './scene-rules';

const t = (name: string) => ({ es: name, en: name });
const choice = (name: string, extra: object = {}) => ({ name, title: t(name), ...extra });
const look = {
  pieces: [choice('figure', { sets: ['street', 'room'] }), choice('cloud', { sets: ['street'] }), choice('house', { sets: ['street'] }), choice('piano', { sets: ['room'] }), choice('clock')],
  gestures: [choice('walk'), choice('play', { uses: ['piano'] })],
  shots: [choice('close'), choice('low'), choice('orbit')],
  joins: [choice('window'), choice('portal', { needs: 'house' })],
  sets: [choice('street'), choice('room')],
  lights: [choice('day')],
} as unknown as LookDetail;
const scene = (over: Partial<FilmScene> = {}): FilmScene => ({
  start: 0, end: 5, repeats: -1, metaphor: 'x', by: 'model', shot: 'close', join: 'window', set: 'street', light: 'day', objects: ['figure', 'cloud'], does: 'walk',
  lines: [{ words: [{ text: '“The' }, { text: 'rain,' }, { text: 'the' }, { text: 'Rain’s' }] }],
  ...over,
});

describe('the rules of a scene', () => {
  it('keeps every thing and every movement in any place, whatever the look says of them', () => {
    const chosen = { ...choiceOf(scene({ set: 'room', objects: ['figure', 'cloud'], does: 'play' })), set: 'street' };
    expect(settle(chosen, look)).toEqual(chosen);
  });

  it('gives the figure a movement when it becomes the main thing, and takes it off when it leaves', () => {
    expect(settle({ ...choiceOf(scene({ objects: ['cloud'], does: undefined })), main: 'figure', others: ['cloud'] }, look).does).toBe('walk');
    expect(settle({ ...choiceOf(scene()), main: 'cloud', others: [] }, look).does).toBe('');
  });

  it('keeps the figure first or out, and drops what only a figure has', () => {
    expect(settle({ ...choiceOf(scene()), main: 'cloud', others: ['figure', 'cloud', 'clock'] }, look).others).toEqual(['clock']);
    const next = sceneWith(scene({ pair: true }), { ...choiceOf(scene()), main: 'cloud', others: [], word: '' });
    expect(next.does).toBeUndefined();
    expect(next.pair).toBeUndefined();
    expect(next.objects).toEqual(['cloud']);
  });

  it('gives a changed scene the only join there is, and an older one left alone is no change', () => {
    const through = scene({ objects: ['figure', 'house'], join: 'portal' });
    expect(sceneWith(through, { ...choiceOf(through), others: [] }).join).toBe('window');
    expect(sameScene(through, sceneWith(through, choiceOf(through)))).toBe(true);
  });

  it('offers the words of the line as the server reads them', () => {
    expect(wordsOf(scene())).toEqual(['the', 'rain', "rain's"]);
  });

  it('offers no shot of the scenes beside, but keeps the one it has', () => {
    expect(shotsFor(look, 'close', ['low', 'close']).map((s) => s.name)).toEqual(['close', 'orbit']);
  });

  it('tells a changed scene from the same one', () => {
    expect(sameScene(scene(), sceneWith(scene(), choiceOf(scene())))).toBe(true);
    expect(sameScene(scene(), sceneWith(scene(), { ...choiceOf(scene()), light: 'night' }))).toBe(false);
  });

  it('counts what is drawn again: each changed scene and the one before it, none of them twice', () => {
    const scenes = [0, 9, 20, 33, 47].map((start, i, all) => ({ start, end: all[i + 1] ?? 60 }));
    expect([...redrawnWith([0])]).toEqual([0]);
    expect([...redrawnWith([3, 2])].sort()).toEqual([1, 2, 3]);
    // scenes 2, 3 and 4 last 11, 13 and 14 seconds
    expect(secondsOf(scenes, redrawnWith([3, 2]))).toBe(38);
    expect(secondsOf(scenes, redrawnWith([]))).toBe(0);
  });
});
