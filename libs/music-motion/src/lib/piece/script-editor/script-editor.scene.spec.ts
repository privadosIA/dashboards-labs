import { signal } from '@angular/core';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AnimationFailure, type AnimationPort, type Catalog, type PieceDetail, type Script } from '@lab/animation-core';
import { BLENDER_AVAILABLE, BLENDER_SCENE_OPTIONS } from '@lab/blender-scene-kit';
import { provideLabForms } from '@lab/forms-kit';
import { provideMotionParts } from '@lab/motion-parts';
import { of, throwError } from 'rxjs';

import { CATALOG } from '../../animation/fixtures';
import { serverDetail } from '../../animation/server.fixture';
import { toDetail } from '../../animation/server-mapping';
import { ANIMATION } from '../../animation/tokens';
import { MUSIC_MOTION_OPTIONS } from '../../core/options';
import { stubStorage } from '../../../testing/memory-storage';
import { ScriptEditor } from './script-editor';

/** Whether the machine has Blender: set before create() and back on after each test. */
const blenderReady = signal(true);
afterEach(() => blenderReady.set(true));

const DESCRIPTION = { version: 1, camera: { lens: 50 } };
const WITH_SCENES: Catalog = { ...CATALOG, features: [...(CATALOG.features ?? []), 'blender-motion'] };
const script = (second: object = { id: 'p2', start: 10, end: 20, section: 'chorus', part: 'counter', params: { to: 100 } }): Script => ({
  version: 1,
  pieces: [{ id: 'p1', start: 0, end: 10, section: 'verse', part: 'toggle', params: { label: 'allow', on: true } }, second as never],
});
const scenePiece = { id: 'p2', start: 10, end: 20, section: 'chorus', blender: { description: DESCRIPTION } };
const detail = (s: Script): PieceDetail => ({ ...toDetail(serverDetail()), script: s });

const settle = async (fixture: ComponentFixture<unknown>) => {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
  }
  fixture.detectChanges();
};

async function create(piece: PieceDetail, options: { catalog?: Catalog; port?: Partial<AnimationPort>; lang?: 'es' | 'en' } = {}) {
  stubStorage();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:frame'), revokeObjectURL: vi.fn() }));
  const lang = options.lang ?? 'en';
  const save = vi.fn((_id: string, _s: Script) => of(piece));
  const frames: unknown[] = [];
  const writes: unknown[] = [];
  const port = {
    saveScript: save,
    writeScenePiece: (id: string, p: string, input: unknown) => (writes.push([id, p, input]), of({ description: { version: 1, camera: { lens: 40 } }, provider: 'ollama', model: 'gemma', attempts: 1 })),
    sceneFrame: (id: string, p: string, input: unknown) => (frames.push([id, p, input]), of(new Blob(['png'], { type: 'image/png' }))),
    ...options.port,
  } as unknown as AnimationPort;
  TestBed.configureTestingModule({ providers: [{ provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, { provide: BLENDER_SCENE_OPTIONS, useValue: { lang } }, { provide: BLENDER_AVAILABLE, useValue: blenderReady }, provideLabForms({ lang }), provideMotionParts({ lang }), { provide: ANIMATION, useValue: port }] });
  const fixture = TestBed.createComponent(ScriptEditor);
  fixture.componentRef.setInput('piece', piece);
  fixture.componentRef.setInput('catalog', options.catalog ?? WITH_SCENES);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, save, frames, writes };
}

const row = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
const q = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const sentScript = (save: ReturnType<typeof vi.fn>): Script => save.mock.calls.at(-1)![1] as Script;

async function choose(fixture: ComponentFixture<unknown>, host: HTMLElement, option: string): Promise<void> {
  host.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
  await settle(fixture);
  const found = [...document.querySelectorAll<HTMLElement>('mat-option')].find((o) => o.textContent?.trim() === option);
  if (!found) throw new Error(`no option "${option}": ${[...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim()).join(', ')}`);
  found.click();
  await settle(fixture);
}

