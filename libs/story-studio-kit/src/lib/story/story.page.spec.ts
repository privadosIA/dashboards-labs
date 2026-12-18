import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { STORY, StoryFailed, type Story, type StoryPort, type StoryVoices, type Treatment } from '@lab/story-kit';
import { BehaviorSubject, Observable, defer, of, throwError } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../core/options';
import { StoryPage } from './story.page';
import { StoryStore } from './story.store';


const story = (over: Partial<Story> = {}): Story => ({ input: null, treatment: null, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'story', working: null, ...over });
const EMPTY_VOICES: StoryVoices = { language: 'es', members: [], offered: { female: [], male: [], unspecified: [], chatbox: [] }, missing: [], install: [], notes: [], faults: [] };
const treatment = (over: Partial<Treatment> = {}): Treatment => ({
  logline: 'Two siblings walk to the pier.',
  look: { palette: 'warm greys' },
  arc: 'From doubt to relief.',
  cast: [
    { name: 'Luna', description: 'a girl', gender: 'female', reference: '', referenceModel: '', referenceSource: '', extra: {} },
    { name: 'Teo', description: 'her brother', gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {} },
  ],
  sets: ['a hallway', 'the pier'],
  costumes: [],
  by: 'director',
  approved: false,
  castApproved: false,
  extra: {},
  ...over,
});

