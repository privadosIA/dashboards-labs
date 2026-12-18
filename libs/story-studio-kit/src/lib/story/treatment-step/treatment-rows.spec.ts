import type { Costume, Treatment } from '@lab/story-kit';

import { Keys, castSignature, costumesOfMember, costumesOfPlace, editOf, memberNameOf, missingOf, placeNameOf, rowsOf, storyTextOf, treatmentOf } from './treatment-rows';

const member = (name: string, over: Partial<Treatment['cast'][number]> = {}): Treatment['cast'][number] => ({ name, description: `${name} described`, gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {}, ...over });
const costume = (over: Partial<Costume> = {}): Costume => ({ member: 'Luna', look: 'a yellow raincoat', place: 'the pier', fromBeat: null, toBeat: null, reference: '', referenceSource: '', extra: {}, ...over });
const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  logline: 'Two siblings walk to the pier.',
  look: { palette: 'warm greys', lens: '35 mm', film: 'kept as it came' },
  arc: 'From doubt to relief.',
  cast: [member('Luna', { gender: 'female', reference: 'cast-luna.png', referenceModel: 'krea', referenceSource: 'generated', extra: { age: 10 } }), member('Teo')],
  sets: ['a hallway', 'the pier'],
  costumes: [costume()],
  by: 'director',
  approved: false,
  castApproved: false,
  extra: { unknown: 1 },
  ...over,
});
const same = (t: Treatment) => treatmentOf(t, editOf(t), rowsOf(t, new Keys()));

describe('the rows of a treatment', () => {
  it('give back the treatment as it came when nothing was edited, with what the screen does not draw', () => {
    const t = treatment({ costumes: [costume({ place: '', fromBeat: 2, toBeat: 4, reference: 'costumes-luna.png', referenceSource: 'redrawn', extra: { note: 'x' } })] });
    expect(same(t)).toEqual(t);
  });

  it('point a costume to the row of its character and its place, not to their names', () => {
    const rows = rowsOf(treatment(), new Keys());
    const c = rows.costumes[0];
    expect(c.model['member']).toBe(String(rows.members[0].key));
    expect(c.model['place']).toBe(String(rows.places[1].key));
    expect(memberNameOf(c, rows.members)).toBe('Luna');
    expect(placeNameOf(c, rows.places)).toBe('the pier');
  });

  it('rename a character or a place in its costumes by renaming the row', () => {
    const t = treatment();
    const rows = rowsOf(t, new Keys());
    rows.members[0].model = { ...rows.members[0].model, name: 'Lunita' };
    rows.places[1].model = { name: 'the harbour' };
    const out = treatmentOf(t, editOf(t), rows);
    expect(out.cast.map((m) => m.name)).toEqual(['Lunita', 'Teo']);
    expect(out.sets).toEqual(['a hallway', 'the harbour']);
    expect(out.costumes[0]).toMatchObject({ member: 'Lunita', place: 'the harbour' });
  });

  it('drop the picture of a character that has another name, and keep the one of a character that has the same', () => {
    const t = treatment();
    const rows = rowsOf(t, new Keys());
    expect(treatmentOf(t, editOf(t), rows).cast[0]).toMatchObject({ reference: 'cast-luna.png', referenceModel: 'krea', referenceSource: 'generated' });
    rows.members[0].model = { ...rows.members[0].model, name: 'Lunita' };
    expect(treatmentOf(t, editOf(t), rows).cast[0]).toMatchObject({ name: 'Lunita', reference: '', referenceModel: '', referenceSource: '', extra: { age: 10 } });
  });

  it('keep a costume that names a character or a place the treatment does not have, as it came', () => {
    const t = treatment({ costumes: [costume({ member: 'Ghost', place: 'the moon' })] });
    expect(same(t).costumes[0]).toMatchObject({ member: 'Ghost', place: 'the moon' });
  });

  it('change only the four lines of the look the form draws, and drop one that was emptied', () => {
    const t = treatment();
    const out = treatmentOf(t, { ...editOf(t), palette: ' sepia ', lens: '' }, rowsOf(t, new Keys()));
    expect(out.look).toEqual({ film: 'kept as it came', palette: 'sepia' });
  });

  it('never fill in a gender the story did not say', () => {
    const t = treatment();
    const rows = rowsOf(t, new Keys());
    expect(rows.members.map((m) => m.model['gender'])).toEqual(['female', '']);
    rows.members.push({ key: 99, base: null, model: { name: 'New', description: '', gender: '' } });
    expect(treatmentOf(t, editOf(t), rows).cast.map((m) => m.gender)).toEqual(['female', '', '']);
    rows.members[2].model = { name: 'New', description: '', gender: 'other' };
    expect(treatmentOf(t, editOf(t), rows).cast[2].gender).toBe('');
  });

  it('find the costumes that go with a character or a place', () => {
    const rows = rowsOf(treatment({ costumes: [costume(), costume({ member: 'Teo', place: 'a hallway' }), costume({ member: 'Luna', place: '' })] }), new Keys());
    expect(costumesOfMember(rows.members[0].key, rows.costumes)).toHaveLength(2);
    expect(costumesOfMember(rows.members[1].key, rows.costumes)).toHaveLength(1);
    expect(costumesOfPlace(rows.places[1].key, rows.costumes)).toHaveLength(1);
  });
});

