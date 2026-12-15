import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { provideLabForms } from '@lab/forms-kit';
import { BLENDER_AVAILABLE, provideBlenderScene } from '@lab/blender-scene-kit';
import { InMemoryModelLibrary, MODEL_LIBRARY_PORT, provideModelLibrary } from '@lab/model-library-kit';
import { provideMotionEditor } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation } from '@lab/music-motion';
import { provideServerConnection } from '@lab/server-connection';
import '@lab/window-ui/testing';

import { stubStorage } from '../../testing/memory-storage';
import { AUDIO_FACTORY } from './audio';
import { MONACO } from './code/code-pane/code-pane';
import { EditorPage } from './editor.page';

class FakeAudio {
  currentTime = 0;
  paused = true;
  constructor(public src: string) {}
  play = () => ((this.paused = false), Promise.resolve());
  pause = () => void (this.paused = true);
  addEventListener = () => undefined;
  removeEventListener = () => undefined;
}

const DESCRIPTION = { version: 1, camera: { lens: 50 } };

/** The sample piece with its second piece made a 3D scene and saved, as a server with `blender-motion` holds it. */
async function setup(options: { withoutFeature?: boolean; withoutBlender?: boolean } = {}) {
  stubStorage({ 'dashboard-full.lang': 'en' });
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:frame'), revokeObjectURL: vi.fn() }));
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10 });
  await firstValueFrom(port.loadSample());
  const piece = await firstValueFrom(port.piece('sample-piece'));
  const second = piece.script.pieces[1];
  await firstValueFrom(port.saveScript('sample-piece', { ...piece.script, pieces: piece.script.pieces.map((p, i) => (i === 1 ? { id: second.id, start: second.start, end: second.end, blender: { description: DESCRIPTION } } : p)) }));
  // A server that stopped listing `blender-motion` after the piece was saved with a 3D one.
  if (options.withoutFeature) {
    const catalog = await firstValueFrom(port.catalog());
    vi.spyOn(port, 'catalog').mockReturnValue(of({ ...catalog, features: ['animate', 'layers'] }));
  }
  TestBed.configureTestingModule({
    providers: [
      { provide: MONACO, useValue: () => Promise.reject(new Error('no monaco in tests')) },
      provideRouter([]),
      provideHttpClient(),
      provideServerConnection({ lang: 'en' }),
      provideLabForms({ lang: 'en' }),
      provideMotionParts({ lang: 'en' }),
      provideMotionEditor({ lang: 'en' }),
      provideBlenderScene({ lang: 'en' }),
      { provide: BLENDER_AVAILABLE, useValue: signal(!options.withoutBlender) },
      provideModelLibrary({ lang: 'en' }),
      { provide: MODEL_LIBRARY_PORT, useValue: new InMemoryModelLibrary() },
      { provide: ANIMATION, useValue: port },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'sample-piece' })), queryParamMap: of(convertToParamMap({})) } },
      { provide: AUDIO_FACTORY, useValue: (src: string) => new FakeAudio(src) },
    ],
  });
  const fixture = TestBed.createComponent(EditorPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = (check: () => void) =>
    vi.waitFor(
      () => {
        fixture.detectChanges();
        check();
      },
      { timeout: 3000 },
    );
  const page = fixture.componentInstance as unknown as {
    selection: { (): { piece: string } | null; set(v: unknown): void };
    doc(): { script: { pieces: { id: string; part?: string; start: number; end: number; with?: unknown[]; blender?: { description: object } }[]; layers?: unknown[] } };
    clock: { seek(t: number): void };
    notice(): string;
    onPaletteAdd(item: unknown): void;
    onPaletteDrop(drop: { item: unknown; time: number; lane: unknown }): void;
  };
  await settle(() => expect(el.querySelector('lab-motion-timeline')).not.toBeNull());
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const sceneId = second.id;
  return { fixture, el, page, q, settle, sceneId, other: piece.script.pieces[0].id, span: [second.start, second.end] as const };
}