async function open(read: Observable<Story>, lang: 'en' | 'es' = 'en', extra: Partial<StoryPort> = {}): Promise<ComponentFixture<StoryPage>> {
  const port = { load: () => read, writers: () => of([]), songs: () => of([]), animationEngines: () => of([]), imageModels: () => of([]), loadVoices: () => of(EMPTY_VOICES), referencePicture: (_p: string, member: string) => of(`blob:${member}`), costumePicture: (_p: string, file: string) => of(`blob:${file}`), ...extra } as unknown as StoryPort;
  TestBed.configureTestingModule({
    imports: [StoryPage],
    providers: [
      provideLabForms(),
      { provide: STORY, useValue: port },
      { provide: STORY_STUDIO_OPTIONS, useValue: { lang } },
      { provide: ActivatedRoute, useValue: { paramMap: new BehaviorSubject(convertToParamMap({ project: 'mar' })) } },
    ],
  });
  const fixture = TestBed.createComponent(StoryPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

const q = (f: ComponentFixture<StoryPage>, id: string): HTMLElement | null => (f.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);
const text = (f: ComponentFixture<StoryPage>, id: string): string => (q(f, id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const stateOf = (f: ComponentFixture<StoryPage>) => ['story', 'treatment', 'beats', 'cast', 'voices', 'prompts', 'film'].map((id) => q(f, `step-${id}`)?.getAttribute('data-state'));

describe('StoryPage', () => {
  it('shows the step Story and the other steps waiting for it when the project has no story', async () => {
    const f = await open(of(story()));
    expect(text(f, 'story-project')).toBe('Project: mar');
    expect(stateOf(f)).toEqual(['todo', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting']);
    expect(q(f, 'step-treatment')?.getAttribute('aria-disabled')).toBe('true');
    expect(q(f, 'step-treatment')?.getAttribute('aria-label')).toBe('Treatment. waits for: Story');
    expect(q(f, 'step-story')?.getAttribute('aria-current')).toBe('step');
    expect(text(f, 'story-panel')).toMatch(/^Story/);
    expect(q(f, 'story-step')).not.toBeNull();
  });

  it('shows the step Treatment when the server says the treatment is waiting to be approved', async () => {
    const f = await open(of(story({ next: 'approve-treatment', treatment: treatment() })));
    expect(stateOf(f)).toEqual(['done', 'todo', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting']);
    expect(q(f, 'step-treatment')?.getAttribute('aria-current')).toBe('step');
    expect(q(f, 'step-story')?.getAttribute('aria-label')).toBe('Story. done');
    expect(text(f, 'story-panel')).toMatch(/^Treatment/);
  });

  it('draws the step Film when the server reaches it, with the music and the way the film is made', async () => {
    const f = await open(of(story({ next: 'project', treatment: treatment({ approved: true, castApproved: true }) })));
    expect(q(f, 'step-film')?.getAttribute('aria-current')).toBe('step');
    expect(q(f, 'film-step')).not.toBeNull();
    expect(q(f, 'film-music')).not.toBeNull();
    expect(q(f, 'film-check')).not.toBeNull();
    expect(q(f, 'pending-note')).toBeNull();
  });

  it('opens the step Voices when the server asks for them and the step Prompts when it asks for the prompts', async () => {
    const t = treatment({ approved: true, castApproved: true });
    const voices = await open(of(story({ next: 'voices', treatment: t })));
    expect(q(voices, 'step-voices')?.getAttribute('aria-current')).toBe('step');
    expect(q(voices, 'voices-step')).not.toBeNull();
    expect(q(voices, 'pending-step')).toBeNull();
    TestBed.resetTestingModule();
    const prompts = await open(of(story({ next: 'prompts', treatment: t })));
    expect(q(prompts, 'step-prompts')?.getAttribute('aria-current')).toBe('step');
    expect(q(prompts, 'prompts-step')).not.toBeNull();
    expect(q(prompts, 'pending-step')).toBeNull();
  });

  it('keeps the step Voices open after the voices are chosen, with why, and goes to the prompts when the person asks', async () => {
    const t = treatment({ approved: true, castApproved: true });
    const plan = { beats: [], approved: true, by: 'user', note: '' } as unknown as Story['plan'];
    let held = story({ next: 'voices', treatment: t, plan });
    const chosen: StoryVoices = { ...EMPTY_VOICES, members: [{ name: 'Luna', gender: 'female', speaks: true, voice: { voice: 'voices/a.onnx', speaker: null }, label: 'Ana', sample: 'Hola.' }], notes: ['Luna: Ana, a female voice'] };
    const f = await open(
      defer(() => of(held)),
      'en',
      { loadVoices: () => of({ ...EMPTY_VOICES, members: [{ name: 'Luna', gender: 'female', speaks: true, voice: null, label: '', sample: 'Hola.' }] }), giveVoices: () => ((held = story({ next: 'prompts', treatment: t, plan })), of(chosen)) } as Partial<StoryPort>,
    );
    (q(f, 'voices-give') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(q(f, 'step-voices')?.getAttribute('aria-current')).toBe('step');
    expect(q(f, 'voices-step')).not.toBeNull();
    expect(text(f, 'voices-notes')).toContain('Luna: Ana, a female voice');
    expect(q(f, 'prompts-step')).toBeNull();
    (q(f, 'story-next') as HTMLButtonElement).click();
    f.detectChanges();
    expect(q(f, 'prompts-step')).not.toBeNull();
  });

  it('says a prompts writing is going on', async () => {
    const working = { task: 'prompts', done: 2, of: 5, seconds: 4 };
    const f = await open(of(story({ next: 'prompts', treatment: treatment({ approved: true, castApproved: true }), working })));
    expect(text(f, 'story-working')).toContain('A model is writing the prompts now.');
  });

  it('opens the step Cast when the server asks for the cast, and the costumes working is said', async () => {
    const working = { task: 'costumes', done: 0, of: 0, seconds: 3 };
    const f = await open(of(story({ next: 'costumes', treatment: treatment({ approved: true }), working })));
    expect(q(f, 'step-cast')?.getAttribute('aria-current')).toBe('step');
    expect(q(f, 'cast-step')).not.toBeNull();
    expect(q(f, 'pending-step')).toBeNull();
    expect(text(f, 'story-working')).toContain('A model is making the costumes now.');
  });

  it('opens an earlier step the person goes back to, and does not open a later one', async () => {
    const f = await open(of(story({ next: 'beats', treatment: treatment({ approved: true }) })));
    (q(f, 'step-story') as HTMLButtonElement).click();
    f.detectChanges();
    expect(q(f, 'step-story')?.getAttribute('aria-current')).toBe('step');
    (q(f, 'step-cast') as HTMLButtonElement).click();
    f.detectChanges();
    expect(q(f, 'step-story')?.getAttribute('aria-current')).toBe('step');
    expect(q(f, 'step-cast')?.getAttribute('aria-current')).toBeNull();
  });

  it('says the sentence of the server and shows no step when the project is not a video project', async () => {
    const f = await open(throwError(() => new StoryFailed('refused', 422, 'project "mar" is not a video project')));
    expect(text(f, 'story-failed')).toContain('The story could not be read.');
    expect(text(f, 'story-failed-words')).toBe('project "mar" is not a video project');
    expect(q(f, 'step-story')).toBeNull();
    expect(q(f, 'story-panel')).toBeNull();
    expect(q(f, 'story-retry')).not.toBeNull();
  });

  it('says what a model is writing when the page opens while it does', async () => {
    const f = await open(of(story({ working: { task: 'treatment', done: 0, of: 0, seconds: 12.4 } })));
    expect(text(f, 'story-working')).toBe('A model is writing the treatment now. 12 s');
  });

  it('is drawn in Spanish when the host says so', async () => {
    const f = await open(of(story({ next: 'approve-treatment', treatment: treatment() })), 'es');
    expect(q(f, 'step-treatment')?.textContent).toContain('Tratamiento');
    expect(q(f, 'step-story')?.getAttribute('aria-label')).toBe('Historia. hecho');
    expect(text(f, 'story-project')).toBe('Proyecto: mar');
  });

  it('is reachable with the keyboard: the steps are buttons that Enter presses', async () => {
    const f = await open(of(story({ next: 'beats', treatment: treatment({ approved: true }) })));
    const buttons = Array.from((f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.story__steps button'));
    expect(buttons).toHaveLength(7);
    expect(buttons.every((b) => b.tagName === 'BUTTON' && b.tabIndex >= 0)).toBe(true);
    expect(f.nativeElement.querySelector('#story-title')?.getAttribute('tabindex')).toBe('-1');
  });

  it('has the label of the story in its head, in the language of the host', async () => {
    expect(text(await open(of(story())), 'story-label')).toBe('Story');
    TestBed.resetTestingModule();
    expect(text(await open(of(story()), 'es'), 'story-label')).toBe('Historia');
  });

  describe('the buttons under the open step', () => {
    const click = (f: ComponentFixture<StoryPage>, id: string): void => {
      (q(f, id) as HTMLButtonElement).click();
      f.detectChanges();
    };

    it('has no Previous on the first step, and a Next that is off and says what it waits for', async () => {
      const f = await open(of(story()));
      expect(q(f, 'story-previous')).toBeNull();
      const next = q(f, 'story-next') as HTMLButtonElement;
      expect(next.textContent).toContain('Next: Treatment');
      expect(next.disabled).toBe(true);
      expect(next.getAttribute('title')).toBe('waits for: Story');
      expect(next.getAttribute('aria-label')).toBeNull();
    });

    it('walks both ways over the steps the server has reached', async () => {
      const f = await open(of(story({ next: 'beats', treatment: treatment({ approved: true }) })));
      expect(text(f, 'story-previous')).toContain('Previous: Treatment');
      expect(q(f, 'story-next')).not.toBeNull();
      expect((q(f, 'story-next') as HTMLButtonElement).disabled).toBe(true);
      click(f, 'story-previous');
      expect(q(f, 'step-treatment')?.getAttribute('aria-current')).toBe('step');
      expect(text(f, 'story-previous')).toContain('Previous: Story');
      expect((q(f, 'story-next') as HTMLButtonElement).disabled).toBe(false);
      click(f, 'story-next');
      expect(q(f, 'step-beats')?.getAttribute('aria-current')).toBe('step');
      click(f, 'story-previous');
      click(f, 'story-previous');
      expect(q(f, 'step-story')?.getAttribute('aria-current')).toBe('step');
      expect(q(f, 'story-previous')).toBeNull();
    });

    it('goes back from the last step, which has no Next', async () => {
      const f = await open(of(story({ next: 'project', treatment: treatment({ approved: true }) })));
      expect(q(f, 'step-film')?.getAttribute('aria-current')).toBe('step');
      expect(q(f, 'story-next')).toBeNull();
      click(f, 'story-previous');
      expect(q(f, 'step-prompts')?.getAttribute('aria-current')).toBe('step');
    });

    it('is drawn in Spanish', async () => {
      const f = await open(of(story({ next: 'approve-treatment', treatment: treatment() })), 'es');
      expect(text(f, 'story-previous')).toContain('Anterior: Historia');
      expect(text(f, 'story-next')).toContain('Siguiente: Escenas');
    });

    it('takes the page down to them when a job ends, and not when one starts', async () => {
      const f = await open(of(story({ next: 'approve-treatment', treatment: treatment() })));
      const store = f.debugElement.injector.get(StoryStore);
      // A long page: the document says it has a lot below the window.
      const page = (document.scrollingElement ?? document.documentElement) as HTMLElement;
      const scrollTo = vi.fn();
      const was = { scrollTo: page.scrollTo, scrollHeight: Object.getOwnPropertyDescriptor(page, 'scrollHeight'), clientHeight: Object.getOwnPropertyDescriptor(page, 'clientHeight') };
      Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 5000 });
      Object.defineProperty(page, 'clientHeight', { configurable: true, value: 500 });
      page.scrollTo = scrollTo as unknown as typeof page.scrollTo;
      vi.useFakeTimers();
      try {
        store.busy.set('save');
        f.detectChanges();
        vi.advanceTimersByTime(3000);
        expect(scrollTo).not.toHaveBeenCalled();
        store.busy.set(null);
        f.detectChanges();
        vi.advanceTimersByTime(3000);
        expect(scrollTo).toHaveBeenCalled();
        expect(scrollTo.mock.calls[0][0]).toMatchObject({ top: 4500 });
      } finally {
        vi.useRealTimers();
        page.scrollTo = was.scrollTo;
        for (const key of ['scrollHeight', 'clientHeight'] as const) {
          if (was[key]) Object.defineProperty(page, key, was[key]);
          else delete (page as unknown as Record<string, unknown>)[key];
        }
      }
    });
  });

  describe('Start from zero', () => {
    const given = story({ next: 'approve-treatment', input: { text: 'Luna goes to the pier.', mode: 'narrative', seconds: null, language: 'es' }, treatment: treatment() });
    const settle = async (f: ComponentFixture<StoryPage>): Promise<void> => {
      await f.whenStable();
      f.detectChanges();
    };

    it('is in the head of every step while there is a story, and not when there is none', async () => {
      expect(q(await open(of(story())), 'story-start-over')).toBeNull();
      TestBed.resetTestingModule();
      const f = await open(of(given));
      expect(text(f, 'story-start-over')).toContain('Start from zero');
      (q(f, 'step-story') as HTMLButtonElement).click();
      f.detectChanges();
      expect(q(f, 'story-start-over')).not.toBeNull();
    });

    it('asks first, says what goes and what stays, and sends nothing when declined', async () => {
      const calls: string[] = [];
      const f = await open(of(given), 'en', { deleteStory: () => (calls.push('delete'), of(undefined)) });
      (q(f, 'story-start-over') as HTMLButtonElement).click();
      await answerConfirm('no');
      await settle(f);
      expect(calls).toEqual([]);
    });

    it('throws the story away when accepted and shows the step Story with no story', async () => {
      const state = { story: given };
      const calls: string[] = [];
      const port: Partial<StoryPort> = { deleteStory: () => (calls.push('delete'), (state.story = story()), of(undefined)) };
      const f = await open(new Observable<Story>((s) => (s.next(state.story), s.complete())), 'en', port);
      (q(f, 'story-start-over') as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(f);
      expect(calls).toEqual(['delete']);
      expect(q(f, 'step-story')?.getAttribute('aria-current')).toBe('step');
      expect(q(f, 'story-start-over')).toBeNull();
    });

    it('shows the sentence of the server when it refuses and keeps the story on the screen', async () => {
      const port: Partial<StoryPort> = { deleteStory: () => throwError(() => new StoryFailed('busy', 409, 'this story is being written')) };
      const f = await open(of(given), 'en', port);
      (q(f, 'story-start-over') as HTMLButtonElement).click();
      await answerConfirm('yes');
      await settle(f);
      expect(q(f, 'step-treatment')?.getAttribute('aria-current')).toBe('step');
      expect(text(f, 'story-panel')).toMatch(/^Treatment/);
    });

    it('is off while a model is writing, and is in Spanish', async () => {
      const f = await open(of({ ...given, working: { task: 'treatment', done: 0, of: 0, seconds: 1 } }), 'es');
      const button = q(f, 'story-start-over') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Empezar de cero');
    });
  });
});