describe('ScriptEditor with a 3D piece', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  it('shows a 3D piece as the scene block with its description and a frame, and none of the fields of a part', async () => {
    const { el, frames } = await create(detail(script(scenePiece)));
    const r = row(el, 'p2');
    expect((q(r, 'blender-source') as HTMLTextAreaElement).value).toBe(JSON.stringify(DESCRIPTION, null, 2));
    expect(q(r, 'blender-seconds')).toBeNull(); // the length is the piece's
    expect(r.querySelector('[data-testid^="params-"]')).toBeNull();
    expect(r.querySelector('[data-testid="add-extra"]')).toBeNull();
    expect(r.querySelector('mat-radio-group')).toBeNull(); // no mode of its own
    expect(q(r, 'scene-badge')?.textContent?.trim()).toBe('3D');
    expect(q(row(el, 'p1'), 'scene-badge')).toBeNull();
    expect(row(el, 'p1').querySelector('mat-radio-group')).not.toBeNull();
    expect(frames).toEqual([[detail(script(scenePiece)).id, 'p2', { description: DESCRIPTION, t: 0 }]]);
  });

  it('turns a part piece into a 3D scene from the part choice and sends it with the script, with no part', async () => {
    const { fixture, el, save, frames } = await create(detail(script()));
    expect(q(row(el, 'p2'), 'blender-write')).toBeNull();
    await choose(fixture, row(el, 'p2').querySelector<HTMLElement>('mat-select')!, '3D scene (Blender)');
    expect(q(row(el, 'p2'), 'blender-write')).not.toBeNull();
    expect(row(el, 'p2').querySelector('[data-testid^="params-"]')).toBeNull();
    // it has no description yet: no frame is asked for and nothing is refused until the person writes one
    expect(q(row(el, 'p2'), 'blender-preview-error')).toBeNull();
    expect(frames).toEqual([]);
    q(el, 'save-script')!.click();
    await settle(fixture);
    const p2 = sentScript(save).pieces[1];
    expect(p2).toEqual({ id: 'p2', start: 10, end: 20, section: 'chorus', blender: { description: {} } });
    expect(sentScript(save).pieces[0].part).toBe('toggle');
  });

  it('writes the description with the model without saving the script, and the script takes it', async () => {
    const { fixture, el, save, writes } = await create(detail(script(scenePiece)));
    const idea = q(row(el, 'p2'), 'blender-idea') as HTMLTextAreaElement;
    idea.value = 'closer';
    idea.dispatchEvent(new Event('input'));
    await settle(fixture);
    (q(row(el, 'p2'), 'blender-change') as HTMLButtonElement).click();
    await settle(fixture);
    expect(save).not.toHaveBeenCalled();
    expect(writes).toEqual([[detail(script(scenePiece)).id, 'p2', { idea: 'closer', description: DESCRIPTION }]]);
    q(el, 'save-script')!.click();
    await settle(fixture);
    expect(sentScript(save).pieces[1].blender?.description).toEqual({ version: 1, camera: { lens: 40 } });
  });

  it('gives a piece back to a part from the same choice', async () => {
    const { fixture, el, save } = await create(detail(script(scenePiece)));
    await choose(fixture, row(el, 'p2').querySelector<HTMLElement>('mat-select')!, 'toggle');
    expect(q(row(el, 'p2'), 'blender-write')).toBeNull();
    q(el, 'save-script')!.click();
    await settle(fixture);
    expect(sentScript(save).pieces[1]).toMatchObject({ id: 'p2', part: 'toggle' });
    expect(sentScript(save).pieces[1].blender).toBeUndefined();
  });

  it('shows the server\'s refusal under the piece it quotes, with the script as the person left it', async () => {
    const reason = '"p2": the 3D scene does not pass the checks: camera.keys[1].t: 9 is outside the piece';
    const { fixture, el, save } = await create(detail(script(scenePiece)), { port: { saveScript: () => throwError(() => new AnimationFailure('refused', reason)) } as never });
    void save;
    const idea = q(row(el, 'p2'), 'blender-source') as HTMLTextAreaElement;
    idea.value = '{"version": 1, "x": 1}';
    idea.dispatchEvent(new Event('input'));
    await settle(fixture);
    (q(row(el, 'p2'), 'blender-save') as HTMLButtonElement).click();
    await settle(fixture);
    q(el, 'save-script')!.click();
    await settle(fixture);
    expect(q(row(el, 'p2'), 'row-problem')?.textContent).toContain('camera.keys[1].t: 9 is outside the piece');
    expect(q(row(el, 'p1'), 'row-problem')).toBeNull();
    expect(q(el, 'problem')).toBeNull();
  });

  it('is read-only for a server that does not list blender-motion: it says so and shows no block', async () => {
    const { el } = await create(detail(script(scenePiece)), { catalog: CATALOG });
    expect(q(row(el, 'p2'), 'scene-unsupported')).not.toBeNull();
    expect(q(row(el, 'p2'), 'blender-write')).toBeNull();
  });

  it('is read-only on a machine without Blender, though the server lists blender-motion: it says so and shows no block', async () => {
    blenderReady.set(false);
    const { el } = await create(detail(script(scenePiece)));
    expect(q(row(el, 'p2'), 'scene-unsupported')?.textContent).toContain('no Blender');
    expect(q(row(el, 'p2'), 'blender-write')).toBeNull();
  });

  it('offers no 3D choice on a machine without Blender', async () => {
    blenderReady.set(false);
    const { fixture, el } = await create(detail(script()));
    row(el, 'p2').querySelector<HTMLElement>('mat-select .mat-mdc-select-trigger')!.click();
    await settle(fixture);
    const names = [...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim());
    expect(names).not.toContain('3D scene (Blender)');
  });

  it('offers no 3D choice to a server that does not list blender-motion', async () => {
    const { fixture, el } = await create(detail(script()), { catalog: CATALOG });
    row(el, 'p2').querySelector<HTMLElement>('mat-select .mat-mdc-select-trigger')!.click();
    await settle(fixture);
    const names = [...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim());
    expect(names).not.toContain('3D scene (Blender)');
  });
});

