import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { answerConfirm, confirmIsOpen } from '@lab/confirm-ui/testing';
import { provideRouter } from '@angular/router';
import { BusyService } from '@lab/busy-ui';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, map, of, throwError } from 'rxjs';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}
/** Waits (up to 4 s) for a thing the in-memory run does by itself. */
async function until(fixture: ComponentFixture<unknown>, done: () => boolean) {
  for (let i = 0; i < 80 && !done(); i++) {
    await wait(50);
    await settle(fixture);
  }
}
const type = async (fixture: ComponentFixture<unknown>, el: HTMLElement, text: string) => {
  const input = el.querySelector('input[type="text"]') as HTMLInputElement;
  input.value = text;
  input.dispatchEvent(new Event('input'));
  await settle(fixture);
};

/** Run asks for the summary first: this presses Run, then Run in the summary, as the person does. */
async function launch(el: HTMLElement, fixture: ComponentFixture<unknown>) {
  q(el, 'render-run')?.click();
  await settle(fixture);
  q(el, 'launch-run')?.click();
  await settle(fixture);
}

/** A song chopped, with its cast approved, and the project `my-clip` made with continuity `cast`. */
async function prepare(port: InMemoryVideoclip) {
  await firstValueFrom(port.chop(SONG, {}));
  await firstValueFrom(port.writeTreatment(SONG, '', {}));
  await firstValueFrom(port.drawReference(SONG, 'Evan'));
  await firstValueFrom(port.drawReference(SONG, 'Mara'));
  await firstValueFrom(port.approveCast(SONG));
  await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x', continuity: 'cast' }, false));
}

async function open(tweak: (port: InMemoryVideoclip) => void = () => undefined, pieceLink = false, runLink = false, keepClosed = false) {
  const port = new InMemoryVideoclip();
  await prepare(port);
  tweak(port);
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'runs/:id', children: [] }]), provideLabForms(), provideVideoclip({ lang: 'en', memory: true, ...(pieceLink ? { pieceLink: (id: string) => ['/pieces', id] } : {}), ...(runLink ? { runLink: (id: string) => ['/runs', id] } : {}) }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  fixture.debugElement.injector.get(VideoclipStore).go('render');
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  await type(fixture, el, 'my-clip');
  q(el, 'render-open')?.click();
  await settle(fixture);
  // The chains of scenes start closed; the tests of what a chained scene shows open them first.
  if (!keepClosed) {
    q(el, 'scenes-open-all')?.click();
    await settle(fixture);
  }
  return { fixture, el, port };
}

