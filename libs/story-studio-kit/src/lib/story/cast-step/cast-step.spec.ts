import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type CastMember, type Costume, type DrawOptions, type ImageModel, type Story, type StoryPort, type Treatment } from '@lab/story-kit';
import { Observable, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { StoryStore } from '../story.store';
import { CastStep } from './cast-step';

const member = (name: string, over: Partial<CastMember> = {}): CastMember => ({ name, description: `${name} described`, gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {}, ...over });
const costume = (who: string, over: Partial<Costume> = {}): Costume => ({ member: who, place: '', fromBeat: 0, toBeat: 0, look: 'a red coat', reference: '', referenceSource: '', extra: {}, ...over }) as Costume;
const treatment = (over: Partial<Treatment> = {}): Treatment =>
  ({ logline: 'L', look: { palette: 'p' }, arc: 'A', cast: [member('Luna'), member('Teo')], sets: ['a hallway', 'the pier'], costumes: [], by: 'director', approved: true, castApproved: false, extra: {}, ...over }) as Treatment;
const story = (t: Treatment, over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: t, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'cast', working: null, ...over }) as unknown as Story;
const models = (n: number): ImageModel[] => [{ id: 'flux', name: 'FLUX', available: true, noAdult: false }, { id: 'sdxl', name: 'SDXL', available: false, reason: 'not installed', noAdult: false }].slice(0, n);

interface Fake {
  draws: { member: string; options: DrawOptions | undefined }[];
  owns: { member: string; file: Blob }[];
  costumes: number;
  approvals: number;
  answer: (s: Story) => Observable<Story>;
}

