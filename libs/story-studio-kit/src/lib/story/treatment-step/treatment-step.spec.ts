import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Costume, type Story, type StoryPort, type StoryText, type Treatment } from '@lab/story-kit';
import { Observable, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { StoryStore } from '../story.store';
import { TreatmentStep } from './treatment-step';

const member = (name: string, over: Partial<Treatment['cast'][number]> = {}): Treatment['cast'][number] => ({ name, description: `${name} described`, gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {}, ...over });
const costume = (over: Partial<Costume> = {}): Costume => ({ member: 'Luna', look: 'a yellow raincoat', place: 'the pier', fromBeat: null, toBeat: null, reference: '', referenceSource: '', extra: {}, ...over });
const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  logline: 'Two siblings walk to the pier.',
  look: { palette: 'warm greys' },
  arc: 'From doubt to relief.',
  cast: [member('Luna'), member('Teo')],
  sets: ['a hallway', 'the pier'],
  costumes: [costume()],
  by: 'director',
  approved: false,
  castApproved: false,
  extra: {},
  ...over,
});
const story = (t: Treatment | null, over: Partial<Story> = {}): Story => ({
  input: { text: 'Luna goes to the pier.', mode: 'narrative', seconds: null, language: 'es' },
  treatment: t,
  plan: null,
  voices: {},
  prompts: {},
  missingVoices: [],
  score: null,
  shots: [],
  seconds: 0,
  faults: [],
  warnings: [],
  next: t ? (t.approved ? 'beats' : 'approve-treatment') : 'treatment',
  working: null,
  ...over,
});

interface Fake {
  saved: Treatment[];
  given: StoryText[];
  save: (t: Treatment) => Observable<Story>;
}

