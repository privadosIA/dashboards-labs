import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { answerConfirm, confirmIsOpen } from '@lab/confirm-ui/testing';
import { provideRouter } from '@angular/router';
import { BusyService } from '@lab/busy-ui';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, of, throwError } from 'rxjs';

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

/** A song chopped, with its cast approved, and the project `my-clip` made with continuity `cast`. */
async function prepare(port: InMemoryVideoclip) {
  await firstValueFrom(port.chop(SONG, {}));
  await firstValueFrom(port.writeTreatment(SONG, '', {}));
  await firstValueFrom(port.drawReference(SONG, 'Evan'));
  await firstValueFrom(port.drawReference(SONG, 'Mara'));
  await firstValueFrom(port.approveCast(SONG));
  await firstValueFrom(port.project(SONG, { id: 'my-clip', yaml: 'x', continuity: 'cast' }, false));
}

async function open(tweak: (port: InMemoryVideoclip) => void = () => undefined, pieceLink = false) {
  const port = new InMemoryVideoclip();
  await prepare(port);
  tweak(port);
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideLabForms(), provideVideoclip({ lang: 'en', memory: true, ...(pieceLink ? { pieceLink: (id: string) => ['/pieces', id] } : {}) }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  fixture.debugElement.injector.get(VideoclipStore).go('render');
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  await type(fixture, el, 'my-clip');
  q(el, 'render-open')?.click();
  await settle(fixture);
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
    q(el, 'render-run')?.click();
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
    q(el, 'render-run')?.click();
    await until(fixture, () => q(el, 'render-video') !== null);
    q(el, 'render-use')?.click();
    await settle(fixture);
    expect(q(el, 'render-used')?.textContent).toContain('video track of the piece');
  });

  it('leads back to the piece the clips went into, where the host says where pieces are', async () => {
    const { el, fixture } = await open(() => undefined, true);
    q(el, 'render-run')?.click();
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
});

