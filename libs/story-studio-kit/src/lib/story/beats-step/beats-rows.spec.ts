import type { Beat, Plan } from '@lab/story-kit';

import { Keys } from '../treatment-step/treatment-rows';
import { beatsOf, faultsOf, moved, newBeat, newLine, rowsOf, signatureOf, speakersOutside, type BeatRow } from './beats-rows';

const beat = (over: Partial<Beat> = {}): Beat => ({ action: 'They meet.', place: 0, who: ['Luna', 'Teo'], lines: [{ who: 'Luna', text: 'Hello.' }, { who: 'Teo', text: 'Hi.' }], seconds: null, review: [], extra: {}, ...over });
/** The shape of the server's own sample: two beats with lines and a last one in silence that has seconds. */
const plan = (over: Partial<Plan> = {}): Plan => ({
  beats: [beat({ extra: { mood: 'tense' } }), beat({ action: 'They walk.', place: 1, who: ['Luna'], lines: [{ who: 'Luna', text: 'Come.' }] }), beat({ action: 'The pier at dusk.', place: 1, who: ['Luna'], lines: [], seconds: 5 })],
  approved: false,
  by: 'director',
  note: '',
  ...over,
});
const rows = (p: Plan = plan()): BeatRow[] => rowsOf(p, new Keys());

describe('the rows of a plan', () => {
  it('give back the beats as they came when nothing was edited, with what the screen does not draw and no review', () => {
    const p = plan({ beats: [beat({ review: ['Teo speaks but is not in it'], extra: { mood: 'tense' } }), ...plan().beats.slice(1)] });
    const back = beatsOf(rows(p));
    expect(back[0]).toEqual({ ...p.beats[0], review: [] });
    expect(back.slice(1)).toEqual(p.beats.slice(1));
    expect(back[2].seconds).toBe(5);
  });

  it('have one row for each beat and each line, with the place as the select holds it', () => {
    const r = rows();
    expect(r).toHaveLength(3);
    expect(r[0].lines).toHaveLength(2);
    expect(r[1].model['place']).toBe('1');
    expect(r[2].lines).toHaveLength(0);
    expect(new Set(r.flatMap((b) => [b.key, ...b.lines.map((l) => l.key)])).size).toBe(3 + 3);
  });

  it('change only what was edited: a line, a person, the place and the seconds', () => {
    const r = rows();
    r[0].lines[1].model = { who: 'Teo', text: 'Hey.' };
    r[1].model = { ...r[1].model, place: '0', who: ['Luna', 'Teo'] };
    r[2].model = { ...r[2].model, seconds: 8 };
    const back = beatsOf(r);
    expect(back[0].lines[1]).toEqual({ who: 'Teo', text: 'Hey.' });
    expect(back[0].extra).toEqual({ mood: 'tense' });
    expect(back[1]).toMatchObject({ place: 0, who: ['Luna', 'Teo'] });
    expect(back[2].seconds).toBe(8);
    expect(back[0].action).toBe('They meet.');
  });

  it('send no seconds for a beat that has lines, and none for a silent one that has no valid ones', () => {
    const r = rows(plan({ beats: [beat({ seconds: 6 }), beat({ lines: [], seconds: 4 })] }));
    expect(beatsOf(r)[0].seconds).toBeNull();
    r[1].model = { ...r[1].model, seconds: '' };
    expect(beatsOf(r)[1].seconds).toBeNull();
    r[1].model = { ...r[1].model, seconds: -3 };
    expect(beatsOf(r)[1].seconds).toBeNull();
    r[1].model = { ...r[1].model, seconds: '7' };
    expect(beatsOf(r)[1].seconds).toBe(7);
  });

  it('add a beat in the place of the last one and a line for the first person of its beat', () => {
    const keys = new Keys();
    const r = rowsOf(plan(), keys);
    const added = newBeat(keys, r);
    expect(added.model).toEqual({ action: '', place: '1', who: [], seconds: null });
    expect(beatsOf([added])[0]).toMatchObject({ action: '', place: 1, who: [], lines: [], seconds: null });
    expect(newLine(keys, r[0]).model).toEqual({ who: 'Luna', text: '' });
    expect(newLine(keys, added).model).toEqual({ who: '', text: '' });
    expect(newBeat(keys, []).model['place']).toBe('0');
  });

  it('say whether anything changed', () => {
    const p = plan();
    expect(signatureOf(beatsOf(rows(p)))).toBe(signatureOf(p.beats));
    const r = rows(p);
    r[0].lines[0].model = { who: 'Luna', text: 'Hello!' };
    expect(signatureOf(beatsOf(r))).not.toBe(signatureOf(p.beats));
  });
});

