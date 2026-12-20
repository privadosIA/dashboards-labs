import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';

import type { FileRecipe } from '../../core/api.models';
import { EnvironmentStore } from '../../core/environment.store';
import { PictureModelsStore } from './recipe-inputs/draw-picture/picture-models.store';
import { RecipeDialogComponent, RecipeDialogData } from './recipe-dialog.component';

export const veritmoPicture: FileRecipe = {
  source: 'veritmo',
  kind: 'picture',
  recipe: { engine: 'comfy-sd', model: 'sd15', settings: { seed: 12345, steps: 28 } },
  parameters: 'a grey cat asleep\nSteps: 28, Seed: 12345',
  models: [],
  differs: false,
};

export function mount(recipeFile: File, ignored = 0) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: TicketService, useValue: { withTicket: (url: string) => url } },
      { provide: LAB_WINDOW_DATA, useValue: { file: recipeFile, ignored } satisfies RecipeDialogData },
      { provide: LabWindowRef, useValue: { close: vi.fn() } },
      // no model to draw with: the cards offer nothing and ask nothing of the server (the drawing has its own spec)
      { provide: PictureModelsStore, useValue: { ensure: async () => undefined, canDraw: signal(false) } },
      { provide: EnvironmentStore, useValue: { report: signal({}), isPublic: signal(false), tokens: signal(null), refresh: async () => undefined } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RecipeDialogComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (testid: string) => el.querySelector(`[data-testid=${testid}]`);
  return { fixture, http, el, q };
}

const png = (name = 'cat.png') => new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });

describe('RecipeDialogComponent: opening a file', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends the file and shows the source, the prompt text and the fields of the recipe', async () => {
    const { fixture, http, q, el } = mount(png());
    expect(q('recipe-progress')).not.toBeNull();
    http.expectOne('/api/import/file').flush(veritmoPicture);
    fixture.detectChanges();
    expect(q('recipe-progress')).toBeNull();
    expect(q('recipe-file-name')?.textContent).toContain('cat.png');
    expect(q('recipe-source')?.textContent).toContain('Veritmo');
    expect(q('recipe-parameters')?.textContent).toContain('a grey cat asleep');
    expect(q('recipe-fields')?.textContent).toContain('comfy-sd');
    expect(q('recipe-fields')?.textContent).toContain('12345');
    expect(q('recipe-thumb')).not.toBeNull();
    expect(q('recipe-error')).toBeNull();
    expect(el.textContent).not.toContain('no lleva receta');
  });

  it('plays a song instead of showing a picture, and names the new kinds of file', () => {
    URL.createObjectURL = vi.fn(() => 'blob:song');
    const { fixture, http, q } = mount(new File([new Uint8Array([102, 76, 97, 67])], 'tema.flac', { type: 'audio/flac' }));
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, kind: 'song' });
    fixture.detectChanges();
    expect(q('recipe-player')).not.toBeNull();
    expect(q('recipe-thumb')).toBeNull();
    expect(q('recipe-source')?.textContent).toContain('canción');
  });

  for (const [kind, text] of [['model3d', 'modelo 3D'], ['graphic', 'gráfico'], ['piece', 'trozo']] as const) {
    it(`names a ${kind} and shows an icon, not a picture`, () => {
      const { fixture, http, q } = mount(new File([new Uint8Array(4)], 'x.glb'));
      http.expectOne('/api/import/file').flush({ ...veritmoPicture, kind, refused: kind === 'piece' ? 'a piece cannot be made again' : undefined });
      fixture.detectChanges();
      expect(q('recipe-thumb')).toBeNull();
      expect(q('recipe-source')?.textContent).toContain(text);
    });
  }

  it('names a ComfyUI workflow in the editor format, says why it cannot be made again and offers neither Make it again nor a dataset entry', () => {
    const { fixture, http, q } = mount(new File(['{"nodes":[],"links":[]}'], 'flow.json', { type: 'application/json' }));
    http.expectOne('/api/import/file').flush({ source: 'comfyui', kind: 'workflow', models: [{ file: 'a.safetensors', role: 'checkpoint', state: 'missing' }], differs: false, again: '', refused: 'a workflow in the editor format cannot be made again as a project' });
    fixture.detectChanges();
    expect(q('recipe-source')?.textContent).toContain('ComfyUI');
    expect(q('recipe-source')?.textContent).toContain('workflow');
    expect(q('recipe-refused')?.textContent).toContain('cannot be made again as a project');
    expect(q('recipe-again')?.hasAttribute('disabled')).toBe(true);
    expect(q('recipe-dataset')).toBeNull();
  });

  it('shows the install plan when the answer has one', () => {
    const plan = { install: [{ kind: 'model', action: 'install', id: 'wan5b', name: 'Wan 2.2 5B', size: 5e9 }], disk_bytes: 5e9, fits: true };
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, install_id: 'plan-1', install: plan });
    fixture.detectChanges();
    expect(q('recipe-install-block')).not.toBeNull();
    expect(q('install-items')?.textContent).toContain('Wan 2.2 5B');
  });

  it('creates the project from the scenes the server made when the installed equivalent was chosen, and from the file\'s own until then', async () => {
    const CHECKPOINT = 'ltx-2.3-22b-distilled-fp8.safetensors';
    const alt = { catalog_id: 'ltx-2.3-q4', name: 'LTX 2.3 22B (Q4)', file: '/m/q4.gguf', differs: true, note: 'a Q4' };
    const plan = { install: [], unresolved: [{ file: CHECKPOINT, role: 'checkpoint', reason: 'no address', action: 'drop', alternatives: [alt] }], disk_bytes: 0, fits: true };
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, again: 'scenes: original\n', install_id: 'plan-1', install: plan });
    fixture.detectChanges();
    (q('recipe-again') as HTMLButtonElement).click();
    fixture.detectChanges();
    (q('recipe-create') as HTMLButtonElement).click();
    const first = http.expectOne('/api/import/confirm');
    expect(first.request.body.yaml).toBe('scenes: original\n');
    first.flush({ error: { message: 'exists' } }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    (q('install-alt-use') as HTMLButtonElement).click();
    await Promise.resolve();
    http.expectOne('/api/import/plan').flush({ install: { ...plan, unresolved: [] }, install_id: 'plan-1', again: 'scenes: with the installed path\n', skipped: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    (q('recipe-create') as HTMLButtonElement).click();
    expect(http.expectOne('/api/import/confirm').request.body.yaml).toBe('scenes: with the installed path\n');
  });

  it('shows no plan for a file that needs nothing', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush(veritmoPicture);
    fixture.detectChanges();
    expect(q('recipe-install-block')).toBeNull();
  });

  it('says that a file with its prompt and no recipe cannot be made again exactly', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, recipe: undefined });
    fixture.detectChanges();
    expect(q('recipe-less')).not.toBeNull();
    expect(q('recipe-fields')).toBeNull();
  });

  it('leaves out what the server did not send', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ source: 'comfyui', kind: 'picture', models: [], differs: false });
    fixture.detectChanges();
    expect(q('recipe-parameters')).toBeNull();
    expect(q('recipe-fields')).toBeNull();
    expect(q('recipe-source')?.textContent).toContain('ComfyUI');
  });

  for (const [status, text] of [
    [415, 'no puede leer este tipo de archivo'],
    [413, 'más de 512 MB'],
    [422, 'no lleva receta'],
  ] as const) {
    it(`explains a ${status} in the dialog, with no toast, and offers another file`, () => {
      const { fixture, http, q } = mount(png());
      http.expectOne('/api/import/file').flush({ error: { message: 'no recipe in it' } }, { status, statusText: 'x' });
      fixture.detectChanges();
      expect(q('recipe-error')?.textContent).toContain(text);
      expect(q('recipe-open')).not.toBeNull();
    });
  }

  it('shows the reason the server gives for a file with no recipe', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ error: { message: 'its owner chose no metadata' } }, { status: 422, statusText: 'x' });
    fixture.detectChanges();
    expect(q('recipe-error')?.textContent).toContain('its owner chose no metadata');
  });

  describe('a ComfyUI workflow in .json', () => {
    const workflow = (name = 'workflow.json') => new File(['{"3":{"class_type":"KSampler","inputs":{}}}'], name, { type: 'application/json' });

    it('sends the file as it is, as an octet-stream, and shows the answer like a ComfyUI picture', () => {
      const { fixture, http, q } = mount(workflow());
      const req = http.expectOne('/api/import/file');
      expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
      expect((req.request.body as File).name).toBe('workflow.json');
      req.flush({ source: 'comfyui', kind: 'picture', parameters: 'a grey cat', models: [], differs: true, report: ['the sampler differs'], inputs: [{ role: 'init_image', name: 'cat.png' }], again: 'x', dataset: 'y' });
      fixture.detectChanges();
      expect(q('recipe-source')?.textContent).toContain('ComfyUI');
      expect(q('recipe-thumb')).toBeNull();
      expect(q('recipe-error')).toBeNull();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('the sampler differs');
    });

    it('shows the server\'s message for the editor format as it comes, not "no recipe"', () => {
      const { fixture, http, q } = mount(workflow());
      const message = 'this is a ComfyUI workflow in the editor format (nodes and links): save it again with «Save (API format)»';
      http.expectOne('/api/import/file').flush({ error: { code: 'validation_failed', message } }, { status: 422, statusText: 'x' });
      fixture.detectChanges();
      expect(q('recipe-error')?.textContent).toContain(message);
      expect(q('recipe-error')?.textContent).not.toContain('no lleva receta');
      expect(q('recipe-open')).not.toBeNull();
    });

    it('shows the server\'s message for another JSON, not the text about pictures and songs', () => {
      const { fixture, http, q } = mount(workflow('dataset.json'));
      http.expectOne('/api/import/file').flush({ error: { code: 'invalid_request', message: 'this JSON file is not a ComfyUI workflow' } }, { status: 415, statusText: 'x' });
      fixture.detectChanges();
      expect(q('recipe-error')?.textContent).toContain('this JSON file is not a ComfyUI workflow');
      expect(q('recipe-error')?.textContent).not.toContain('no puede leer este tipo de archivo');
    });

    it('falls back to the usual text when the server gave no message', () => {
      const { fixture, http, q } = mount(workflow());
      http.expectOne('/api/import/file').flush(null, { status: 415, statusText: 'x' });
      fixture.detectChanges();
      expect(q('recipe-error')?.textContent).toContain('no puede leer este tipo de archivo');
    });
  });

  it('does not send a file over 512 MB', () => {
    const big = png('big.png');
    Object.defineProperty(big, 'size', { value: 600 * 1024 * 1024 });
    const { fixture, q } = mount(big);
    fixture.detectChanges();
    expect(q('recipe-error')?.textContent).toContain('512 MB');
  });

  it('says how many other files were not opened', () => {
    const { fixture, http, q } = mount(png(), 2);
    http.expectOne('/api/import/file').flush(veritmoPicture);
    fixture.detectChanges();
    expect(q('recipe-ignored')?.textContent).toContain('2');
  });

  it('opens another file in the same dialog', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ error: { message: 'x' } }, { status: 422, statusText: 'x' });
    fixture.detectChanges();
    (fixture.componentInstance as unknown as { load(f: File): void }).load(png('other.png'));
    fixture.detectChanges();
    expect(q('recipe-error')).toBeNull();
    http.expectOne('/api/import/file').flush(veritmoPicture);
    fixture.detectChanges();
    expect(q('recipe-file-name')?.textContent).toContain('other.png');
  });
});

