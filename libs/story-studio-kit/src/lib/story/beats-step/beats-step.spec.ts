import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Beat, type Plan, type Story, type StoryPort, type Treatment, type Writer } from '@lab/story-kit';
import { Observable, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { StoryStore } from '../story.store';
import { BeatsStep } from './beats-step';

const member = (name: string): Treatment['cast'][number] => ({ name, description: `${name} described`, gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {} });
const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  logline: 'Two siblings walk to the pier.',
  look: { palette: 'warm greys' },
  arc: 'From doubt to relief.',
  cast: [member('Luna'), member('Teo')],
  sets: ['a hallway', 'the pier'],
  costumes: [],
  by: 'director',
  approved: true,
  castApproved: false,
  extra: {},
  ...over,
});
const beat = (over: Partial<Beat> = {}): Beat => ({ action: 'They meet.', place: 0, who: ['Luna', 'Teo'], lines: [{ who: 'Luna', text: 'Hello.' }, { who: 'Teo', text: 'Hi.' }], seconds: null, review: [], extra: {}, ...over });
const plan = (over: Partial<Plan> = {}): Plan => ({
  beats: [beat(), beat({ action: 'The pier at dusk.', place: 1, who: ['Luna'], lines: [], seconds: 5 })],
  approved: false,
  by: 'director',
  note: '',
  ...over,
});
const story = (p: Plan | null, over: Partial<Story> = {}): Story => ({
  input: { text: 'Luna goes to the pier.', mode: 'narrative', seconds: null, language: 'es' },
  treatment: treatment(),
  plan: p,
  voices: {},
  prompts: {},
  missingVoices: [],
  score: null,
  shots: [],
  seconds: 11,
  faults: [],
  warnings: [],
  next: p ? (p.approved ? 'cast' : 'approve-beats') : 'beats',
  working: null,
  ...over,
});

interface Fake {
  written: (Writer | undefined)[];
  saved: { beats: readonly Beat[]; approved: boolean | undefined }[];
  write: (w?: Writer) => Observable<Story>;
  save: (beats: readonly Beat[], approved?: boolean) => Observable<Story>;
}

