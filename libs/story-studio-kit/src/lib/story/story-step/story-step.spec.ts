import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Story, type StoryPort, type StoryText, type Treatment } from '@lab/story-kit';
import { Observable, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { StoryStore } from '../story.store';
import { MAX_SECONDS, MIN_SECONDS, StoryStep, problemOf, requestOf } from './story-step';

const story = (over: Partial<Story> = {}): Story => ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'story', working: null, ...over });
const treatment = (): Treatment => ({ logline: 'L', look: { palette: 'p' }, arc: 'A', cast: [], sets: [], costumes: [], by: 'director', approved: false, castApproved: false, extra: {} });

interface Fake {
  given: StoryText[];
  answer: Observable<Story>;
}

interface Opened {
  fixture: ComponentFixture<StoryStep>;
  el: HTMLElement;
  fake: Fake;
  store: StoryStore;
  /** The values of the form, as the form itself would give them. */
  fill: (values: Record<string, unknown>) => Promise<void>;
}

async function open(initial: Story, lang: 'en' | 'es' = 'en'): Promise<Opened> {
  const fake: Fake = { given: [], answer: of(story({ next: 'approve-treatment', treatment: treatment() })) };
  const port = { load: () => of(initial), writers: () => of([]), give: (_p: string, s: StoryText) => (fake.given.push(s), fake.answer) } as unknown as StoryPort;
  TestBed.configureTestingModule({
    providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }],
  });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(StoryStep);
  await settle(fixture);
  const fill = async (values: Record<string, unknown>) => {
    fixture.componentInstance['model'].update((m) => ({ ...m, ...values }));
    await settle(fixture);
  };
  return { fixture, el: fixture.nativeElement as HTMLElement, fake, store, fill };
}

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

describe('requestOf and problemOf', () => {
  const base = { text: 'Luna goes to the pier.', mode: 'narrative', seconds: 60, language: 'es' };

  it('sends no seconds for a story as long as it needs, and the seconds for a timed one', () => {
    expect(requestOf(base, 'en')).toEqual({ text: 'Luna goes to the pier.', mode: 'narrative', language: 'es' });
    expect(requestOf({ ...base, mode: 'timed', seconds: 90 }, 'en')).toEqual({ text: 'Luna goes to the pier.', mode: 'timed', seconds: 90, language: 'es' });
  });

  it('sends the idea, the provider and the model only when they were given', () => {
    expect(requestOf({ ...base, idea: '  ', provider: '', model: ' ' }, 'en')).not.toHaveProperty('idea');
    expect(requestOf({ ...base, idea: ' rain ', provider: 'ollama', model: ' qwen ' }, 'en')).toMatchObject({ idea: 'rain', provider: 'ollama', model: 'qwen' });
    expect(requestOf({ ...base, idea: ' rain ' }, 'en')).not.toHaveProperty('provider');
  });

  it('takes the language of the dashboard when the form has none', () => {
    expect(requestOf({ text: 'x', mode: 'narrative' }, 'en').language).toBe('en');
  });

  it('refuses an empty text, a blank one and one over the limit', () => {
    expect(problemOf({ ...base, text: '' })).toBe('text');
    expect(problemOf({ ...base, text: '  \n ' })).toBe('text');
    expect(problemOf({ ...base, text: 'x'.repeat(20001) })).toBe('text');
    expect(problemOf({ ...base, text: 'x'.repeat(20000) })).toBeNull();
  });

  it('refuses seconds outside 10 to 600 only for a timed story', () => {
    for (const s of [5, 700, 9, 601, 12.5, Number.NaN, null, '']) expect(problemOf({ ...base, mode: 'timed', seconds: s })).toBe('seconds');
    for (const s of [MIN_SECONDS, 90, MAX_SECONDS]) expect(problemOf({ ...base, mode: 'timed', seconds: s })).toBeNull();
    expect(problemOf({ ...base, mode: 'narrative', seconds: 5 })).toBeNull();
  });
});