async function open(initial: Story, lang: 'en' | 'es' = 'en') {
  const fake: Fake = { saved: [], given: [], save: (t) => of(story(t)) };
  const port = {
    load: () => of(initial),
    give: (_p: string, s: StoryText) => (fake.given.push(s), of(story(treatment({ logline: 'Written again' })))),
    saveTreatment: (_p: string, t: Treatment) => (fake.saved.push(t), fake.save(t)),
  } as unknown as StoryPort;
  TestBed.configureTestingModule({ providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(TreatmentStep);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const cmp = fixture.componentInstance as unknown as Record<string, any>;
  /** Edits a row the way its form does: the whole model comes back changed. */
  const edit = async (list: 'members' | 'places' | 'costumes', index: number, patch: Record<string, unknown>) => {
    const row = cmp[list]()[index];
    cmp[`change${{ members: 'Member', places: 'Place', costumes: 'Costume' }[list]}`](row.key, { ...row.model, ...patch });
    await settle(fixture);
  };
  const type = async (patch: Record<string, unknown>) => {
    cmp['edit'].update((m: Record<string, unknown>) => ({ ...m, ...patch }));
    await settle(fixture);
  };
  return { fixture, el, fake, store, cmp, edit, type };
}

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('the step Treatment', () => {
  it('shows the treatment the server holds: the cast, the places and the costumes in rows', async () => {
    const { el } = await open(story(treatment()));
    expect(all(el, 'cast-row')).toHaveLength(2);
    expect(all(el, 'place-row')).toHaveLength(2);
    expect(all(el, 'costume-row')).toHaveLength(1);
    expect(text(el, 'treatment-by')).toBe('Written by the director');
    expect(q(el, 'treatment-fallback')).toBeNull();
  });

  it.each([
    ['director', 'Written by the director'],
    ['fallback', 'A plain draft'],
    ['user', 'Edited by you'],
  ])('says who wrote it: %s', async (by, words) => {
    const { el } = await open(story(treatment({ by })));
    expect(text(el, 'treatment-by')).toBe(words);
  });

  it('says that the director could not, and offers to write it again, for a fallback', async () => {
    const { el } = await open(story(treatment({ by: 'fallback', costumes: [] })));
    expect(text(el, 'treatment-fallback')).toContain('The director could not write this treatment');
    expect((q(el, 'treatment-write-again') as HTMLButtonElement).disabled).toBe(false);
  });

  it('offers to write the treatment, with no question, when the server asks for one and there is none', async () => {
    const { el, fixture, fake } = await open(story(null));
    expect(q(el, 'treatment-edit')).toBeNull();
    expect(text(el, 'treatment-none')).toContain('There is no treatment yet.');
    (q(el, 'treatment-write') as HTMLButtonElement).click();
    await settle(fixture);
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(fake.given).toEqual([{ text: 'Luna goes to the pier.', mode: 'narrative', language: 'es' }]);
  });

  it('is drawn in Spanish when the host says so', async () => {
    const { el } = await open(story(treatment()), 'es');
    expect(text(el, 'treatment-by')).toBe('Escrito por el director');
    expect(q(el, 'treatment-approve')?.textContent).toContain('Aprobar');
  });

  it('saves what the person left, and saving does not approve', async () => {
    const { el, fake, edit, type } = await open(story(treatment()));
    await type({ logline: 'Another premise' });
    await edit('members', 0, { description: 'a girl of ten' });
    (q(el, 'treatment-save') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved).toHaveLength(1);
    expect(fake.saved[0]).toMatchObject({ logline: 'Another premise', approved: false });
    expect(fake.saved[0].cast[0].description).toBe('a girl of ten');
    expect(fake.saved[0].cast[1].name).toBe('Teo');
  });

  it('approves with approved: true, and the page follows what the server answers', async () => {
    const { el, fake, store } = await open(story(treatment()));
    (q(el, 'treatment-approve') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved).toHaveLength(1);
    expect(fake.saved[0].approved).toBe(true);
    expect(store.story()?.next).toBe('beats');
  });

  it('keeps the approval of an approved treatment when it is only saved', async () => {
    const { el, fake } = await open(story(treatment({ approved: true })));
    (q(el, 'treatment-save') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved[0].approved).toBe(true);
  });

  it('says what is missing and sends nothing when the logline or the arc is empty', async () => {
    const { el, fake, type } = await open(story(treatment()));
    await type({ logline: ' ', arc: '' });
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(true);
    expect(text(el, 'treatment-missing')).toContain('The logline is empty.');
    expect(text(el, 'treatment-missing')).toContain('The arc is empty.');
    (q(el, 'treatment-approve') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved).toEqual([]);
  });

  it('says what is missing when a character has no name or two share one, and approves again when it is fixed', async () => {
    const { el, edit } = await open(story(treatment()));
    await edit('members', 1, { name: '' });
    expect(text(el, 'treatment-missing')).toContain('Every character needs a name.');
    await edit('members', 1, { name: 'Luna' });
    expect(text(el, 'treatment-missing')).toContain('Two characters have the same name.');
    await edit('members', 1, { name: 'Teo' });
    expect(q(el, 'treatment-missing')).toBeNull();
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(false);
  });

  it('does not approve a treatment with no characters, as the server refuses it, but saves it', async () => {
    const { el, fake } = await open(story(treatment({ cast: [], costumes: [] })));
    expect(text(el, 'cast-empty')).toContain('at least one');
    expect(text(el, 'treatment-missing')).toContain('It needs at least one character.');
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(true);
    (q(el, 'treatment-save') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved[0]).toMatchObject({ approved: false, cast: [], costumes: [] });
  });

  it('does not approve a treatment with no place or no palette', async () => {
    const { el } = await open(story(treatment({ sets: [], costumes: [] })));
    expect(text(el, 'treatment-missing')).toContain('It needs at least one place.');
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(true);
  });

  it('never fills in a gender: a new character is sent with none, and one the story said keeps it', async () => {
    const { el, fixture, fake } = await open(story(treatment({ cast: [member('Luna', { gender: 'female' }), member('Teo')], costumes: [] })));
    (q(el, 'cast-add') as HTMLButtonElement).click();
    await settle(fixture);
    expect(all(el, 'cast-row')).toHaveLength(3);
    (q(el, 'treatment-save') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.saved[0].cast.map((m) => m.gender)).toEqual(['female', '', '']);
  });

  it('asks before writing it again, sends the story the server holds, and replaces the treatment only when accepted', async () => {
    const { el, fixture, fake, store, cmp } = await open(story(treatment()));
    (q(el, 'treatment-write-again') as HTMLButtonElement).click();
    await answerConfirm('no');
    await settle(fixture);
    expect(fake.given).toEqual([]);
    (q(el, 'treatment-write-again') as HTMLButtonElement).click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(fake.given).toEqual([{ text: 'Luna goes to the pier.', mode: 'narrative', language: 'es' }]);
    expect(store.story()?.treatment?.logline).toBe('Written again');
    expect(cmp['edit']()['logline']).toBe('Written again');
  });

  it('says the sentence of the server under the form when saving is refused, and keeps the edits', async () => {
    const { el, fixture, fake, type, cmp } = await open(story(treatment()));
    fake.save = () => throwError(() => new StoryFailed('refused', 422, 'the arc says nothing'));
    await type({ arc: 'Edited arc' });
    (q(el, 'treatment-approve') as HTMLButtonElement).click();
    await settle(fixture);
    expect(text(el, 'story-failure-words')).toBe('the arc says nothing');
    expect(cmp['edit']()['arc']).toBe('Edited arc');
  });

  it('offers no write while a model is writing', async () => {
    const { el } = await open(story(treatment(), { working: { task: 'treatment', done: 0, of: 0, seconds: 3 } }));
    for (const id of ['treatment-save', 'treatment-approve', 'treatment-write-again']) expect((q(el, id) as HTMLButtonElement).disabled).toBe(true);
  });

  describe('the places and the costumes', () => {
    it('adds a place and a costume and sends them', async () => {
      const { el, fixture, fake, edit } = await open(story(treatment()));
      (q(el, 'place-add') as HTMLButtonElement).click();
      await settle(fixture);
      await edit('places', 2, { name: 'a roof' });
      (q(el, 'costume-add') as HTMLButtonElement).click();
      await settle(fixture);
      await edit('costumes', 1, { look: 'a red scarf' });
      expect(all(el, 'costume-row')).toHaveLength(2);
      (q(el, 'treatment-save') as HTMLButtonElement).click();
      await Promise.resolve();
      expect(fake.saved[0].sets).toEqual(['a hallway', 'the pier', 'a roof']);
      expect(fake.saved[0].costumes).toHaveLength(2);
      expect(fake.saved[0].costumes[1]).toMatchObject({ look: 'a red scarf' });
    });

    it('offers no costume while there is no character', async () => {
      const { el } = await open(story(treatment({ cast: [], costumes: [] })));
      expect((q(el, 'costume-add') as HTMLButtonElement).disabled).toBe(true);
      expect(text(el, 'costume-needs-member')).toContain('Add a character before a costume.');
    });

    it('renames a character and a place in the costumes that name them', async () => {
      const { el, fake, edit } = await open(story(treatment()));
      await edit('members', 0, { name: 'Lunita' });
      await edit('places', 1, { name: 'the harbour' });
      (q(el, 'treatment-save') as HTMLButtonElement).click();
      await Promise.resolve();
      expect(fake.saved[0].costumes[0]).toMatchObject({ member: 'Lunita', place: 'the harbour' });
    });

    it('lists the characters and the places as they are now in the select of a costume', async () => {
      const { cmp, edit } = await open(story(treatment()));
      const labels = (key: string) => (cmp['costumeSchema']().fields.find((f: { key: string }) => f.key === key).options as { label: string }[]).map((o) => o.label);
      expect(labels('member')).toEqual(['Choose a character', 'Luna', 'Teo']);
      expect(labels('place')).toEqual(['Any place', 'a hallway', 'the pier']);
      await edit('members', 1, { name: 'Teodoro' });
      expect(labels('member')).toEqual(['Choose a character', 'Luna', 'Teodoro']);
    });

    it('asks before removing a character, names the costumes that go with it, and removes them with it only when accepted', async () => {
      const { el, fixture, fake, cmp } = await open(story(treatment()));
      const request = cmp['memberRequest'](cmp['members']()[0]);
      expect(request).toMatchObject({ thing: 'Luna', noun: 'character', lost: ['Luna in the pier'] });
      (all(el, 'cast-remove')[0] as HTMLButtonElement).click();
      await answerConfirm('no');
      await settle(fixture);
      expect(all(el, 'cast-row')).toHaveLength(2);
      expect(all(el, 'costume-row')).toHaveLength(1);
      (all(el, 'cast-remove')[0] as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(all(el, 'cast-row')).toHaveLength(1);
      expect(all(el, 'costume-row')).toHaveLength(0);
      (q(el, 'treatment-save') as HTMLButtonElement).click();
      await Promise.resolve();
      expect(fake.saved[0].cast.map((m) => m.name)).toEqual(['Teo']);
      expect(fake.saved[0].costumes).toEqual([]);
    });

    it('removes a character with no costume after the question, without naming any', async () => {
      const { el, fixture, cmp } = await open(story(treatment()));
      expect(cmp['memberRequest'](cmp['members']()[1])).not.toHaveProperty('lost');
      (all(el, 'cast-remove')[1] as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(all(el, 'cast-row')).toHaveLength(1);
      expect(all(el, 'costume-row')).toHaveLength(1);
    });

    it('asks before removing a place and takes the costumes of that place with it', async () => {
      const { el, fixture, cmp } = await open(story(treatment()));
      expect(cmp['placeRequest'](cmp['places']()[1])).toMatchObject({ thing: 'the pier', noun: 'place', lost: ['Luna in the pier'] });
      (all(el, 'place-remove')[1] as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(all(el, 'place-row')).toHaveLength(1);
      expect(all(el, 'costume-row')).toHaveLength(0);
    });

    it('asks before removing a costume', async () => {
      const { el, fixture } = await open(story(treatment()));
      (q(el, 'costume-remove') as HTMLButtonElement).click();
      await answerConfirm('no');
      await settle(fixture);
      expect(all(el, 'costume-row')).toHaveLength(1);
      (q(el, 'costume-remove') as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(fixture);
      expect(all(el, 'costume-row')).toHaveLength(0);
    });

    it('shows the beats of a costume as text and sends them back as they came', async () => {
      const { el, fake } = await open(story(treatment({ costumes: [costume({ place: '', fromBeat: 2, toBeat: 4 })] })));
      expect(text(el, 'costume-beats')).toBe('From beat 2 to beat 4');
      (q(el, 'treatment-save') as HTMLButtonElement).click();
      await Promise.resolve();
      expect(fake.saved[0].costumes[0]).toMatchObject({ place: '', fromBeat: 2, toBeat: 4 });
    });

    it('tells that changing the cast or the costumes takes back the approval of the pictures', async () => {
      const { el, edit } = await open(story(treatment({ approved: true, castApproved: true })));
      expect(q(el, 'treatment-pictures-note')).toBeNull();
      await edit('members', 1, { description: 'only a description' });
      expect(q(el, 'treatment-pictures-note')).toBeNull();
      await edit('members', 1, { name: 'Teodoro' });
      expect(text(el, 'treatment-pictures-note')).toContain('takes that approval back');
    });

    it('says nothing about pictures that were never approved', async () => {
      const { el, edit } = await open(story(treatment({ approved: true, castApproved: false })));
      await edit('members', 1, { name: 'Teodoro' });
      expect(q(el, 'treatment-pictures-note')).toBeNull();
    });
  });
});
