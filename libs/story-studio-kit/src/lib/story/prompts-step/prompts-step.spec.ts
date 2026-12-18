import { ComponentFixture, TestBed } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type PromptEdit, type PromptsOptions, type Shot, type ShotPrompt, type Story, type StoryPort, type Treatment } from '@lab/story-kit';
import { of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { StoryStore } from '../story.store';
import { PromptsStep } from './prompts-step';

const shot = (scene: string, over: Partial<Shot> = {}): Shot => ({ scene, beat: 1, part: 0, place: 0, placeName: 'the pier', who: ['Luna'], action: `Action of ${scene}.`, lines: [], seconds: 5, ...over });
const prompt = (scene: string, over: Partial<ShotPrompt> = {}): ShotPrompt => ({ scene, imagePrompt: `Image of ${scene}`, videoPrompt: 'waves', camera: 'static', shotSize: 'medium', cast: ['Luna'], by: 'director', review: [], continuityNote: '', note: '', extra: {}, ...over });
const treatment = (): Treatment =>
  ({ logline: 'L', look: { palette: 'p' }, arc: 'A', cast: [{ name: 'Luna', description: '', gender: 'female', reference: '', referenceModel: '', referenceSource: '', extra: {} }, { name: 'Teo', description: '', gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {} }], sets: ['the pier'], costumes: [], by: 'director', approved: true, castApproved: true, extra: {} }) as unknown as Treatment;
const story = (over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: treatment(), plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'prompts', working: null, ...over }) as unknown as Story;

async function settle(f: ComponentFixture<unknown>): Promise<void> {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}

