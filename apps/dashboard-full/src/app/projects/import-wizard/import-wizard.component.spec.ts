import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LAB_WINDOW_DATA, LabWindowRef } from '@lab/window-ui';

import { EnvironmentReport, ImportPreview } from '../../core/api.models';
import { EnvironmentStore } from '../../core/environment.store';
import { ImportWizardComponent } from './import-wizard.component';

const PREVIEW: ImportPreview = {
  yaml: 'project: web-import\nscenes:\n  - id: intro\n',
  report: 'Imported 2 scenes',
  entries: [
    { id: 'intro', mapped: ['tts_text ← Dialogue'], discarded: ['Camera/style: pan left'] },
    { id: 'roto', mapped: [], discarded: [], rejected: 'unresolved placeholder' },
  ],
  imported: 2,
  silent: 1,
  rejected: 1,
};

type WizardApi = {
  onFile(input: { files: File[] }): Promise<void>;
  runPreview(): Promise<void>;
  setMode(mode: 'video' | 'motion' | 'music'): void;
  toConfirm(): void;
  confirm(): Promise<void>;
};

describe('ImportWizardComponent', () => {
  const close = vi.fn();
  let http: HttpTestingController;
  let fixture: ComponentFixture<ImportWizardComponent>;
  let cmp: WizardApi;

  beforeEach(async () => {
    close.mockClear();
    await TestBed.configureTestingModule({
      imports: [ImportWizardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LabWindowRef, useValue: { setTitle: () => undefined, close } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ImportWizardComponent);
    fixture.detectChanges();
    cmp = fixture.componentInstance as unknown as WizardApi;
  });

  afterEach(() => http.verify());

  async function uploadAndPreview(): Promise<void> {
    const file = new File(['[["intro","t","","prompt"]]'], 'dataset.json', {
      type: 'application/json',
    });
    await cmp.onFile({ files: [file] });
    const done = cmp.runPreview();
    await Promise.resolve();
    const req = http.expectOne({ method: 'POST', url: '/api/import/preview' });
    expect(req.request.body.content).toContain('intro');
    expect(req.request.body.project).toBe('dataset');
    req.flush(PREVIEW);
    await done;
    fixture.detectChanges();
  }

  it('previews the mapping report before creating anything', async () => {
    await uploadAndPreview();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Importadas: 2');
    expect(text).toContain('rechazadas: 1');
    expect(text).toContain('tts_text ← Dialogue');
    expect(text).toContain('descartado: Camera/style: pan left');
    expect(text).toContain('unresolved placeholder');
    expect(text).toContain('project: web-import');
    http.expectNone({ method: 'POST', url: '/api/import/confirm' });
  });

  it('lists the warnings of the preview as the server wrote them, between the report and the yaml, and none when it sent none', async () => {
    const lines = ['defaults.animate.model was not set: /models/video/ltx.gguf', 'defaults.animate.text_encoder was not set: /models/te/gemma.gguf'];
    const file = new File(['[["a","t","","p\\nMotion: pan"]]'], 'dataset.json', { type: 'application/json' });
    await cmp.onFile({ files: [file] });
    const done = cmp.runPreview();
    await Promise.resolve();
    http.expectOne({ method: 'POST', url: '/api/import/preview' }).flush({ ...PREVIEW, warnings: lines });
    await done;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(Array.from(el.querySelectorAll('[data-testid="import-warnings"] li')).map((li) => li.textContent)).toEqual(lines);
  });

  it('draws no warnings when the preview has none', async () => {
    await uploadAndPreview();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="import-warnings"]')).toBeNull();
  });

  it('surfaces the server import error and creates nothing', async () => {
    const file = new File(['<html>no data</html>'], 'bad.html');
    await cmp.onFile({ files: [file] });
    const done = cmp.runPreview().catch(() => 'rejected');
    await Promise.resolve();
    http
      .expectOne({ method: 'POST', url: '/api/import/preview' })
      .flush(
        { error: { code: 'validation_failed', message: 'import: no scene dataset found' } },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    expect(await done).toBe('rejected');
    http.expectNone({ method: 'POST', url: '/api/import/confirm' });
  });

  it('confirm sends the previewed YAML verbatim and closes with the id and the mode', async () => {
    await uploadAndPreview();
    cmp.toConfirm();
    const done = cmp.confirm();
    await Promise.resolve();
    const req = http.expectOne({ method: 'POST', url: '/api/import/confirm' });
    expect(req.request.body).toEqual({ id: 'dataset', yaml: PREVIEW.yaml, client: 'dashboard-full' });
    req.flush({ id: 'dataset' }, { status: 201, statusText: 'Created' });
    await done;
    expect(close).toHaveBeenCalledWith({ id: 'dataset', mode: 'video' });
  });

  it('a music import asks the server for tracks and closes with the music mode', async () => {
    cmp.setMode('music');
    await cmp.onFile({ files: [new File(['[["a","t","","Folk"]]'], 'songs.json')] });
    const done = cmp.runPreview();
    await Promise.resolve();
    const req = http.expectOne({ method: 'POST', url: '/api/import/preview' });
    expect(req.request.body.mode).toBe('music');
    req.flush({ ...PREVIEW, instrumental: 1 });
    await done;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('instrumentales: 1');
    cmp.toConfirm();
    const confirm = cmp.confirm();
    await Promise.resolve();
    http.expectOne({ method: 'POST', url: '/api/import/confirm' }).flush({ id: 'songs' }, { status: 201, statusText: 'Created' });
    await confirm;
    expect(close).toHaveBeenCalledWith({ id: 'songs', mode: 'music' });
  });

  it('a graphics import asks the server for animated graphics, shows its hint and opens the scene editor', async () => {
    cmp.setMode('motion');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="motion-hint"]')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="music-hint"]')).toBeNull();
    await cmp.onFile({ files: [new File(['[["a","t","","A bar chart\\nDuration: 3"]]'], 'graphics.json')] });
    const done = cmp.runPreview();
    await Promise.resolve();
    const req = http.expectOne({ method: 'POST', url: '/api/import/preview' });
    expect(req.request.body.mode).toBe('motion');
    req.flush(PREVIEW);
    await done;
    cmp.toConfirm();
    const confirm = cmp.confirm();
    await Promise.resolve();
    http.expectOne({ method: 'POST', url: '/api/import/confirm' }).flush({ id: 'graphics' }, { status: 201, statusText: 'Created' });
    await confirm;
    expect(close).toHaveBeenCalledWith({ id: 'graphics', mode: 'motion' });
  });

  describe('the 3D models choice', () => {
    const toggles = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-button-toggle')).map((t) => (t as HTMLElement).getAttribute('value'));
    const report = (present: boolean) => TestBed.inject(EnvironmentStore).report.set({ binaries: [{ name: 'blender', required: false, present }], voices: [], loras: [], gpus: [], models: [] } as unknown as EnvironmentReport);

    it('is not offered before the report is known', () => {
      expect(toggles()).toEqual(['video', 'motion', 'music']);
    });

    it('is not offered without Blender', () => {
      report(false);
      fixture.detectChanges();
      expect(toggles()).toEqual(['video', 'motion', 'music']);
    });

    it('is offered with Blender', () => {
      report(true);
      fixture.detectChanges();
      expect(toggles()).toEqual(['video', 'motion', 'music', 'models3d']);
    });
  });
});