describe('EditorPage with a 3D piece', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('draws its block marked as a 3D scene on the timeline, and the others as they were', async () => {
    const { el } = await setup();
    const marked = [...el.querySelectorAll('g.block.scene')];
    expect(marked).toHaveLength(1);
    expect(marked[0].textContent).toContain('3D scene');
    expect(el.querySelectorAll('g.block').length).toBeGreaterThan(1);
  });

  it('shows the scene block in the inspector in place of the parameters, mode, extras and the rest of a part', async () => {
    const { page, q, settle, sceneId } = await setup();
    page.selection.set({ piece: sceneId });
    await settle(() => expect(q('piece')).not.toBeNull());
    await settle(() => expect(q('blender-write')).not.toBeNull());
    expect(q('part')).not.toBeNull(); // the choice that can give it a part again
    expect(q('mode')).toBeNull();
    expect(q('add-extra')).toBeNull();
    expect(q('not-in-catalog')).toBeNull();
    expect((q('blender-source') as HTMLTextAreaElement).value).toBe(JSON.stringify(DESCRIPTION, null, 2));
  });

  it('shows the piece’s models under the scene block when the server keeps them, with what each one has', async () => {
    const { page, q, settle, sceneId } = await setup();
    page.selection.set({ piece: sceneId });
    await settle(() => expect(q('blender-source')).not.toBeNull());
    await settle(() => expect(q('scene-models')).not.toBeNull());
    await settle(() => expect(q('models-empty')).not.toBeNull());
    (q('models-add') as HTMLButtonElement).click();
    await settle(() => expect(document.body.textContent).toContain('Add a model to the piece'));
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  it('offers no models on a server that stopped listing blender-models', async () => {
    const { page, q, settle, sceneId, fixture } = await setup({ withoutFeature: true });
    page.selection.set({ piece: sceneId });
    await settle(() => expect(fixture.nativeElement.querySelector('[data-testid="piece"]')).not.toBeNull());
    expect(q('scene-models')).toBeNull();
  });

  it('shows a piece of a part as before when it is the one selected', async () => {
    const { page, q, settle, other } = await setup();
    page.selection.set({ piece: other });
    await settle(() => expect(q('mode')).not.toBeNull());
    expect(q('blender-write')).toBeNull();
  });

  it('refuses an extra part on a 3D piece, with a note and the script unchanged', async () => {
    const { page, settle, sceneId } = await setup();
    const before = JSON.stringify(page.doc().script);
    page.selection.set({ piece: sceneId });
    page.onPaletteAdd({ kind: 'part', name: 'counter' });
    await settle(() => expect(page.notice()).toContain('3D scene takes no extra parts'));
    expect(JSON.stringify(page.doc().script)).toBe(before);
  });

  it('refuses a layer over a 3D piece, with a note and no layer made', async () => {
    const { page, settle, span } = await setup();
    page.onPaletteDrop({ item: { kind: 'part', name: 'counter' }, time: span[0] + 1, lane: 'new-layer' });
    await settle(() => expect(page.notice()).toContain('3D scene takes no layers'));
    expect(page.doc().script.layers ?? []).toHaveLength(0);
  });

  it('says in the preview that the piece is a 3D scene when the playhead is inside it, and not elsewhere', async () => {
    const { page, q, settle, span } = await setup();
    page.clock.seek(span[0] + 1);
    await settle(() => expect(q('frame-scene')).not.toBeNull());
    page.clock.seek(0.5);
    await settle(() => expect(q('frame-scene')).toBeNull());
  });

  it('turns a piece of a part into a 3D scene from the part choice, and gives a part back from the same choice', async () => {
    const { page, q, settle, other } = await setup();
    page.selection.set({ piece: other });
    await settle(() => expect(q('part')).not.toBeNull());
    const select = q('part') as HTMLSelectElement;
    select.value = '@scene';
    select.dispatchEvent(new Event('change'));
    await settle(() => expect(page.doc().script.pieces.find((p) => p.id === other)?.blender).toEqual({ description: {} }));
    expect(page.doc().script.pieces.find((p) => p.id === other)?.part).toBeUndefined();
    await settle(() => expect(q('blender-write')).not.toBeNull());
    const back = q('part') as HTMLSelectElement;
    back.value = [...back.options].find((o) => o.value !== '@scene')!.value;
    back.dispatchEvent(new Event('change'));
    await settle(() => expect(page.doc().script.pieces.find((p) => p.id === other)?.part).toBeDefined());
    expect(page.doc().script.pieces.find((p) => p.id === other)?.blender).toBeUndefined();
  });

  it('offers no 3D choice to a server that does not list blender-motion, and says the piece it has is one it cannot take', async () => {
    const { page, q, settle, sceneId, other } = await setup({ withoutFeature: true });
    page.selection.set({ piece: other });
    await settle(() => expect(q('part')).not.toBeNull());
    expect([...(q('part') as HTMLSelectElement).options].map((o) => o.value)).not.toContain('@scene');
    page.selection.set({ piece: sceneId });
    await settle(() => expect(q('scene-unsupported')).not.toBeNull());
    expect(q('blender-write')).toBeNull();
  });

  it('is read-only on a machine without Blender, though the server lists blender-motion: no 3D choice, a note on the piece it has and no models', async () => {
    const { page, q, settle, sceneId, other } = await setup({ withoutBlender: true });
    page.selection.set({ piece: other });
    await settle(() => expect(q('part')).not.toBeNull());
    expect([...(q('part') as HTMLSelectElement).options].map((o) => o.value)).not.toContain('@scene');
    page.selection.set({ piece: sceneId });
    await settle(() => expect(q('scene-unsupported')).not.toBeNull());
    expect(q('scene-unsupported')?.textContent).toContain('no Blender');
    expect(q('blender-write')).toBeNull();
    expect(q('scene-models')).toBeNull();
  });
});