describe('RecipeDialogComponent: the models and the notes', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lists the models, offers to read the file again while one is not installed and sends the same file', () => {
    const file = png();
    const { fixture, http, q } = mount(file);
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, models: [{ file: 'wan.gguf', state: 'missing', catalog_id: 'wan5b' }] });
    fixture.detectChanges();
    expect(q('recipe-models')?.textContent).toContain('wan.gguf');
    (q('recipe-reread') as HTMLButtonElement).click();
    const again = http.expectOne('/api/import/file');
    expect(again.request.body).toBe(file);
    again.flush({ ...veritmoPicture, models: [{ file: 'wan.gguf', state: 'present' }] });
    fixture.detectChanges();
    expect(q('recipe-reread')).toBeNull();
  });

  it('does not list a model twice: one that waits under «What cannot be downloaded» is a card there and not in the models', () => {
    const plan = { install: [], disk_bytes: 0, fits: true, unresolved: [{ file: 'ltx.safetensors', role: 'checkpoint', reason: 'it is not in the catalog', action: 'drop' }] };
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({
      ...veritmoPicture,
      install_id: 'plan-1',
      install: plan,
      models: [
        { file: 'ltx.safetensors', state: 'unknown', role: 'checkpoint' },
        { file: 'wan.gguf', state: 'missing', catalog_id: 'wan5b' },
      ],
    });
    fixture.detectChanges();
    expect(q('recipe-models')?.textContent).toContain('wan.gguf');
    expect(q('recipe-models')?.textContent).not.toContain('ltx.safetensors');
    const group = q('install-unresolved-block') as HTMLDetailsElement;
    expect(group.tagName).toBe('DETAILS');
    expect(group.open).toBe(true);
    expect(group.textContent).toContain('ltx.safetensors');
    expect(q('install-unresolved-count')?.textContent?.trim()).toBe('1');
  });

  it('shows what differs of a ComfyUI file', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ source: 'comfyui', kind: 'picture', models: [], differs: true, report: ['one'], inputs: [{ role: 'init_image' }] });
    fixture.detectChanges();
    expect(q('recipe-report')).not.toBeNull();
    expect(q('recipe-inputs')).not.toBeNull();
  });

  it('lists the song a video was made on beside the models, as something to bring', () => {
    const { fixture, http, q } = mount(png('video.mp4'));
    http.expectOne('/api/import/file').flush({
      source: 'veritmo', kind: 'video', models: [], differs: false,
      sources: [{ kind: 'song', title: 'Mi canción', sha256: 'cd'.repeat(32), seconds: 31.5, state: 'bring' }],
      report: ['The song "Mi canción" cannot be downloaded'],
    });
    fixture.detectChanges();
    expect(q('recipe-sources-block')!.textContent).toContain('Mi canción');
    expect(q('recipe-source-bring')!.textContent).toContain('no se puede descargar');
  });

  it('shows no block for what it was made on when the answer has no sources', () => {
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ source: 'veritmo', kind: 'picture', models: [], differs: false });
    fixture.detectChanges();
    expect(q('recipe-sources-block')).toBeNull();
  });
});
