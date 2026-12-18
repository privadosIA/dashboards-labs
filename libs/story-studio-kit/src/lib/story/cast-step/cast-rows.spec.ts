import type { CastMember, Costume, Treatment } from '@lab/story-kit';

import { complete, costumesOf, drawOptionsOf, formOf, lacksOf, loses, lossOf, pictureProblem } from './cast-rows';

const member = (name: string, over: Partial<CastMember> = {}): CastMember => ({ name, description: 'x', gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {}, ...over });
const costume = (who: string, reference = ''): Costume => ({ member: who, place: '', fromBeat: 0, toBeat: 0, look: 'a coat', reference, referenceSource: '', extra: {} }) as Costume;
const treatment = (cast: CastMember[], costumes: Costume[] = [], castApproved = false): Treatment => ({ cast, costumes, castApproved }) as unknown as Treatment;

describe('what a card sends to draw', () => {
  it('sends nothing when the person filled in nothing', () => {
    expect(drawOptionsOf(formOf(member('Luna')), member('Luna'))).toEqual({});
  });

  it('sends the prompt, the model and the seed that were given, and the seed only when it is a whole number', () => {
    const luna = member('Luna');
    expect(drawOptionsOf({ prompt: '  in a red coat ', model: 'flux', seed: '7' }, luna)).toEqual({ prompt: 'in a red coat', model: 'flux', seed: 7 });
    expect(drawOptionsOf({ prompt: '', model: '', seed: '1.5' }, luna)).toEqual({});
    expect(drawOptionsOf({ prompt: '', model: '', seed: 'abc' }, luna)).toEqual({});
    expect(drawOptionsOf({ prompt: '', model: '', seed: ' 0 ' }, luna)).toEqual({ seed: 0 });
  });

  it('opens with the prompt the server kept, does not send it again, and sends an emptied one as an empty text that makes the server forget it', () => {
    const luna = member('Luna', { referencePrompt: 'in a red coat' });
    expect(formOf(luna).prompt).toBe('in a red coat');
    expect(drawOptionsOf(formOf(luna), luna)).toEqual({});
    expect(drawOptionsOf({ ...formOf(luna), prompt: 'in blue' }, luna)).toEqual({ prompt: 'in blue' });
    expect(drawOptionsOf({ ...formOf(luna), prompt: ' ' }, luna)).toEqual({ prompt: '' });
  });
});

describe('what the person may choose as a picture', () => {
  it('takes a png, a jpeg or a webp up to 10 MB and says why not otherwise', () => {
    expect(pictureProblem({ type: 'image/png', size: 10 * 1024 * 1024 })).toBeNull();
    expect(pictureProblem({ type: 'image/webp', size: 1 })).toBeNull();
    expect(pictureProblem({ type: 'image/gif', size: 1 })).toBe('type');
    expect(pictureProblem({ type: 'text/plain', size: 1 })).toBe('type');
    expect(pictureProblem({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 })).toBe('size');
  });
});

describe('what the cast lacks and what drawing again loses', () => {
  const t = treatment([member('Luna', { reference: 'l.png' }), member('Teo')], [costume('Luna', 'c1.png'), costume('Luna'), costume('Teo')], true);

  it('names every member with no picture and every costume with none', () => {
    const lacks = lacksOf(t);
    expect(lacks.members).toEqual(['Teo']);
    expect(lacks.costumes.map((c) => c.member)).toEqual(['Luna', 'Teo']);
    expect(complete(lacks)).toBe(false);
    expect(complete(lacksOf(treatment([member('Luna', { reference: 'l.png' })], [costume('Luna', 'c.png')])))).toBe(true);
    expect(complete(lacksOf(treatment([member('Luna', { reference: 'l.png' })])))).toBe(true);
    expect(complete(lacksOf(treatment([])))).toBe(true);
  });

  it('counts the costume pictures of the member and the approval that drawing again takes away, and nothing for a member who has none', () => {
    expect(costumesOf(t, 'Luna')).toHaveLength(2);
    expect(lossOf(t, 'Luna')).toEqual({ costumes: 1, approved: true });
    expect(loses(lossOf(t, 'Luna'))).toBe(true);
    expect(lossOf(treatment([member('Teo')], [costume('Teo')]), 'Teo')).toEqual({ costumes: 0, approved: false });
    expect(loses(lossOf(treatment([member('Teo')], [costume('Teo')]), 'Teo'))).toBe(false);
  });
});
