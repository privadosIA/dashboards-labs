import type { Shot, ShotPrompt } from '@lab/story-kit';

import { changed, countsOf, editOf, faultOf, formOf, instructionOf, ownedBy, withReview, withoutPrompts } from './prompts-rows';

const shot = (scene: string, who: string[] = ['Luna']): Shot => ({ scene, beat: 1, part: 0, place: 0, placeName: 'a pier', who, action: 'They meet.', lines: [], seconds: 5 });
const prompt = (scene: string, over: Partial<ShotPrompt> = {}): ShotPrompt => ({ scene, imagePrompt: 'a pier', videoPrompt: 'waves', camera: 'static', shotSize: 'wide', cast: ['Luna'], by: 'director', review: [], continuityNote: '', note: '', extra: {}, ...over });

describe('which shots have what', () => {
  const shots = [shot('b01'), shot('b02'), shot('b03')];
  const prompts = { b01: prompt('b01'), b02: prompt('b02', { review: ['no look'], by: 'fallback' }), b04: prompt('b04') };

  it('tells the shots with no prompts, with something to review and written by the person', () => {
    expect(withoutPrompts(shots, prompts).map((s) => s.scene)).toEqual(['b03']);
    expect(withReview(shots, prompts).map((s) => s.scene)).toEqual(['b02']);
    expect(ownedBy(shots, { ...prompts, b01: prompt('b01', { by: 'user' }) }).map((s) => s.scene)).toEqual(['b01']);
    expect(countsOf(shots, prompts)).toEqual({ total: 3, written: 2, review: 1, missing: 1 });
  });
});

describe('the form of a card', () => {
  it('starts from what the server holds, and a shot with no prompts starts with the people of the shot', () => {
    expect(formOf(shot('b01', ['Luna', 'Teo']), prompt('b01'))).toEqual({ imagePrompt: 'a pier', videoPrompt: 'waves', camera: 'static', shotSize: 'wide', cast: ['Luna'] });
    expect(formOf(shot('b01', ['Luna', 'Teo']), null)).toEqual({ imagePrompt: '', videoPrompt: '', camera: '', shotSize: '', cast: ['Luna', 'Teo'] });
  });

  it('says whether the person changed something', () => {
    const s = shot('b01');
    const p = prompt('b01');
    expect(changed(formOf(s, p), s, p)).toBe(false);
    expect(changed({ ...formOf(s, p), camera: 'handheld' }, s, p)).toBe(true);
    expect(changed({ ...formOf(s, p), cast: ['Luna', 'Teo'] }, s, p)).toBe(true);
    expect(changed({ ...formOf(s, p), imagePrompt: ' a pier ' }, s, p)).toBe(false);
  });

  it('refuses an empty image prompt and more than four people, and sends the fields trimmed', () => {
    const base = formOf(shot('b01'), prompt('b01'));
    expect(faultOf(base)).toBeNull();
    expect(faultOf({ ...base, imagePrompt: '  ' })).toBe('noImage');
    expect(faultOf({ ...base, cast: ['a', 'b', 'c', 'd', 'e'] })).toBe('people');
    expect(editOf({ ...base, imagePrompt: ' x ', camera: ' pan ' })).toEqual({ imagePrompt: 'x', videoPrompt: 'waves', camera: 'pan', shotSize: 'wide', cast: ['Luna'] });
  });
});

describe('the instruction to rewrite a shot', () => {
  it('is trimmed, and is refused empty or over 500 characters', () => {
    expect(instructionOf('  closer  ')).toEqual({ text: 'closer' });
    expect(instructionOf('   ')).toEqual({ fault: 'empty' });
    expect(instructionOf(undefined)).toEqual({ fault: 'empty' });
    expect(instructionOf('x'.repeat(500))).toEqual({ text: 'x'.repeat(500) });
    expect(instructionOf('x'.repeat(501))).toEqual({ fault: 'long' });
  });
});