describe('RenderStep', () => {
  it('asks for the project until one is named, and says the sound is the song as it is', async () => {
    const port = new InMemoryVideoclip();
    TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
    const fixture = TestBed.createComponent(VideoclipPage);
    for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
    await settle(fixture);
    fixture.debugElement.injector.get(VideoclipStore).go('render');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(q(el, 'render-needs-project')).toBeTruthy();
    expect(q(el, 'render-sound')?.textContent).toContain('the song as it is');
    expect(el.textContent).not.toMatch(/fade in|loudness slider|mix level/i);
  });

  it('shows a scene that goes on from another with no picture of its own, and one that redraws a picture with its thumbnail', async () => {
    const { el } = await open();
    const scenes = all(el, 'scene');
    expect(scenes.length).toBeGreaterThan(2);
    const chained = scenes.find((s) => s.querySelector('[data-testid="scene-goes-on"]'));
    expect(chained?.querySelector('[data-testid="scene-goes-on"]')?.textContent).toMatch(/Goes on from p\d{3}[a-z]/);
    expect(chained?.querySelector('[data-testid="scene-no-picture"]')).toBeTruthy();
    expect(chained?.querySelector('img')).toBeNull();
    const redrawn = scenes.find((s) => s.querySelector('[data-testid="scene-retouch"]'));
    expect(redrawn?.querySelector('[data-testid="scene-retouch"]')?.textContent).toContain('Redrawn from cast-');
    expect(redrawn?.querySelector('img')).toBeTruthy();
  });

  it('offers nothing but the prompt to edit on a chained scene, and saves only that', async () => {
    const { el, fixture, port } = await open();
    const chained = all(el, 'scene').find((s) => s.querySelector('[data-testid="scene-goes-on"]')) as HTMLElement;
    (chained.querySelector('[data-testid="scene-edit"]') as HTMLElement).click();
    await settle(fixture);
    expect(chained.querySelectorAll('textarea')).toHaveLength(1);
    expect(chained.querySelectorAll('input, select')).toHaveLength(0);
    const area = chained.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'A new prompt';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    (chained.querySelector('[data-testid="scene-save"]') as HTMLElement).click();
    await settle(fixture);
    const id = chained.dataset['scene'];
    const after = await firstValueFrom(port.scenes('my-clip'));
    expect(after.scenes.find((s) => s.id === id)).toMatchObject({ prompt: 'A new prompt' });
    expect(after.scenes.find((s) => s.id === id)?.dependsOn).toBeTruthy();
  });

  it('warns before the head of a chain is deleted, and deletes nothing until the person confirms', async () => {
    const { el, fixture, port } = await open();
    const before = (await firstValueFrom(port.scenes('my-clip'))).scenes;
    const head = before.find((s) => before.some((x) => x.dependsOn === s.id)) as { id: string };
    const row = all(el, 'scene').find((s) => s.dataset['scene'] === head.id) as HTMLElement;
    (row.querySelector('[data-testid="scene-remove"]') as HTMLElement).click();
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(document.querySelector('[data-testid="confirm-lost"]')?.textContent).toContain('would lose their start');
    expect((await firstValueFrom(port.scenes('my-clip'))).scenes).toHaveLength(before.length);
    await answerConfirm('no');
    await settle(fixture);
    expect((await firstValueFrom(port.scenes('my-clip'))).scenes).toHaveLength(before.length);
    (row.querySelector('[data-testid="scene-remove"]') as HTMLElement).click();
    await answerConfirm('yes');
    await settle(fixture);
    const after = (await firstValueFrom(port.scenes('my-clip'))).scenes;
    expect(after.find((s) => s.id === head.id)).toBeUndefined();
    expect(after.filter((s) => s.dependsOn === head.id)).toEqual([]);
    expect(after).toHaveLength(before.length - 1);
  });

  it('shows every line of the server\'s refusal when a move breaks a chain', async () => {
    const { el, fixture } = await open();
    const chained = all(el, 'scene').find((s) => s.querySelector('[data-testid="scene-goes-on"]')) as HTMLElement;
    (chained.querySelector('[data-testid="scene-up"]') as HTMLElement).click();
    await settle(fixture);
    // The first chained scene may itself be the head of the next: then it asks first.
    q(el, 'scenes-confirm')?.click();
    await settle(fixture);
    const lines = all(el, 'scenes-refused').flatMap((u) => [...u.querySelectorAll('li')]);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0].textContent).toMatch(/depends_on ".+" must be a scene before this one/);
  });

  it('estimates, runs showing the progress of each scene, and plays the video', async () => {
    const { el, fixture } = await open();
    q(el, 'render-estimate')?.click();
    await settle(fixture);
    expect(q(el, 'render-estimated')?.textContent).toMatch(/About .+, estimated from the server's table/);
    await launch(el, fixture);
    // A render runs in the background with its own progress: it is not a job that veils the page.
    expect(TestBed.inject(BusyService).running()).toBe(0);
    await until(fixture, () => all(el, 'render-scene').length > 0);
    expect(all(el, 'render-scene').length).toBeGreaterThan(0);
    await until(fixture, () => q(el, 'render-video') !== null);
    expect(q(el, 'render-state')?.textContent).toContain('succeeded');
    expect(q(el, 'render-video')).toBeTruthy();
    const download = q(el, 'render-download') as HTMLAnchorElement;
    expect(download.hasAttribute('download')).toBe(true);
    expect(download.getAttribute('href')).toBe(q(el, 'render-video')!.getAttribute('src'));
    expect(all(el, 'render-scene').every((s) => s.dataset['done'] === 'true')).toBe(true);
  });

  it('puts the clips in the piece of the song, and says the server\'s words when they are not made yet', async () => {
    const { el, fixture } = await open();
    q(el, 'render-use')?.click();
    await settle(fixture);
    expect(q(el, 'render-use')).toBeTruthy();
    expect(q(el, 'render-used')).toBeNull();
    await launch(el, fixture);
    await until(fixture, () => q(el, 'render-video') !== null);
    q(el, 'render-use')?.click();
    await settle(fixture);
    expect(q(el, 'render-used')?.textContent).toContain('video track of the piece');
  });

  it('leads back to the piece the clips went into, where the host says where pieces are', async () => {
    const { el, fixture } = await open(() => undefined, true);
    await launch(el, fixture);
    await until(fixture, () => q(el, 'render-video') !== null);
    expect(q(el, 'render-open-piece')).toBeNull();
    q(el, 'render-use')?.click();
    await settle(fixture);
    expect(q(el, 'render-open-piece')?.getAttribute('href')).toBe('/pieces/demo-piece');
  });

  it('shows the size of the cache, frees it after a confirmation and shows what is left', async () => {
    const { el, fixture } = await open();
    expect(q(el, 'render-cache')?.textContent).toContain('480 MB');
    q(el, 'render-free')?.click();
    await settle(fixture);
    expect(q(el, 'render-free-confirm')?.textContent).toContain('empties the whole cache');
    expect(q(el, 'render-freed')).toBeNull();
    q(el, 'render-free-yes')?.click();
    await settle(fixture);
    expect(q(el, 'render-freed')?.textContent).toContain('480 MB freed; 0 B left');
    expect(q(el, 'render-cache')?.textContent).toContain('0 B');
  });

  it('frees the cache of every project after a confirmation and names the ones left alone', async () => {
    const { el, fixture } = await open((p) => {
      p.freeAllCache = () => of({ freedBytes: 900_000_000, projects: [{ id: 'my-clip', freedBytes: 900_000_000 }], skipped: [{ id: 'other-one', reason: 'the project has a run active or queued' }] });
    });
    q(el, 'render-free-all')?.click();
    await settle(fixture);
    expect(q(el, 'render-free-confirm')?.textContent).toContain('every project');
    q(el, 'render-free-yes')?.click();
    await settle(fixture);
    expect(q(el, 'render-freed-all')?.textContent).toContain('900 MB freed from 1 project');
    expect(q(el, 'render-skipped')?.textContent).toContain('other-one');
  });

  it('says the project has a run when the server answers 409', async () => {
    const { el, fixture } = await open((p) => {
      p.freeCache = () => throwError(() => new VideoclipFailed('busy', 409, 'the project has a run active or queued'));
    });
    q(el, 'render-free')?.click();
    await settle(fixture);
    q(el, 'render-free-yes')?.click();
    await settle(fixture);
    expect(q(el, 'render-has-run')?.textContent).toContain('The project has a run.');
  });
});