describe('the step Story', () => {
  it('shows the form and keeps the button off while the story is empty', async () => {
    const { el } = await open(story());
    expect(el.querySelector('textarea')).not.toBeNull();
    expect((q(el, 'story-give') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'story-needs-text')?.textContent).toContain('Write the story first.');
  });

  it('has no text field for the provider or the model: the two combos choose who writes, and the request carries only what was chosen', async () => {
    const { fixture, el, fake, fill } = await open(story());
    expect(el.querySelector('input[name="provider"], input[name="model"]')).toBeNull();
    expect(q(el, 'writer-provider')).not.toBeNull();
    await fill({ text: 'Luna goes to the pier.' });
    (q(el, 'story-give') as HTMLButtonElement).click();
    await settle(fixture);
    expect(fake.given[0]).not.toHaveProperty('provider');
    expect(fake.given[0]).not.toHaveProperty('model');
  });

  it('sends the provider and the model chosen in the combos', async () => {
    const { fixture, el, fake, fill } = await open(story());
    await fill({ text: 'Luna goes to the pier.' });
    fixture.componentInstance['writer'].set({ provider: 'ollama', model: 'qwen:7b' });
    await settle(fixture);
    (q(el, 'story-give') as HTMLButtonElement).click();
    await settle(fixture);
    expect(fake.given[0]).toMatchObject({ provider: 'ollama', model: 'qwen:7b' });
  });

  it('sends a story as long as it needs, with no seconds, when the person writes it', async () => {
    const { fixture, el, fake } = await open(story());
    const area = el.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'Luna goes to the pier with her brother.';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    const button = q(el, 'story-give') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    button.click();
    await settle(fixture);
    expect(fake.given).toHaveLength(1);
    expect(fake.given[0]).toMatchObject({ text: 'Luna goes to the pier with her brother.', mode: 'narrative', language: 'en' });
    expect(fake.given[0]).not.toHaveProperty('seconds');
  });

  it('sends a timed story with its seconds, and nothing with 5 or 700', async () => {
    const { el, fill, fake } = await open(story());
    await fill({ text: 'A story.', mode: 'timed', seconds: 5 });
    expect((q(el, 'story-give') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'story-needs-seconds')?.textContent).toContain('from 10 to 600');
    await fill({ seconds: 700 });
    expect((q(el, 'story-give') as HTMLButtonElement).disabled).toBe(true);
    await fill({ seconds: 90 });
    expect(q(el, 'story-needs-seconds')).toBeNull();
    (q(el, 'story-give') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.given).toEqual([{ text: 'A story.', mode: 'timed', seconds: 90, language: 'en' }]);
  });

  it('sends nothing for an empty text, however the button is pressed', async () => {
    const { el, fill, fake } = await open(story());
    await fill({ text: '   ' });
    (q(el, 'story-give') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(fake.given).toEqual([]);
  });

  it('starts with the story the server holds, with its length and language, and keeps what the person types over a read that brings the same story', async () => {
    const { fixture, store, fill } = await open(story({ next: 'approve-treatment', treatment: treatment(), input: { text: 'The first story.', mode: 'timed', seconds: 90, language: 'es_MX' } }));
    expect(fixture.componentInstance['model']()).toMatchObject({ text: 'The first story.', mode: 'timed', seconds: 90, language: 'es_MX' });
    await fill({ text: 'Typed meanwhile' });
    store.reload();
    await settle(fixture);
    expect(fixture.componentInstance['model']()['text']).toBe('Typed meanwhile');
  });

  it('asks before giving the story again over a treatment, and sends it only when accepted', async () => {
    const { el, fixture, fill, fake } = await open(story({ next: 'approve-treatment', treatment: treatment(), input: { text: 'First.', mode: 'narrative', seconds: null, language: 'es' } }));
    expect(q(el, 'story-has-treatment')).not.toBeNull();
    expect(q(el, 'story-give')?.textContent).toContain('Write the treatment again');
    await fill({ text: 'Second.' });
    (q(el, 'story-give') as HTMLButtonElement).click();
    await answerConfirm('no');
    await settle(fixture);
    expect(fake.given).toEqual([]);
    (q(el, 'story-give') as HTMLButtonElement).click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(fake.given).toHaveLength(1);
    expect(fake.given[0].text).toBe('Second.');
  });

  it('asks nothing when there is no treatment to replace', async () => {
    const { el, fill, fake } = await open(story());
    await fill({ text: 'A story.' });
    (q(el, 'story-give') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(fake.given).toHaveLength(1);
  });

  it.each([
    ['409', new StoryFailed('busy', 409, 'a model is already writing in this project')],
    ['503', new StoryFailed('unavailable', 503, 'no model can write it now')],
    ['422', new StoryFailed('refused', 422, 'project "mar" is not a video project')],
  ])('says the sentence of a %s under the form and keeps the form as it was', async (_status, failure) => {
    const { fixture, el, fake, fill } = await open(story());
    fake.answer = throwError(() => failure);
    await fill({ text: 'A story.' });
    (q(el, 'story-give') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'story-failure-words')?.textContent).toBe(failure.message);
    expect(fixture.componentInstance['model']()['text']).toBe('A story.');
    (q(el, 'story-dismiss') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'story-failure')).toBeNull();
  });

  it('draws the form in Spanish when the host says so', async () => {
    const { el, fixture } = await open(story(), 'es');
    expect(q(el, 'story-give')?.textContent).toContain('Escribir el tratamiento');
    expect(fixture.componentInstance['model']()['language']).toBe('es');
  });
});