describe('ImportWizardComponent opened on a report that was already made', () => {
  const close = vi.fn();

  async function mount() {
    close.mockClear();
    await TestBed.configureTestingModule({
      imports: [ImportWizardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LabWindowRef, useValue: { setTitle: () => undefined, close } },
        { provide: LAB_WINDOW_DATA, useValue: { content: '[["intro","t","","prompt"]]', name: 'cat.png', projectId: 'gato', preview: PREVIEW, outputMode: 'images' } },
      ],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ImportWizardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { http, fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('shows the report without asking for a file and creates nothing before the person confirms', async () => {
    const { http, el, fixture } = await mount();
    expect(el.textContent).toContain('tts_text ← Dialogue');
    expect((fixture.componentInstance as unknown as { projectId: { value: string } }).projectId.value).toBe('gato');
    http.expectNone('/api/import/preview');
    http.expectNone('/api/import/confirm');
    http.verify();
  });

  it('confirms with the yaml of the report it was given', async () => {
    const { http, fixture } = await mount();
    const done = (fixture.componentInstance as unknown as { confirm(): Promise<void> }).confirm();
    await Promise.resolve();
    const req = http.expectOne('/api/import/confirm');
    expect(req.request.body).toEqual({ id: 'gato', yaml: PREVIEW.yaml, client: 'dashboard-full' });
    req.flush({ id: 'gato' });
    await done;
    expect(close).toHaveBeenCalledWith({ id: 'gato', mode: 'video' });
  });

  it('keeps the dialog open and creates nothing when the server refuses the client name (422), and is free to try again', async () => {
    const { http, fixture } = await mount();
    const cmp = fixture.componentInstance as unknown as { confirm(): Promise<void>; busy(): boolean };
    const done = cmp.confirm().catch((e: unknown) => e);
    await Promise.resolve();
    http.expectOne('/api/import/confirm').flush({ error: { message: 'client: not a client name' } }, { status: 422, statusText: 'Unprocessable Entity' });
    expect(await done).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
    expect(cmp.busy()).toBe(false);
  });

  it('asks the preview for the same output mode when the report is made again', async () => {
    const { http, fixture } = await mount();
    const done = (fixture.componentInstance as unknown as { runPreview(): Promise<void> }).runPreview();
    await Promise.resolve();
    const req = http.expectOne('/api/import/preview');
    expect(req.request.body).toMatchObject({ project: 'gato', output_mode: 'images' });
    req.flush(PREVIEW);
    await done;
  });
});