async function open(initial: Story, lang: 'en' | 'es' = 'en') {
  const fake: Fake = {
    written: [],
    saved: [],
    write: () => of(story(plan())),
    save: (beats, approved) => of(story(plan({ beats: [...beats], approved: approved === true, by: 'user' }))),
  };
  const port = {
    load: () => of(initial),
    writers: () => of([]),
    writeBeats: (_p: string, w?: Writer) => (fake.written.push(w), fake.write(w)),
    saveBeats: (_p: string, beats: readonly Beat[], approved?: boolean) => (fake.saved.push({ beats, approved }), fake.save(beats, approved)),
  } as unknown as StoryPort;
  TestBed.configureTestingModule({ providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(BeatsStep);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const cmp = fixture.componentInstance as unknown as Record<string, any>;
  /** Edits a beat the way its form does: the whole model comes back changed. */
  const edit = async (index: number, patch: Record<string, unknown>) => {
    const row = cmp['rows']()[index];
    cmp['changeBeat'](row.key, { ...row.model, ...patch });
    await settle(fixture);
  };
  const editLine = async (beatIndex: number, lineIndex: number, patch: Record<string, unknown>) => {
    const row = cmp['rows']()[beatIndex];
    const line = row.lines[lineIndex];
    cmp['changeLine'](row.key, line.key, { ...line.model, ...patch });
    await settle(fixture);
  };
  return { fixture, el, fake, store, cmp, edit, editLine };
}

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const click = async (fixture: ComponentFixture<unknown>, el: HTMLElement, id: string, index = 0) => {
  all(el, id)[index].click();
  await settle(fixture);
};

describe('the step Beats', () => {
  it('offers to write the scenes when there are none, with no question', async () => {
    const { el, fixture, fake } = await open(story(null));
    expect(q(el, 'beats-none')).not.toBeNull();
    expect(q(el, 'beat-row')).toBeNull();
    expect((q(el, 'beats-write') as HTMLButtonElement).disabled).toBe(false);
    await click(fixture, el, 'beats-write');
    expect(fake.written).toEqual([undefined]);
  });

  it('sends the writer only when one was given', async () => {
    const { el, fixture, fake, cmp } = await open(story(null));
    cmp['writer'].set({ provider: ' ollama ', model: '' });
    await click(fixture, el, 'beats-write');
    expect(fake.written).toEqual([{ provider: 'ollama' }]);
  });

  it('shows the scenes the server holds: a card for each, with its lines and the film length', async () => {
    const { el } = await open(story(plan()));
    expect(all(el, 'beat-row')).toHaveLength(2);
    expect(all(el, 'line-row')).toHaveLength(2);
    expect(all(el, 'beat-title').map((e) => e.textContent?.trim())).toEqual(['Scene 1', 'Scene 2']);
    expect(text(el, 'beats-by')).toBe('Written by the director');
    expect(text(el, 'beats-film')).toBe('As planned, the film lasts about 11 s.');
    expect(q(el, 'beat-no-lines')).not.toBeNull();
    expect(q(el, 'beats-fallback')).toBeNull();
    expect(q(el, 'beat-faults')).toBeNull();
  });

  it('says that the director could not write them for a fallback plan, and the note of the server', async () => {
    const { el } = await open(story(plan({ by: 'fallback', note: 'The plan is 20 % over the time asked.' })));
    expect(text(el, 'beats-fallback')).toContain('could not write the scenes');
    expect(text(el, 'beats-note')).toBe('The plan is 20 % over the time asked.');
    expect((q(el, 'beats-write-again') as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows what the server found, in the scene and in the story', async () => {
    const p = plan({ beats: [beat({ review: ['Teo speaks but is not in it'] }), plan().beats[1]] });
    const { el } = await open(story(p, { faults: ['beat 1: Teo speaks but is not in it'] }));
    expect(all(el, 'beat-review').map((e) => e.textContent?.trim())).toEqual(['Teo speaks but is not in it']);
    expect(text(el, 'beats-server-faults')).toContain('beat 1: Teo speaks but is not in it');
  });

  it('changes nothing when saved untouched, and keeps the approval the plan had', async () => {
    const p = plan({ beats: [beat({ extra: { mood: 'tense' } }), plan().beats[1]], approved: true });
    const { el, fixture, fake } = await open(story(p));
    await click(fixture, el, 'beats-save');
    expect(fake.saved).toHaveLength(1);
    expect(fake.saved[0].approved).toBe(true);
    expect(fake.saved[0].beats).toEqual(p.beats);
  });

  it('approves the scenes with what was edited and never sends the review', async () => {
    const p = plan({ beats: [beat({ review: ['old'] }), plan().beats[1]] });
    const { el, fixture, fake, editLine } = await open(story(p));
    await editLine(0, 0, { text: 'Hello there.' });
    await click(fixture, el, 'beats-approve');
    expect(fake.saved).toHaveLength(1);
    expect(fake.saved[0].approved).toBe(true);
    expect(fake.saved[0].beats[0].lines[0].text).toBe('Hello there.');
    expect(fake.saved[0].beats[0].review).toEqual([]);
  });

  it('takes a person out of a scene without losing their line: it becomes a fault and Approve goes off', async () => {
    const { el, edit, cmp } = await open(story(plan()));
    await edit(0, { who: ['Luna'] });
    expect(cmp['rows']()[0].lines).toHaveLength(2);
    expect(all(el, 'beat-fault').map((e) => e.textContent?.trim())).toEqual(['Teo speaks but is not in the scene.']);
    expect(text(el, 'beats-needs')).toContain('Scene 1: Teo speaks but is not in the scene.');
    expect((q(el, 'beats-approve') as HTMLButtonElement).disabled).toBe(true);
    expect((q(el, 'beats-save') as HTMLButtonElement).disabled).toBe(false);
  });

  it('turns Approve off for a line over 220 characters, five people and a scene with no action, naming the scene', async () => {
    const { el, edit, editLine } = await open(story(plan()));
    await editLine(0, 0, { text: 'x'.repeat(221) });
    expect(text(el, 'beats-needs')).toContain('Scene 1: A line is over 220 characters.');
    await editLine(0, 0, { text: 'ok' });
    await edit(1, { who: ['a', 'b', 'c', 'd', 'e'], action: '' });
    const needs = text(el, 'beats-needs');
    expect(needs).toContain('Scene 2: It has no action.');
    expect(needs).toContain('Scene 2: It has more than four people.');
    expect((q(el, 'beats-approve') as HTMLButtonElement).disabled).toBe(true);
  });

  it('refuses approving a plan with no scenes', async () => {
    const { el, fixture } = await open(story(plan({ beats: [] })));
    expect(text(el, 'beats-needs')).toContain('There are no scenes.');
    expect((q(el, 'beats-approve') as HTMLButtonElement).disabled).toBe(true);
    await click(fixture, el, 'beat-add');
    expect(all(el, 'beat-row')).toHaveLength(1);
  });

  it('adds a scene and a line, and moves a scene', async () => {
    const { el, fixture, cmp } = await open(story(plan()));
    await click(fixture, el, 'beat-add');
    expect(all(el, 'beat-row')).toHaveLength(3);
    expect(cmp['rows']()[2].model['place']).toBe('1');
    await click(fixture, el, 'line-add', 0);
    expect(all(el, 'line-row')).toHaveLength(3);
    const first = cmp['rows']()[0].key;
    await click(fixture, el, 'beat-down', 0);
    expect(cmp['rows']()[1].key).toBe(first);
    expect((all(el, 'beat-up')[0] as HTMLButtonElement).disabled).toBe(true);
    expect((all(el, 'beat-down')[2] as HTMLButtonElement).disabled).toBe(true);
  });

  it('asks before removing a scene or a line, naming them, and removes only when confirmed', async () => {
    const { el, fixture } = await open(story(plan()));
    all(el, 'line-remove')[0].click();
    await settle(fixture);
    await answerConfirm('no');
    await settle(fixture);
    expect(all(el, 'line-row')).toHaveLength(2);
    all(el, 'line-remove')[0].click();
    await settle(fixture);
    await answerConfirm('yes');
    await settle(fixture);
    expect(all(el, 'line-row')).toHaveLength(1);
    all(el, 'beat-remove')[1].click();
    await settle(fixture);
    await answerConfirm('yes');
    await settle(fixture);
    expect(all(el, 'beat-row')).toHaveLength(1);
  });

  it('names a scene with a long action by its first 60 characters, so the question stays short', async () => {
    const { fixture } = await open(story(plan()));
    const cmp = fixture.componentInstance as unknown as { rows: () => { model: Record<string, unknown>; lines: unknown[] }[]; beatRequest: (row: unknown, index: number) => { thing: string } };
    const row = { ...cmp.rows()[0], model: { ...cmp.rows()[0].model, action: 'a'.repeat(200) } };
    expect(cmp.beatRequest(row, 0).thing).toBe(`Scene 1: ${'a'.repeat(60)}…`);
    const short = { ...row, model: { ...row.model, action: 'Luna walks in.' } };
    expect(cmp.beatRequest(short, 0).thing).toBe('Scene 1: Luna walks in.');
  });

  it('asks before writing the scenes again, and writes only when confirmed', async () => {
    const { el, fixture, fake } = await open(story(plan()));
    all(el, 'beats-write-again')[0].click();
    await settle(fixture);
    await answerConfirm('no');
    await settle(fixture);
    expect(fake.written).toEqual([]);
    all(el, 'beats-write-again')[0].click();
    await settle(fixture);
    await answerConfirm('yes');
    await settle(fixture);
    expect(fake.written).toHaveLength(1);
  });

  it('warns that the prompts of the scenes that change are taken away, only when the story has prompts and something changed', async () => {
    const { el, editLine } = await open(story(plan(), { prompts: { b01: 'a prompt' } as unknown as Story['prompts'] }));
    expect(q(el, 'beats-prompts-note')).toBeNull();
    await editLine(0, 0, { text: 'Different.' });
    expect(q(el, 'beats-prompts-note')).not.toBeNull();
  });

  it('does not warn about prompts when the story has none', async () => {
    const { el, editLine } = await open(story(plan()));
    await editLine(0, 0, { text: 'Different.' });
    expect(q(el, 'beats-prompts-note')).toBeNull();
  });

  it('shows the refusal of the server as it came', async () => {
    const { el, fixture, fake } = await open(story(plan()));
    fake.save = () => throwError(() => new StoryFailed('refused', 422, 'the beats cannot be approved: beat 1: Teo speaks but is not in it'));
    await click(fixture, el, 'beats-approve');
    expect(el.textContent).toContain('the beats cannot be approved: beat 1: Teo speaks but is not in it');
  });

  it('does not write while the model is already writing', async () => {
    const { el } = await open(story(null, { working: { task: 'beats', done: 0, of: 0, seconds: 3 } }));
    expect((q(el, 'beats-write') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'beats-writing')).not.toBeNull();
  });

  it('says its words in Spanish', async () => {
    const { el } = await open(story(plan()), 'es');
    expect(text(el, 'beats-by')).toBe('Escrito por el director');
    expect(all(el, 'beat-title')[0].textContent?.trim()).toBe('Escena 1');
    expect(text(el, 'beats-approve')).toBe('Aprobar');
  });
});
