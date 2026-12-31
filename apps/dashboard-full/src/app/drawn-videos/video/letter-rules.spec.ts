import { FilmPlan, LookLetters } from '../drawn-videos.types';
import { choose, chosen, letterOf, readableColors, sameLetter, withLetter } from './letter-rules';
import { SceneEdits } from './scene-edits';

const own = { font: 'space-grotesk', weight: 700, size: 'normal', color: 'cream' };

describe('letter rules', () => {
  it('says only what is not there below', () => {
    expect(choose({}, own, 'font', 'fraunces')).toEqual({ font: 'fraunces' });
    expect(choose({ font: 'fraunces', weight: 400 }, own, 'font', 'space-grotesk')).toEqual({});
    expect(choose({}, own, 'big', 'behind')).toEqual({ big: 'behind' });
    // nobody speaks of the large word: it goes over the picture, and saying so is saying nothing
    expect(choose({ big: 'behind' }, own, 'big', 'over')).toEqual({});
    expect(chosen({}, own, 'color')).toBe('cream');
    expect(chosen({ color: 'red' }, own, 'color')).toBe('red');
  });

  it('offers a colour only where it is read in every light', () => {
    const letters = { colors: [{ name: 'ink', lights: { day: '#000', night: '#fff' } }, { name: 'glow', lights: { night: '#fc0' } }] } as unknown as LookLetters;
    expect(readableColors(letters, ['night']).map((c) => c.name)).toEqual(['ink', 'glow']);
    expect(readableColors(letters, ['night', 'day']).map((c) => c.name)).toEqual(['ink']);
  });

  it('compares and replaces the letter of a plan', () => {
    const plan = { scenes: [], letter: false, lettering: { big: 'behind', size: '' } } as unknown as FilmPlan;
    expect(letterOf(plan)).toEqual({ letter: false, lettering: { big: 'behind' } });
    expect(sameLetter({ letter: true }, {})).toBe(true);
    expect(sameLetter({ letter: false }, {})).toBe(false);
    expect('letter' in withLetter(plan, {})).toBe(false);
    expect(withLetter(plan, {}).lettering).toBeUndefined();
  });

  it('keeps a change of the letter as something to apply, and going back is no change', () => {
    const edits = new SceneEdits();
    const saved = { scenes: [], lettering: { big: 'behind' } } as unknown as FilmPlan;
    edits.keepLetter({ letter: false }, saved);
    expect(edits.pending()).toBe(true);
    expect(edits.count()).toBe(0);
    expect(edits.applyTo(saved)).toMatchObject({ letter: false });
    expect(edits.applyTo(saved).lettering).toBeUndefined();
    edits.keepLetter({ lettering: { big: 'behind' } }, saved);
    expect(edits.pending()).toBe(false);
  });
});