async function open(initial: Story, lang: 'en' | 'es' = 'en', answer?: (s: Story) => Story) {
  const calls: { write: PromptsOptions[]; save: { scene: string; edit: PromptEdit }[]; rewrite: { scene: string; text: string; writer: unknown }[] } = { write: [], save: [], rewrite: [] };
  let current = initial;
  const reply = (s: Story) => of((current = answer ? answer(s) : s));
  const port = {
    load: () => of(current),
    imageModels: () => of([]),
    writers: () => of([]),
    writePrompts: (_p: string, o: PromptsOptions) => (calls.write.push(o), reply(current)),
    savePrompt: (_p: string, scene: string, edit: PromptEdit) => (calls.save.push({ scene, edit }), reply(current)),
    rewritePrompt: (_p: string, scene: string, text: string, writer: unknown) => (calls.rewrite.push({ scene, text, writer }), reply(current)),
  } as unknown as StoryPort;
  TestBed.configureTestingModule({ providers: [provideLabForms(), StoryStore, { provide: STORY, useValue: port }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
  const store = TestBed.inject(StoryStore);
  store.open('mar');
  const fixture = TestBed.createComponent(PromptsStep);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, calls, store, cmp: fixture.componentInstance as unknown as Record<string, any> };
}

const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const text = (el: HTMLElement, id: string) => (q(el, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const card = (el: HTMLElement, scene: string) => all(el, 'shot-card').find((c) => c.dataset['scene'] === scene)!;
const within = (c: HTMLElement, id: string) => c.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const shotCardOf = (f: ComponentFixture<unknown>, scene: string) => {
  const debug = f.debugElement.queryAll((d) => d.nativeElement?.dataset?.['scene'] === scene && d.nativeElement?.dataset?.['testid'] === 'shot-card')[0];
  return debug;
};

describe('the step Prompts', () => {
  afterEach(() => vi.restoreAllMocks());

  const two = (over: Partial<Story> = {}) =>
    story({ shots: [shot('b01', { lines: [{ who: 'Luna', text: 'Hola.' }] as Shot['lines'] }), shot('b02')], prompts: { b01: prompt('b01', { by: 'fallback', note: 'plain rule', review: ['no look'] }) }, ...over });

  it('says there are no shots yet when the story has none', async () => {
    const { el } = await open(story());
    expect(text(el, 'prompts-none')).toContain('There are no shots yet');
    expect(q(el, 'prompts-write')).toBeNull();
  });

  it('draws a card for each shot in order with where, who, what is said, how long, who wrote it and what to review', async () => {
    const { el } = await open(two());
    expect(all(el, 'shot-card').map((c) => c.dataset['scene'])).toEqual(['b01', 'b02']);
    const b01 = card(el, 'b01');
    expect(within(b01, 'shot-scene')?.textContent).toContain('Shot b01');
    expect(within(b01, 'shot-facts')?.textContent?.replace(/\s+/g, ' ')).toContain('In the pier · On screen: Luna · 5 s');
    expect(within(b01, 'shot-lines')?.textContent).toContain('Luna: “Hola.”');
    expect(within(b01, 'shot-by')?.textContent).toContain('Written by a plain rule');
    expect(within(b01, 'shot-note')?.textContent).toBe('plain rule');
    expect(within(b01, 'shot-review')?.textContent).toContain('no look');
    expect(within(card(el, 'b02'), 'shot-no-prompts')).not.toBeNull();
    expect(text(el, 'prompts-counts')).toBe('1 of 2 shots have prompts, 1 with something to review.');
  });

  it('writes the whole film, only the missing ones or only those with faults, sending the provider and model only when given', async () => {
    const { el, fixture, calls, cmp } = await open(two());
    q(el, 'prompts-write')!.click();
    await settle(fixture);
    expect(calls.write[0]).toEqual({});
    cmp['writer'].set({ provider: 'ollama', model: ' qwen ' });
    q(el, 'prompts-write-missing')!.click();
    await settle(fixture);
    expect(calls.write[1]).toEqual({ onlyMissing: true, provider: 'ollama', model: 'qwen' });
    q(el, 'prompts-write-review')!.click();
    await settle(fixture);
    expect(calls.write[2]).toEqual({ onlyReview: true, provider: 'ollama', model: 'qwen' });
  });

  it('offers the missing ones only when some are written and some are not, and the faulty ones only when there are', async () => {
    const none = await open(story({ shots: [shot('b01')] }));
    expect((q(none.el, 'prompts-write-missing') as HTMLButtonElement).disabled).toBe(true);
    expect((q(none.el, 'prompts-write-review') as HTMLButtonElement).disabled).toBe(true);
    expect((q(none.el, 'prompts-write') as HTMLButtonElement).disabled).toBe(false);
    TestBed.resetTestingModule();
    const done = await open(story({ shots: [shot('b01')], prompts: { b01: prompt('b01') }, next: 'project' }));
    expect((done.el.querySelector('[data-testid="prompts-write-missing"]') as HTMLButtonElement).disabled).toBe(true);
    expect(text(done.el, 'prompts-ready')).toContain('the next step is the film');
  });

  it('asks before writing the whole film over prompts the person wrote, and sends nothing when declined', async () => {
    const { el, fixture, calls } = await open(story({ shots: [shot('b01')], prompts: { b01: prompt('b01', { by: 'user' }) } }));
    q(el, 'prompts-write')!.click();
    await settle(fixture);
    await new Promise((r) => setTimeout(r, 20));
    expect(document.body.textContent).toContain('Write over your own prompts?');
    await answerConfirm('no');
    await settle(fixture);
    expect(calls.write).toEqual([]);
    q(el, 'prompts-write')!.click();
    await settle(fixture);
    await answerConfirm('yes');
    await settle(fixture);
    expect(calls.write).toEqual([{}]);
  });

  it('saves a shot with its fields trimmed and does not send an empty image prompt', async () => {
    const { el, fixture, calls } = await open(story({ shots: [shot('b01')], prompts: { b01: prompt('b01') } }));
    const cardCmp = shotCardOf(fixture, 'b01').componentInstance ?? fixture.debugElement.query((d) => d.name === 'lab-shot-card').componentInstance;
    const model = (cardCmp as unknown as { model: { set: (m: unknown) => void } }).model;
    model.set({ imagePrompt: '   ', videoPrompt: 'waves', camera: 'static', shotSize: 'medium', cast: ['Luna'] });
    await settle(fixture);
    within(card(el, 'b01'), 'shot-save')!.click();
    await settle(fixture);
    expect(calls.save).toEqual([]);
    expect(within(card(el, 'b01'), 'shot-problem')?.textContent).toContain('needs an image prompt');
    model.set({ imagePrompt: ' A new picture ', videoPrompt: 'waves', camera: 'pan', shotSize: 'close', cast: ['Luna', 'Teo'] });
    await settle(fixture);
    within(card(el, 'b01'), 'shot-save')!.click();
    await settle(fixture);
    expect(calls.save).toEqual([{ scene: 'b01', edit: { imagePrompt: 'A new picture', videoPrompt: 'waves', camera: 'pan', shotSize: 'close', cast: ['Luna', 'Teo'] } }]);
  });

  it('rewrites one shot with the instruction and the chosen writer, refuses an empty or long one, and cannot while the shot has no prompts', async () => {
    const { el, fixture, calls, cmp } = await open(story({ shots: [shot('b01'), shot('b02')], prompts: { b01: prompt('b01') } }));
    expect((within(card(el, 'b02'), 'shot-rewrite-button') as HTMLButtonElement).disabled).toBe(true);
    const cardCmp = fixture.debugElement.queryAll((d) => d.name === 'lab-shot-card')[0].componentInstance as unknown as { instruction: { set: (m: unknown) => void } };
    cardCmp.instruction.set({ instruction: '   ' });
    within(card(el, 'b01'), 'shot-rewrite-button')!.click();
    await settle(fixture);
    expect(within(card(el, 'b01'), 'shot-rewrite-problem')?.textContent).toContain('Say what to change');
    cardCmp.instruction.set({ instruction: 'x'.repeat(501) });
    within(card(el, 'b01'), 'shot-rewrite-button')!.click();
    await settle(fixture);
    expect(within(card(el, 'b01'), 'shot-rewrite-problem')?.textContent).toContain('500');
    expect(calls.rewrite).toEqual([]);
    cmp['writer'].set({ provider: 'ollama', model: '' });
    cardCmp.instruction.set({ instruction: ' closer on her face ' });
    within(card(el, 'b01'), 'shot-rewrite-button')!.click();
    await settle(fixture);
    expect(calls.rewrite).toEqual([{ scene: 'b01', text: 'closer on her face', writer: { provider: 'ollama' } }]);
  });

  it('shows what the server refused in the words it used', async () => {
    const { el, fixture, store } = await open(story({ shots: [shot('b01')], prompts: { b01: prompt('b01') } }));
    vi.spyOn(TestBed.inject(STORY), 'rewritePrompt').mockReturnValue(throwError(() => new StoryFailed('refused', 422, 'the model gave nothing usable')));
    store.rewritePrompt('b01', 'closer');
    await settle(fixture);
    expect(el.textContent).toContain('the model gave nothing usable');
  });

  it('is all in Spanish when the page is', async () => {
    const { el } = await open(two(), 'es');
    expect(text(el, 'prompts-write')).toBe('Escribir los prompts');
    expect(within(card(el, 'b01'), 'shot-scene')?.textContent).toContain('Plano b01');
    expect(within(card(el, 'b01'), 'shot-by')?.textContent).toContain('Escrito por una regla simple');
  });
});