describe('what stops a treatment from being approved', () => {
  const rows = (t: Treatment) => rowsOf(t, new Keys());

  const missing = (t: Treatment, edit = editOf(t)) => {
    const r = rows(t);
    return missingOf(edit, r.members, r.places);
  };

  it('is nothing for a treatment with a logline, a palette, an arc, a named character and a place', () => {
    expect(missing(treatment())).toEqual([]);
  });

  it('names a treatment with no characters, no places or no palette, as the server refuses it', () => {
    expect(missing(treatment({ cast: [], costumes: [] }))).toEqual(['noMember']);
    expect(missing(treatment({ sets: [] }))).toEqual(['noPlace']);
    expect(missing(treatment({ sets: [' '] }))).toEqual(['noPlace']);
    const t = treatment();
    expect(missing(t, { ...editOf(t), palette: '  ' })).toEqual(['palette']);
  });

  it('names an empty logline, an empty arc and a character with no name', () => {
    const t = treatment();
    expect(missing(t, { ...editOf(t), logline: '  ', arc: '' })).toEqual(['logline', 'arc']);
    const r = rows(t);
    r.members[1].model = { ...r.members[1].model, name: ' ' };
    expect(missingOf(editOf(t), r.members, r.places)).toEqual(['memberName']);
  });

  it('names two characters with one name', () => {
    const t = treatment({ cast: [member('Luna'), member('Luna')] });
    expect(missing(t)).toEqual(['memberTwice']);
  });
});

describe('the signature of the cast', () => {
  it('changes with who is in it and who wears what, and not with a description', () => {
    const t = treatment();
    expect(castSignature(t)).toBe(castSignature(treatment({ cast: t.cast.map((m) => ({ ...m, description: 'other' })) })));
    expect(castSignature(t)).not.toBe(castSignature(treatment({ cast: [...t.cast, member('New')] })));
    expect(castSignature(t)).not.toBe(castSignature(treatment({ costumes: [costume({ look: 'other' })] })));
  });
});

describe('the story that is written again', () => {
  it('sends the seconds only for a timed story', () => {
    expect(storyTextOf({ text: 'x', mode: 'narrative', seconds: null, language: 'es' })).toEqual({ text: 'x', mode: 'narrative', language: 'es' });
    expect(storyTextOf({ text: 'x', mode: 'timed', seconds: 90, language: 'en' })).toEqual({ text: 'x', mode: 'timed', seconds: 90, language: 'en' });
  });
});