async function open(initial: Story, { lang = 'en', imageModels = models(2) }: { lang?: 'en' | 'es'; imageModels?: ImageModel[] } = {}) {
  const fake: Fake = { draws: [], owns: [], costumes: 0, approvals: 0, answer: (s) => of(s) };
  let current = initial;
  const reply = (s: Story) => ((current = s), fake.answer(s));
  const port = {
    load: () => of(current),
    imageModels: () => of(imageModels),
    referencePicture: (_p: string, name: string, version?: number) => of(`blob:cast-${name}-${version}`),
    costumePicture: (_p: string, file: string) => of(`blob:${file}`),
    drawReference: (_p: string, m: string, options?: DrawOptions) => (fake.draws.push({ member: m, options }), reply(next(current, m, `${m.toLowerCase()}-${fake.draws.length}.png`))),
    uploadReference: (_p: string, m: string, file: Blob) => (fake.owns.push({ member: m, file }), reply(next(current, m, `${m.toLowerCase()}-own.png`, 'own'))),
    makeCostumes: () => (fake.costumes++, reply(story({ ...current.treatment!, costumes: current.treatment!.costumes.map((c, i) => ({ ...c, reference: c.reference || `c${i}.png` })) }))),
    approveCast: () => (fake.approvals++, reply(story({ ...current.treatment!, castApproved: true }, { next: 'voices' }))),
  } as unknown as StoryPort;
  TestBed.configureTestingModule({ providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(CastStep);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const cmp = fixture.componentInstance as unknown as Record<string, any>;
  return { fixture, el, fake, store, cmp };
}

/** The story after a picture of a member was drawn or sent: its costumes' pictures and the approval go, as the server does. */
function next(s: Story, name: string, file: string, source = 'generated'): Story {
  const t = s.treatment!;
  return story({ ...t, castApproved: false, cast: t.cast.map((m) => (m.name === name ? { ...m, reference: file, referenceSource: source } : m)), costumes: t.costumes.map((c) => (c.member === name ? { ...c, reference: '' } : c)) });
}

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const card = (el: HTMLElement, name: string) => all(el, 'cast-card').find((c) => c.dataset['member'] === name)!;
const within = (c: HTMLElement, id: string) => c.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const click = async (fixture: ComponentFixture<unknown>, element: HTMLElement | null) => {
  element!.click();
  await settle(fixture);
};
async function chooseFile(fixture: ComponentFixture<unknown>, c: HTMLElement, file: File): Promise<void> {
  const input = within(c, 'cast-file') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await settle(fixture);
}

describe('the step Cast', () => {
  afterEach(() => vi.restoreAllMocks());

  it('has a card for each person with the description, no picture yet, and Draw', async () => {
    const { el } = await open(story(treatment()));
    expect(all(el, 'cast-card').map((c) => c.dataset['member'])).toEqual(['Luna', 'Teo']);
    const luna = card(el, 'Luna');
    expect(within(luna, 'cast-name')?.textContent).toContain('Luna');
    expect(luna.textContent).toContain('Luna described');
    expect(within(luna, 'cast-no-picture')).not.toBeNull();
    expect(within(luna, 'cast-picture')).toBeNull();
    expect(within(luna, 'cast-draw')?.textContent?.trim()).toBe('Draw');
  });

  it('draws a member sending only what was filled in, and shows the picture, who made it and Draw again', async () => {
    const { el, fixture, fake, cmp } = await open(story(treatment()));
    cmp['changeForm']('Luna', { prompt: 'in a red coat', model: '', seed: '' });
    await settle(fixture);
    await click(fixture, within(card(el, 'Luna'), 'cast-draw'));
    expect(fake.draws).toEqual([{ member: 'Luna', options: { prompt: 'in a red coat' } }]);
    const luna = card(el, 'Luna');
    expect(within(luna, 'cast-picture')?.getAttribute('src')).toBe('blob:cast-Luna-1');
    expect(within(luna, 'cast-made-by')?.textContent?.trim()).toBe('Drawn');
    expect(within(luna, 'cast-draw')?.textContent?.trim()).toBe('Draw again');
    await click(fixture, within(card(el, 'Teo'), 'cast-draw'));
    expect(fake.draws[1]).toEqual({ member: 'Teo', options: {} });
  });

  it('sends the model and the seed when they were chosen', async () => {
    const { el, fixture, fake, cmp } = await open(story(treatment()));
    cmp['changeForm']('Teo', { prompt: '', model: 'flux', seed: '42' });
    await settle(fixture);
    await click(fixture, within(card(el, 'Teo'), 'cast-draw'));
    expect(fake.draws).toEqual([{ member: 'Teo', options: { model: 'flux', seed: 42 } }]);
  });

  it('has no model choice when the server lists one image model only, and lists the ones that cannot run as not to be picked', async () => {
    const one = await open(story(treatment()), { imageModels: models(1) });
    expect((one.cmp['drawSchema']().fields as { key?: string }[]).map((f) => f.key)).toEqual(['prompt', 'seed']);
    TestBed.resetTestingModule();
    const two = await open(story(treatment()), { imageModels: models(2) });
    const field = (two.cmp['drawSchema']().fields as { key?: string; options?: { value: string; label: string; disabled?: boolean }[] }[]).find((f) => f.key === 'model')!;
    expect(field.options).toEqual([
      { value: '', label: 'The server chooses' },
      { value: 'flux', label: 'FLUX', disabled: false },
      { value: 'sdxl', label: 'SDXL (not installed)', disabled: true },
    ]);
  });

  it('refuses a picture that is too big or is not a picture before any request, next to the card', async () => {
    const { el, fixture, fake } = await open(story(treatment()));
    const luna = card(el, 'Luna');
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    await chooseFile(fixture, luna, big);
    expect(within(card(el, 'Luna'), 'cast-problem')?.textContent?.trim()).toBe('The picture is larger than 10 MB.');
    await chooseFile(fixture, card(el, 'Luna'), new File(['hello'], 'a.txt', { type: 'text/plain' }));
    expect(within(card(el, 'Luna'), 'cast-problem')?.textContent?.trim()).toBe('Use a PNG, JPEG or WebP picture.');
    expect(fake.owns).toEqual([]);
    expect(within(card(el, 'Teo'), 'cast-problem')).toBeNull();
  });

  it('sends the person\'s own picture and says it is theirs', async () => {
    const { el, fixture, fake } = await open(story(treatment()));
    const file = new File(['png'], 'luna.png', { type: 'image/png' });
    await chooseFile(fixture, card(el, 'Luna'), file);
    expect(fake.owns).toHaveLength(1);
    expect(fake.owns[0].member).toBe('Luna');
    expect(fake.owns[0].file).toBe(file);
    expect(within(card(el, 'Luna'), 'cast-made-by')?.textContent?.trim()).toBe('Your own picture');
  });

  it('says the picture could not be read when the server has none to give, and the sentence of a refused drawing', async () => {
    const { el, fixture, fake, store } = await open(story(treatment({ cast: [member('Luna', { reference: 'luna.png', referenceSource: 'generated', referenceModel: 'flux' }), member('Teo')] })));
    expect(within(card(el, 'Luna'), 'cast-made-by')?.textContent?.trim()).toBe('Drawn with FLUX');
    fake.answer = () => throwError(() => new StoryFailed('unavailable', 503, 'cannot draw the reference picture: no image model'));
    await click(fixture, within(card(el, 'Teo'), 'cast-draw'));
    expect(text(el, 'story-failure-words')).toBe('cannot draw the reference picture: no image model');
    expect(q(el, 'story-failure-unavailable')).not.toBeNull();
    expect(store.failure()?.kind).toBe('unavailable');
    expect(within(card(el, 'Teo'), 'cast-no-picture')).not.toBeNull();
  });

  it('shows the costumes with who wears what and where, and makes them as one action', async () => {
    const t = treatment({ cast: [member('Luna', { reference: 'luna.png' }), member('Teo', { reference: 'teo.png' })], costumes: [costume('Luna', { place: 'the pier' }), costume('Teo', { look: 'a blue scarf', fromBeat: 2, toBeat: 3 })] });
    const { el, fixture, fake } = await open(story(t, { next: 'costumes' }));
    const rows = all(el, 'cast-costume').map((r) => r.textContent!.replace(/\s+/g, ' ').trim());
    expect(rows[0]).toContain('Luna wears a red coat (in the pier)');
    expect(rows[1]).toContain('Teo wears a blue scarf (anywhere, from scene 2 to scene 3)');
    expect(all(el, 'cast-costume-pending')).toHaveLength(2);
    expect((q(el, 'cast-make-costumes') as HTMLButtonElement).disabled).toBe(false);
    await click(fixture, q(el, 'cast-make-costumes'));
    expect(fake.costumes).toBe(1);
    expect(all(el, 'cast-costume-picture').map((i) => i.getAttribute('src'))).toEqual(['blob:c0.png', 'blob:c1.png']);
    expect((q(el, 'cast-make-costumes') as HTMLButtonElement).disabled).toBe(true);
  });

  it('does not offer the costumes while a person who wears one has no picture, and says why', async () => {
    const t = treatment({ cast: [member('Luna'), member('Teo', { reference: 'teo.png' })], costumes: [costume('Luna')] });
    const { el } = await open(story(t));
    expect((q(el, 'cast-make-costumes') as HTMLButtonElement).disabled).toBe(true);
    expect(text(el, 'cast-costumes-first')).toBe('Draw every person who wears one first.');
  });

  it('says the cast is approved with its pictures alone when there are no costumes', async () => {
    const { el } = await open(story(treatment({ cast: [member('Luna', { reference: 'luna.png' })] })));
    expect(text(el, 'cast-costumes-none')).toContain('approved with its pictures alone');
    expect(q(el, 'cast-make-costumes')).toBeNull();
  });

  it('shows what the server said about the costumes it skipped', async () => {
    const t = treatment({ cast: [member('Luna'), member('Teo', { reference: 'teo.png' })], costumes: [costume('Luna')] });
    const { el } = await open(story(t, { warnings: ['Luna has no reference picture yet: its costumes were skipped'] }));
    expect(text(el, 'cast-warnings')).toContain('Luna has no reference picture yet: its costumes were skipped');
  });

  it('keeps Approve off and says what each person and costume lacks, until the cast is complete, then approves', async () => {
    const t = treatment({ cast: [member('Luna', { reference: 'luna.png' }), member('Teo')], costumes: [costume('Luna')] });
    const { el, fixture, fake } = await open(story(t));
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(true);
    expect(all(el, 'cast-needs')[0].querySelectorAll('li')).toHaveLength(2);
    expect(text(el, 'cast-needs')).toContain('Teo has no picture.');
    expect(text(el, 'cast-needs')).toContain('The costume of Luna (a red coat) has no picture.');
    await click(fixture, within(card(el, 'Teo'), 'cast-draw'));
    await click(fixture, q(el, 'cast-make-costumes'));
    expect(q(el, 'cast-needs')).toBeNull();
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(false);
    await click(fixture, q(el, 'cast-approve'));
    expect(fake.approvals).toBe(1);
    expect(text(el, 'cast-approved')).toBe('The cast and its costumes are approved.');
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(true);
  });

  it('asks before drawing again a person whose costumes and approval would be lost, and sends nothing when declined', async () => {
    const t = treatment({ castApproved: true, cast: [member('Luna', { reference: 'luna.png' })], costumes: [costume('Luna', { reference: 'c.png' })] });
    const { el, fixture, fake } = await open(story(t, { next: 'voices' }));
    const draw = within(card(el, 'Luna'), 'cast-draw')!;
    draw.click();
    await settle(fixture);
    await answerConfirm('no');
    await settle(fixture);
    expect(fake.draws).toEqual([]);
    draw.click();
    await settle(fixture);
    await answerConfirm('yes');
    await settle(fixture);
    expect(fake.draws).toHaveLength(1);
    expect(all(el, 'cast-costume-pending')).toHaveLength(1);
    expect(q(el, 'cast-approved')).toBeNull();
  });

  it('draws again with no question when nothing would be lost', async () => {
    const t = treatment({ cast: [member('Luna', { reference: 'luna.png' })] });
    const { el, fixture, fake } = await open(story(t));
    await click(fixture, within(card(el, 'Luna'), 'cast-draw'));
    expect(fake.draws).toHaveLength(1);
  });

  it('starts the form of a member again from what the server kept after a drawing', async () => {
    const { el, fixture, cmp, store } = await open(story(treatment()));
    const luna = () => store.story()!.treatment!.cast[0];
    cmp['changeForm']('Luna', { prompt: 'in a red coat', model: 'flux', seed: '7' });
    await settle(fixture);
    expect(cmp['formOf'](luna())).toEqual({ prompt: 'in a red coat', model: 'flux', seed: '7' });
    await click(fixture, within(card(el, 'Luna'), 'cast-draw'));
    expect(cmp['formOf'](luna())).toEqual({ prompt: '', model: '', seed: '' });
  });

  it('offers nothing to do when the treatment has no cast, and is in Spanish when the language is Spanish', async () => {
    const empty = await open(story(treatment({ cast: [] })));
    expect(q(empty.el, 'cast-members-none')).not.toBeNull();
    TestBed.resetTestingModule();
    const es = await open(story(treatment()), { lang: 'es' });
    expect(within(card(es.el, 'Luna'), 'cast-draw')?.textContent?.trim()).toBe('Dibujar');
    expect(text(es.el, 'cast-costumes-none')).toContain('no tiene trajes');
  });

  it('does not offer to draw while a model is writing in the project', async () => {
    const { el } = await open(story(treatment(), { working: { task: 'costumes', done: 0, of: 0, seconds: 1 } as never }));
    expect((within(card(el, 'Luna'), 'cast-draw') as HTMLButtonElement).disabled).toBe(true);
  });
});