describe('RenderStep with key frames', () => {
  const keyframes = (port: InMemoryVideoclip) => void port.project(SONG, { id: 'my-clip', yaml: 'x', continuity: 'keyframes' }, false).subscribe();

  const ideogram = (port: InMemoryVideoclip) => void port.project(SONG, { id: 'my-clip', yaml: 'x', continuity: 'cast', retouchEngine: 'ideogram' }, false).subscribe();

  describe('a project that retouches with Ideogram', () => {
    const redrawnRow = (el: HTMLElement) => all(el, 'scene').find((s) => s.querySelector('[data-testid="scene-retouch"]')) as HTMLElement;
    const edit = async (fixture: ComponentFixture<unknown>, row: HTMLElement) => {
      (row.querySelector('[data-testid="scene-edit"]') as HTMLElement).click();
      await settle(fixture);
    };

    it('offers up to three more pictures with the reminder, saves them as retouch_refs and keeps them when the prompt changes', async () => {
      const { el, fixture, port } = await open(ideogram);
      const row = redrawnRow(el);
      await edit(fixture, row);
      expect(q(row, 'scene-refs')).toBeTruthy();
      expect(q(row, 'scene-refs-note')?.textContent).toContain('by the position of their picture');
      const boxes = [...row.querySelectorAll('[data-testid="scene-refs"] input[type="checkbox"]')] as HTMLInputElement[];
      // the cast has two members and the scene already redraws one of them: one picture is left to add
      expect(boxes).toHaveLength(1);
      boxes[0].click();
      await settle(fixture);
      (row.querySelector('[data-testid="scene-save"]') as HTMLElement).click();
      await settle(fixture);
      const id = row.dataset['scene'] as string;
      const refs = (await firstValueFrom(port.scenes('my-clip'))).scenes.find((x) => x.id === id)?.retouchRefs;
      expect(refs).toHaveLength(1);
      expect(refs?.[0]).toMatch(/^cast-/);
      // edit the prompt again without touching the picker: it stays
      const again = redrawnRow(el);
      await edit(fixture, again);
      const area = again.querySelector('textarea') as HTMLTextAreaElement;
      area.value = 'Another prompt';
      area.dispatchEvent(new Event('input'));
      await settle(fixture);
      (again.querySelector('[data-testid="scene-save"]') as HTMLElement).click();
      await settle(fixture);
      expect((await firstValueFrom(port.scenes('my-clip'))).scenes.find((x) => x.id === id)).toMatchObject({ prompt: 'Another prompt', retouchRefs: refs });
    });

    it('offers no picker on a scene that goes on from another', async () => {
      const { el, fixture } = await open((port) => void port.project(SONG, { id: 'my-clip', yaml: 'x', continuity: 'continuous', chainClips: 20, retouchEngine: 'ideogram' }, false).subscribe());
      const chained = all(el, 'scene').find((s) => s.querySelector('[data-testid="scene-goes-on"]')) as HTMLElement;
      await edit(fixture, chained);
      expect(q(chained, 'scene-refs')).toBeNull();
    });
  });

  it('offers no picker when the project does not retouch with Ideogram', async () => {
    const { el, fixture } = await open();
    const row = all(el, 'scene').find((s) => s.querySelector('[data-testid="scene-retouch"]')) as HTMLElement;
    (row.querySelector('[data-testid="scene-edit"]') as HTMLElement).click();
    await settle(fixture);
    expect(q(row, 'scene-refs')).toBeNull();
  });

  it('shows where a clip ends, and no scene goes on from another', async () => {
    const { el } = await open(keyframes);
    const scenes = all(el, 'scene');
    expect(scenes.length).toBeGreaterThan(2);
    expect(scenes.some((s) => s.querySelector('[data-testid="scene-goes-on"]'))).toBe(false);
    const ending = scenes.find((s) => s.querySelector('[data-testid="scene-ends-on"]'));
    expect(ending?.querySelector('[data-testid="scene-ends-on"]')?.textContent).toMatch(/Ends on p\d{3}[a-z]/);
  });

  it('keeps end_from when a prompt is saved, and warns before a scene another ends on is deleted', async () => {
    const { el, fixture, port } = await open(keyframes);
    const before = (await firstValueFrom(port.scenes('my-clip'))).scenes;
    const first = before.find((s) => s.endFrom) as { id: string; endFrom: string };
    const row = all(el, 'scene').find((s) => s.dataset['scene'] === first.id) as HTMLElement;
    (row.querySelector('[data-testid="scene-edit"]') as HTMLElement).click();
    await settle(fixture);
    const area = row.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'Another prompt';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    (row.querySelector('[data-testid="scene-save"]') as HTMLElement).click();
    await settle(fixture);
    expect((await firstValueFrom(port.scenes('my-clip'))).scenes.find((s) => s.id === first.id)).toMatchObject({ prompt: 'Another prompt', endFrom: first.endFrom });
    const target = all(el, 'scene').find((s) => s.dataset['scene'] === first.endFrom) as HTMLElement;
    (target.querySelector('[data-testid="scene-remove"]') as HTMLElement).click();
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(document.querySelector('[data-testid="confirm-lost"]')?.textContent).toContain(first.id);
    expect(document.querySelector('[data-testid="confirm-lost"]')?.textContent).toContain('would end on nothing');
    expect((await firstValueFrom(port.scenes('my-clip'))).scenes).toHaveLength(before.length);
    await answerConfirm('yes');
    await settle(fixture);
    const after = (await firstValueFrom(port.scenes('my-clip'))).scenes;
    expect(after.find((s) => s.id === first.endFrom)).toBeUndefined();
    expect(after.find((s) => s.id === first.id)?.endFrom).toBeUndefined();
  });

  it('shows the lines of the server when an end_from breaks a rule', async () => {
    const { el, fixture, port } = await open(keyframes);
    const before = (await firstValueFrom(port.scenes('my-clip'))).scenes;
    const first = before.find((s) => s.endFrom) as { id: string; endFrom: string };
    const row = all(el, 'scene').find((s) => s.dataset['scene'] === first.endFrom) as HTMLElement;
    // Moving the target before the clip that ends on it breaks "a scene after this one".
    const up = row.querySelector('[data-testid="scene-up"]') as HTMLElement;
    up.click();
    await settle(fixture);
    q(el, 'scenes-confirm')?.click();
    await settle(fixture);
    const lines = all(el, 'scenes-refused').flatMap((u) => [...u.querySelectorAll('li')]);
    expect(lines.some((l) => /end_from/.test(l.textContent ?? ''))).toBe(true);
  });

  describe('the card sharing', () => {
    const choosePlan = async (el: HTMLElement, fixture: ComponentFixture<unknown>, value: string) => {
      const s = q(el, 'render-plan-select') as HTMLSelectElement;
      s.value = value;
      s.dispatchEvent(new Event('change'));
      await settle(fixture);
    };

    it('shows the plan the server would apply: the mode, the reason, and what each card does', async () => {
      const { el, fixture } = await open();
      await until(fixture, () => !!q(el, 'render-plan'));
      expect(q(el, 'render-plan-mode')?.textContent).toBe('Pictures and videos apart');
      expect(q(el, 'render-plan-reason')?.textContent).toContain('fastest card');
      const cards = all(el, 'render-plan-card');
      expect(cards.map((c) => c.getAttribute('data-role'))).toEqual(['draws', 'animates']);
      expect(cards[1].textContent).toContain('15.5 GB free of 16 GB');
      expect(cards[0].textContent).toContain('×1.34');
      expect(q(el, 'render-plan-override')).toBeNull();
    });

    it('asks again with the mode when it changes, and says what that mode would give', async () => {
      const asked: string[] = [];
      const { el, fixture } = await open((p) => {
        const read = p.gpuPlan.bind(p);
        p.gpuPlan = (project, plan) => {
          asked.push(plan ?? '');
          return read(project, plan);
        };
      });
      await until(fixture, () => asked.length > 0);
      await choosePlan(el, fixture, 'single');
      await until(fixture, () => q(el, 'render-plan-mode')?.textContent === 'One card');
      expect(asked.at(-1)).toBe('single');
      expect(all(el, 'render-plan-card').map((c) => c.getAttribute('data-role'))).toEqual(['takes', 'out']);
      q(el, 'render-plan-refresh')?.click();
      await settle(fixture);
      expect(asked.length).toBeGreaterThanOrEqual(3);
    });

    it('sends the mode with the run, and the cards next to it, and nothing when it is Automatic', async () => {
      const sent: { gpu?: string; plan?: string }[] = [];
      const tweak = (p: InMemoryVideoclip) => {
        const start = p.startRun.bind(p);
        p.startRun = (project, gpu, plan) => {
          sent.push({ gpu, plan });
          return start(project, gpu, plan);
        };
      };
      const first = await open(tweak);
      await launch(first.el, first.fixture);
      await until(first.fixture, () => sent.length > 0);
      expect(sent[0]).toEqual({ gpu: undefined, plan: '' });
      TestBed.resetTestingModule();
      const second = await open(tweak);
      await choosePlan(second.el, second.fixture, 'phase');
      await launch(second.el, second.fixture);
      await until(second.fixture, () => sent.length > 1);
      expect(sent[1]).toEqual({ gpu: undefined, plan: 'phase' });
      TestBed.resetTestingModule();
      const third = await open(tweak);
      await choosePlan(third.el, third.fixture, 'scene');
      const cards = q(third.el, 'render-gpu') as HTMLSelectElement;
      cards.value = 'all';
      cards.dispatchEvent(new Event('change'));
      await settle(third.fixture);
      expect(q(third.el, 'render-plan-override')).toBeTruthy();
      await launch(third.el, third.fixture);
      await until(third.fixture, () => sent.length > 2);
      expect(sent[2]).toEqual({ gpu: '0,1', plan: 'scene' });
    });

    it('marks a card another run holds and shows each warning', async () => {
      const { el, fixture } = await open((p) => {
        p.gpuPlan = () =>
          of({
            mode: 'single' as const,
            cards: ['0'],
            animate: [],
            reason: 'Card 1 is held by another run.',
            warnings: ['first warning', 'second warning'],
            gpu: '0',
            cardStates: [
              { index: 0, totalVramMb: 12282, freeVramMb: 11000, busy: false },
              { index: 1, totalVramMb: 16311, freeVramMb: 3000, busy: true },
            ],
          });
      });
      await until(fixture, () => !!q(el, 'render-plan'));
      const cards = all(el, 'render-plan-card');
      expect(cards[1].getAttribute('data-busy')).toBe('true');
      expect(cards[1].getAttribute('data-role')).toBe('out');
      expect(cards[1].textContent).toContain('Held by another run');
      expect(all(el, 'render-plan-warning').map((w) => w.textContent?.trim())).toEqual(['first warning', 'second warning']);
    });

    it('leaves the plan out when the server cannot say, and still runs', async () => {
      const { el, fixture } = await open((p) => {
        p.gpuPlan = () => of(null);
      });
      await settle(fixture);
      expect(q(el, 'render-plan')).toBeNull();
      expect(q(el, 'render-plan-select')).toBeTruthy();
      expect((q(el, 'render-run') as HTMLButtonElement).disabled).toBe(false);
    });

    it('does not offer the sharing on a machine with one card, and still shows the plan', async () => {
      const { el, fixture } = await open((p) => {
        p.gpus = () => of([{ index: 0, name: 'NVIDIA GeForce RTX 4070', totalVramMb: 12282, freeVramMb: 11640 }]);
      });
      await until(fixture, () => !!q(el, 'render-plan'));
      expect(q(el, 'render-plan-select')).toBeNull();
      expect(q(el, 'render-plan')).toBeTruthy();
    });

    it('disables the choice while a run goes', async () => {
      const { el, fixture } = await open();
      await launch(el, fixture);
      await settle(fixture);
      expect((q(el, 'render-plan-select') as HTMLSelectElement).disabled).toBe(true);
    });
  });

  it('lets the run use the card the person chooses, or all of them, and says what each one has', async () => {
    const sent: (string | undefined)[] = [];
    const { el, fixture } = await open((p) => {
      const start = p.startRun.bind(p);
      p.startRun = (project, gpu) => {
        sent.push(gpu);
        return start(project, gpu);
      };
    });
    const select = q(el, 'render-gpu') as HTMLSelectElement;
    const labels = [...select.options].map((o) => o.textContent?.trim() ?? '');
    expect(labels[0]).toContain('Automatic');
    expect(labels[1]).toContain('All 2 cards');
    expect(labels.join(' | ')).toContain('RTX 4070 · 12 GB (11.4 GB free)');
    await launch(el, fixture);
    await until(fixture, () => sent.length > 0);
    expect(sent[0]).toBeUndefined();
    TestBed.resetTestingModule();
    const again = await open((p) => {
      const start = p.startRun.bind(p);
      p.startRun = (project, gpu) => {
        sent.push(gpu);
        return start(project, gpu);
      };
    });
    const choose = (value: string) => {
      const s = q(again.el, 'render-gpu') as HTMLSelectElement;
      s.value = value;
      s.dispatchEvent(new Event('change'));
    };
    choose('all');
    await settle(again.fixture);
    await launch(again.el, again.fixture);
    await until(again.fixture, () => sent.length > 1);
    expect(sent.at(-1)).toBe('0,1');
  });

  describe('the summary before the run', () => {
    const watchStarts = (port: InMemoryVideoclip) => {
      const sent: (string | undefined)[] = [];
      const start = port.startRun.bind(port);
      port.startRun = (project, gpu, plan) => {
        sent.push(gpu);
        return start(project, gpu, plan);
      };
      return sent;
    };

    it('opens when Run is pressed and starts nothing until Run is pressed in it', async () => {
      let sent: (string | undefined)[] = [];
      const { el, fixture } = await open((p) => (sent = watchStarts(p)));
      q(el, 'render-run')?.click();
      await settle(fixture);
      expect(q(el, 'launch-summary')).toBeTruthy();
      await wait(100);
      await settle(fixture);
      expect(sent).toEqual([]);
      expect(q(el, 'render-state')).toBeNull();
    });

    it('says what the project is, and asks for the estimate itself when the step had none', async () => {
      const { el, fixture } = await open();
      expect(q(el, 'render-estimated')).toBeNull();
      q(el, 'render-run')?.click();
      await settle(fixture);
      await until(fixture, () => q(el, 'render-estimated') !== null);
      expect(q(el, 'launch-scenes')?.textContent).toContain('scenes');
      // The project was made on the port, not by the Project step of this page: the continuity is read from the scenes, in coarse words.
      expect(q(el, 'launch-continuity')?.textContent).toBe('Continuity, as the scenes show it: with cast pictures.');
      expect(q(el, 'launch-estimate')?.textContent).toMatch(/About .+, estimated from the server's table/);
    });

    it('Cancel closes it and starts no run, and the step is as it was', async () => {
      const { el, fixture } = await open();
      q(el, 'render-run')?.click();
      await settle(fixture);
      q(el, 'launch-cancel')?.click();
      await settle(fixture);
      expect(q(el, 'launch-summary')).toBeNull();
      await wait(100);
      expect(q(el, 'render-state')).toBeNull();
      expect((q(el, 'render-run') as HTMLButtonElement).disabled).toBe(false);
    });

    it('Run in it starts exactly one run, with the cards chosen', async () => {
      let sent: (string | undefined)[] = [];
      const { el, fixture } = await open((p) => (sent = watchStarts(p)));
      const select = q(el, 'render-gpu') as HTMLSelectElement;
      select.value = 'all';
      select.dispatchEvent(new Event('change'));
      await settle(fixture);
      q(el, 'render-run')?.click();
      await settle(fixture);
      expect(q(el, 'launch-cards')?.textContent).toContain('Cards chosen by you');
      expect(sent).toEqual([]);
      q(el, 'launch-run')?.click();
      await until(fixture, () => sent.length > 0);
      await settle(fixture);
      expect(sent).toEqual(['0,1']);
      expect(q(el, 'launch-summary')).toBeNull();
    });

    it('goes to the Prompts step on the first piece that needs a look, without starting a run', async () => {
      let sent: (string | undefined)[] = [];
      const { el, fixture } = await open((p) => (sent = watchStarts(p)));
      const store = fixture.debugElement.injector.get(VideoclipStore);
      store.clip.update((c) => ({ ...c, direction: { ...c.direction, reviewPieces: [2], review: 1 } }));
      await settle(fixture);
      q(el, 'render-run')?.click();
      await settle(fixture);
      const row = all(el, 'launch-check').find((r) => r.dataset['kind'] === 'review');
      expect(row?.textContent).toContain('Piece 2 needs a look in Prompts');
      (row?.querySelector('[data-testid="launch-goto"]') as HTMLElement).click();
      await settle(fixture);
      expect(store.step()).toBe('prompts');
      expect(q(el, 'launch-summary')).toBeNull();
      // The Prompts step took the piece when it was drawn.
      expect(store.focusPiece()).toBeNull();
      expect(sent).toEqual([]);
    });
  });

  it('goes to the run when it is launched, if the host says where it is, and keeps a link to it', async () => {
    const { el, fixture } = await open(() => undefined, false, true);
    await launch(el, fixture);
    await until(fixture, () => q(el, 'render-open-run') !== null);
    expect(q(el, 'render-open-run')?.getAttribute('href')).toMatch(/\/runs\/run-\d+$/);
  });

  it('asks the assistant to let go of its models and says which', async () => {
    const { el, fixture } = await open();
    q(el, 'render-free-assistant')?.click();
    await settle(fixture);
    expect(q(el, 'render-assistant-freed')?.textContent).toContain('Freed: qwen3:8b');
  });

  it('shows the scenes that go on from another folded under the one that has a picture, opens each chain from its arrow or all together, and the run block comes before the scenes', async () => {
    const { el, fixture } = await open(() => undefined, false, false, true);
    const heads = all(el, 'scene');
    expect(heads.every((s) => s.querySelector('[data-testid="scene-goes-on"]') === null)).toBe(true);
    const fold = heads.map((s) => s.querySelector('[data-testid="scene-fold"]')).find((f) => f) as HTMLElement;
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('[data-testid="scene-kids"]')?.textContent).toMatch(/\d+ scenes? go(es)? on from it/);
    const before = all(el, 'scene').length;
    fold.click();
    await settle(fixture);
    expect(all(el, 'scene').length).toBeGreaterThan(before);
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    q(el, 'scenes-close-all')?.click();
    await settle(fixture);
    expect(all(el, 'scene').length).toBe(before);
    // Time, the clips in a piece and the cache come first; the scenes, which are many, last.
    const run = q(el, 'render-run')!;
    const scenes = q(el, 'scenes-view')!;
    expect(run.compareDocumentPosition(scenes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the lyrics on a videoclip that exists: the general mode and the pieces that differ, and says what the next run does', async () => {
    const sent: { lyrics: string; pieces: Record<number, string> | undefined }[] = [];
    const { el, fixture } = await open((p) => {
      const set = p.setLyrics.bind(p);
      p.setLyrics = (project, lyrics, pieces) => {
        sent.push({ lyrics, pieces: pieces as Record<number, string> | undefined });
        return set(project, lyrics, pieces);
      };
    });
    const mode = q(el, 'render-lyrics-mode') as HTMLSelectElement;
    mode.value = 'subtitle';
    mode.dispatchEvent(new Event('change'));
    const first = el.querySelector('[data-testid="render-lyrics-piece"][data-piece="1"]') as HTMLSelectElement;
    first.value = 'karaoke';
    first.dispatchEvent(new Event('change'));
    await settle(fixture);
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    expect(sent).toEqual([{ lyrics: 'subtitle', pieces: { 1: 'karaoke' } }]);
    expect(q(el, 'render-lyrics-done')?.textContent).toContain('not in the video until you launch it');
    // The project has no lyrics, so there is nothing to take away: «No lyrics» with no piece named leaves the button off.
    mode.value = 'none';
    mode.dispatchEvent(new Event('change'));
    first.value = '';
    first.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect((q(el, 'render-lyrics-apply') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'render-lyrics-now')?.textContent).toContain('has no lyrics');
  });

  it('shows the refusal of the server when the project does not come from a chop', async () => {
    const { el, fixture } = await open((p) => {
      p.setLyrics = () => throwError(() => new VideoclipFailed('refused', 422, 'the project my-clip has no song_source'));
    });
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    expect(q(el, 'render-lyrics-failure')?.textContent).toContain('no song_source');
    expect(q(el, 'render-lyrics-done')).toBeNull();
  });

  it('says in the lyrics card that the song has no chop when the words are asked from it, and works the source out from the cut: the project when the cut has no words or is gone, the cut when it has them', async () => {
    const sent: (string | undefined)[] = [];
    const { el, fixture, port } = await open((p) => {
      const set = p.setLyrics.bind(p);
      p.setLyrics = (project, lyrics, pieces, from) => {
        sent.push(from);
        return set(project, lyrics, pieces, from);
      };
    });
    const from = () => (q(el, 'render-lyrics-from') as HTMLSelectElement).value;
    // The cut has its lines: the words come from it.
    expect(from()).toBe('chop');
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    expect(sent.at(-1)).toBe('chop');
    // The song is started from zero: no cut, so the project's own pieces are the way, and nothing is said about the chop.
    await firstValueFrom(port.deleteChop(SONG));
    fixture.debugElement.injector.get(VideoclipStore).reload();
    await settle(fixture);
    await wait(50);
    await settle(fixture);
    expect(from()).toBe('project');
    expect(q(el, 'render-lyrics-nochop')).toBeNull();
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    expect(sent.at(-1)).toBe('project');
    // Asking the cut anyway says it is not there.
    const select = q(el, 'render-lyrics-from') as HTMLSelectElement;
    select.value = 'chop';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(q(el, 'render-lyrics-nochop')?.textContent).toContain('no chop now');
  });

  it('says the cut has no words when no piece has a line, and does not say the lyrics were taken away when karaoke was asked and none was drawn', async () => {
    const { el, fixture } = await open((p) => {
      p.setLyrics = () => of({ lyricsFile: false, pieces: [{ n: 1, lyrics: 'none' }], warnings: [] });
      // A cut whose pieces have no lines: the words of the song were not heard.
      const load = p.load.bind(p);
      p.load = (song) => load(song).pipe(map((clip) => ({ ...clip, chop: clip.chop && { ...clip.chop, pieces: clip.chop.pieces.map((x) => ({ ...x, lines: [] })) } })));
    });
    expect(q(el, 'render-lyrics-nowords')?.textContent).toContain('may not have been heard');
    const mode = q(el, 'render-lyrics-mode') as HTMLSelectElement;
    mode.value = 'karaoke';
    mode.dispatchEvent(new Event('change'));
    await settle(fixture);
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    expect(q(el, 'render-lyrics-done')?.textContent).toContain('no piece of this cut has lines');
    expect(q(el, 'render-lyrics-done')?.textContent).not.toContain('no subtitles now');
  });

  it('hears the words of the song from the lyrics card, without cutting it again, and says so', async () => {
    const heard: unknown[] = [];
    const { el, fixture } = await open((p) => {
      p.hearWords = (song) => {
        heard.push(song);
        return of({ piece: 'piece-1', source: 'heard' as const });
      };
    });
    expect(q(el, 'render-lyrics-heard')).toBeNull();
    q(el, 'render-lyrics-hear')?.click();
    await settle(fixture);
    expect(heard.length).toBe(1);
    expect(q(el, 'render-lyrics-heard')?.textContent).toContain('The words were heard');
  });

  it('says the project has lyrics when its config has the subtitles block, and then «No lyrics» takes them away', async () => {
    const sent: string[] = [];
    const { el, fixture } = await open((p) => {
      const scenes = p.scenes.bind(p);
      p.scenes = (project) => scenes(project).pipe(map((r) => ({ ...r, yaml: `${r.yaml}\nsubtitles:\n  file: sources/lyrics.ass\n` })));
      const set = p.setLyrics.bind(p);
      p.setLyrics = (project, lyrics, pieces, from) => {
        sent.push(lyrics);
        return set(project, lyrics, pieces, from);
      };
    });
    expect(q(el, 'render-lyrics-now')?.textContent).toContain('has lyrics');
    const mode = q(el, 'render-lyrics-mode') as HTMLSelectElement;
    // It starts on Karaoke: what the person comes to do is put lyrics, not take them away.
    expect(mode.value).toBe('karaoke');
    mode.value = 'none';
    mode.dispatchEvent(new Event('change'));
    await settle(fixture);
    const apply = q(el, 'render-lyrics-apply') as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    expect(apply.textContent).toContain('Take the lyrics away');
    apply.click();
    await settle(fixture);
    expect(sent).toEqual(['none']);
  });

  it('hears the words first, once, when the server says none were heard, and then puts the lyrics', async () => {
    const calls: string[] = [];
    const { el, fixture } = await open((p) => {
      let heard = false;
      p.hearWords = () => {
        calls.push('hear');
        heard = true;
        return of({ piece: 'piece-1', made: true });
      };
      p.setLyrics = (_project, lyrics) => {
        calls.push(`lyrics:${lyrics}`);
        return heard ? of({ lyricsFile: true, pieces: [{ n: 1, lyrics: 'karaoke' as const }], warnings: [] }) : throwError(() => new VideoclipFailed('refused', 422, 'no words were heard in the song lluvia/t/0: hear them first'));
      };
    });
    const from = q(el, 'render-lyrics-from') as HTMLSelectElement;
    from.value = 'project';
    from.dispatchEvent(new Event('change'));
    await settle(fixture);
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    await wait(30);
    await settle(fixture);
    expect(calls).toEqual(['lyrics:karaoke', 'hear', 'lyrics:karaoke']);
    expect(q(el, 'render-lyrics-done')?.textContent).toContain('not in the video until you launch it');
    expect(q(el, 'render-lyrics-failure')).toBeNull();
  });

  it('tells a person who does not know how it works what to do, in three steps, keeps the technical options in Advanced, and offers to launch right after applying', async () => {
    let started = 0;
    const { el, fixture } = await open((p) => {
      const start = p.startRun.bind(p);
      p.startRun = (project, gpu) => {
        started++;
        return start(project, gpu);
      };
    });
    const steps = [...(q(el, 'render-lyrics-steps')?.querySelectorAll('li') ?? [])].map((li) => li.textContent?.trim() ?? '');
    expect(steps.length).toBe(3);
    expect(steps[1]).toContain('Apply the lyrics');
    expect(steps[2]).toContain('Launch the project');
    // The source of the words, a mode for one piece and hearing the words are inside Advanced, closed.
    const advanced = q(el, 'render-lyrics-advanced') as HTMLDetailsElement;
    expect(advanced.open).toBe(false);
    for (const id of ['render-lyrics-from', 'render-lyrics-hear']) expect(advanced.contains(q(el, id))).toBe(true);
    // The options say what each one looks like.
    expect([...(q(el, 'render-lyrics-mode') as HTMLSelectElement).options].map((o) => o.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('line by line'), expect.stringContaining('light up')]));
    expect(q(el, 'render-lyrics-launch')).toBeNull();
    q(el, 'render-lyrics-apply')?.click();
    await settle(fixture);
    q(el, 'render-lyrics-launch')?.click();
    await settle(fixture);
    expect(started).toBe(1);
  });
});