describe('what the screen finds wrong in a beat', () => {
  it('is nothing for the plan the server wrote', () => {
    expect(faultsOf(rows(), 2)).toEqual([[], [], []]);
  });

  it('names a beat with no action, a place that does not exist and more than four people', () => {
    const r = rows();
    r[0].model = { ...r[0].model, action: '  ' };
    r[1].model = { ...r[1].model, place: '5' };
    r[2].model = { ...r[2].model, who: ['a', 'b', 'c', 'd', 'e'] };
    expect(faultsOf(r, 2)).toEqual([[{ code: 'noAction' }], [{ code: 'place' }], [{ code: 'people' }]]);
    r[1].model = { ...r[1].model, place: '-1' };
    expect(faultsOf(r, 2)[1]).toEqual([{ code: 'place' }]);
    r[1].model = { ...r[1].model, place: '5' };
    expect(faultsOf(r, 6)[1]).toEqual([]);
    expect(faultsOf(r, 0)[2]).toContainEqual({ code: 'place' });
  });

  it('names a speaker who is not in the beat, the line stays, and what the beat is left with', () => {
    const r = rows();
    r[0].model = { ...r[0].model, who: ['Luna'] };
    expect(faultsOf(r, 2)[0]).toEqual([{ code: 'speaker', who: 'Teo' }]);
    expect(r[0].lines).toHaveLength(2);
    expect(speakersOutside(r[0])).toEqual(['Teo']);
    expect(beatsOf(r)[0].lines).toHaveLength(2);
    expect(speakersOutside(r[1])).toEqual([]);
  });

  it('names a line with no text and a line over 220 characters, and accepts 220', () => {
    const r = rows();
    r[0].lines[0].model = { who: 'Luna', text: '   ' };
    r[0].lines[1].model = { who: 'Teo', text: 'x'.repeat(221) };
    expect(faultsOf(r, 2)[0]).toEqual([{ code: 'empty' }, { code: 'long' }]);
    r[0].lines[1].model = { who: 'Teo', text: 'x'.repeat(220) };
    expect(faultsOf(r, 2)[0]).toEqual([{ code: 'empty' }]);
  });

  it('never reads the review of the server: the screen\'s checks are its own', () => {
    const p = plan({ beats: [beat({ review: ['something the server said'] })] });
    expect(faultsOf(rows(p), 2)).toEqual([[]]);
  });
});

describe('moving rows', () => {
  it('moves a beat up or down and leaves it where it is at the ends', () => {
    const r = rows();
    expect(moved(r, r[1].key, -1).map((b) => b.key)).toEqual([r[1].key, r[0].key, r[2].key]);
    expect(moved(r, r[1].key, 1).map((b) => b.key)).toEqual([r[0].key, r[2].key, r[1].key]);
    expect(moved(r, r[0].key, -1).map((b) => b.key)).toEqual(r.map((b) => b.key));
    expect(moved(r, r[2].key, 1).map((b) => b.key)).toEqual(r.map((b) => b.key));
    expect(moved(r, 999, 1)).toHaveLength(3);
  });
});