describe('ScriptEditor: the models of the piece in a 3D row', () => {
  const WITH_MODELS: Catalog = { ...WITH_SCENES, features: [...(WITH_SCENES.features ?? []), 'blender-models'] };
  const FILES = [
    { name: 'hero.glb', kind: 'model', size: 9, clips: ['idle', 'walk'], triangles: 940, needs: ['skin.png'] },
    { name: 'skin.png', kind: 'picture', size: 3 },
  ];
  afterEach(() => {
    vi.unstubAllGlobals();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  it('offers the piece’s models where the server lists blender-models, read from the piece being edited', async () => {
    const reads: string[] = [];
    const { el } = await create(detail(script(scenePiece)), { catalog: WITH_MODELS, port: { pieceModels: (id: string) => (reads.push(id), of(FILES)) } as never });
    const r = row(el, 'p2');
    expect(q(r, 'scene-models')).not.toBeNull();
    expect(q(r, 'model-row-hero.glb')?.textContent).toContain('2 animations');
    expect(q(r, 'model-row-hero.glb')?.textContent).toContain('940 triangles');
    expect(q(r, 'model-missing')).toBeNull();
    expect(reads).toEqual([detail(script(scenePiece)).id]);
  });

  it('shows the server’s words when it will not remove a model because a saved 3D piece places it', async () => {
    const { fixture, el } = await create(detail(script(scenePiece)), {
      catalog: WITH_MODELS,
      port: { pieceModels: () => of(FILES), deletePieceModel: () => throwError(() => new AnimationFailure('busy', 'the 3D piece "p2" of the script places hero.glb')) } as never,
    });
    q(el, 'model-remove')!.click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(q(el, 'models-problem')?.textContent).toContain('the 3D piece "p2" of the script places hero.glb');
  });

  it('shows no models where the server lists blender-motion but not blender-models, and never asks for them', async () => {
    const reads: string[] = [];
    const { el } = await create(detail(script(scenePiece)), { port: { pieceModels: (id: string) => (reads.push(id), of(FILES)) } as never });
    expect(q(row(el, 'p2'), 'blender-source')).not.toBeNull();
    expect(q(el, 'scene-models')).toBeNull();
    expect(reads).toEqual([]);
  });
});
