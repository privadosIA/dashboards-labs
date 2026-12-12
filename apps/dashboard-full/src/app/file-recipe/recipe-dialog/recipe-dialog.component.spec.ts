import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';

import type { FileRecipe } from '../../core/api.models';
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
      { provide: MAT_DIALOG_DATA, useValue: { file: recipeFile, ignored } satisfies RecipeDialogData },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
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

  it('shows the install plan when the answer has one', () => {
    const plan = { install: [{ kind: 'model', action: 'install', id: 'wan5b', name: 'Wan 2.2 5B', size: 5e9 }], disk_bytes: 5e9, fits: true };
    const { fixture, http, q } = mount(png());
    http.expectOne('/api/import/file').flush({ ...veritmoPicture, install_id: 'plan-1', install: plan });
    fixture.detectChanges();
    expect(q('recipe-install-block')).not.toBeNull();
    expect(q('install-items')?.textContent).toContain('Wan 2.2 5B');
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
