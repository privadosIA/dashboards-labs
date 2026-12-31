import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { readFileSync } from 'node:fs';

import { EnvironmentReport } from '../../core/api.models';
import { EnginesStore } from '../../core/engines.store';
import { EnvironmentPageComponent } from './environment-page.component';

const REPORT: EnvironmentReport = {
  binaries: [
    { name: 'piper', required: true, present: true, path: '/x/piper', version: '1.2.0' },
    { name: 'sd', required: true, present: false, fix: 'bash scripts/build-sd.sh' },
    { name: 'nvidia-smi', required: false, present: false, fix: 'install the NVIDIA driver' },
  ],
  models: [],
  voices: [{ name: 'v.onnx', size: 2048 }],
  loras: [],
  ram: { total_bytes: 32e9, available_bytes: 12e9 },
  gpus: [
    { index: 0, name: 'RTX 4070', free_vram_mb: 3123, low_vram: true },
    { index: 1, name: 'RTX 5060 Ti', free_vram_mb: 14900, ollama_mb: 4096 },
  ],
};

/** What `GET /api/assets` answers when the test does not care about it: no kind at all, as an older server. */
const ASSETS: unknown[] = [];

describe('EnvironmentPageComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<EnvironmentPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnvironmentPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EnvironmentPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds: ASSETS });
    http.expectOne('/api/environment').flush(REPORT);
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/music/engines?stats=1').flush({ engines: {} });
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows missing binaries with a link to the installation page (the script only in its title), no run button', () => {
    expect(text()).toContain('piper');
    expect(text()).toContain('1.2.0');
    expect(text()).not.toContain('bash scripts');
    const fix = (fixture.nativeElement as HTMLElement).querySelector('[data-testid=fix-installation]')!;
    expect(fix.textContent).toContain('Instálalo desde la página de instalación');
    expect(fix.getAttribute('href')).toBe('/installation');
    expect(fix.getAttribute('title')).toBe('bash scripts/build-sd.sh');
    // No execution affordance anywhere near the fix.
    const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button:not([data-testid=gpu-free-ollama]):not([data-testid^=gpu-free-])'));
    expect(buttons.length).toBe(1); // only the refresh button (the others free what the app holds on a card)
  });

  it('shows the memory available and in use', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid=ram-available]')?.textContent).toContain('GB');
    expect(el.querySelector('[data-testid=ram-used]')?.textContent).toContain('/');
  });

  it('lists inventories with sizes and quiet empty states', () => {
    expect(text()).toContain('v.onnx');
    expect(text()).toContain('2,0 KB');
    expect(text()).toContain('ninguno — instala uno en Modelos');
  });

  it('shows GPUs with free VRAM and the Ollama caveat on the affected one', () => {
    expect(text()).toContain('RTX 4070');
    expect(text()).toContain('3123 MB libres');
    expect(text()).toContain('Ollama retiene 4096 MB');
    expect(text()).toContain('Queda poca VRAM libre (3123 MB)');
    expect(text()).toContain('Liberar VRAM de Ollama');
  });

  it('groups the report into titled panels, with the counts in the inventories', () => {
    const el = fixture.nativeElement as HTMLElement;
    const titles = Array.from(el.querySelectorAll('mo-panel [data-testid=panel-title]')).map((t) => t.textContent);
    expect(titles).toEqual(['Binarios', 'Voces (1)', 'Modelos (0)', 'LoRAs (0)', 'GPUs', 'RAM']);
    expect(el.querySelector('mo-page-header h1')?.textContent).toBe('Entorno');
  });

  it('refresh fetches a fresh report', async () => {
    const cmp = fixture.componentInstance as unknown as { refresh(): void };
    cmp.refresh();
    const asked = http.expectOne('/api/environment');
    expect(asked.request.method).toBe('GET');
    asked.flush(REPORT);
  });
  /** Answers, in order of arrival, what a freeing asks of the server. */
  async function settle(answers: Record<string, unknown>): Promise<void> {
    for (let i = 0; i < 6; i++) {
      await fixture.whenStable();
      for (const r of http.match(() => true)) {
        const key = r.request.url + (r.request.urlWithParams.includes('?') ? '?' + r.request.urlWithParams.split('?')[1] : '');
        r.flush(answers[key] ?? answers[r.request.url] ?? {});
      }
    }
    fixture.detectChanges();
  }

  it('frees a card of the music container running on it, and says what it let go of', async () => {
    const el = fixture.nativeElement as HTMLElement;
    // Every card has the button, whether or not the app holds anything on it.
    expect(el.querySelector('[data-testid=gpu-free-0]')).not.toBeNull();
    expect(el.querySelector('[data-testid=gpu-free-1]')).not.toBeNull();
    TestBed.inject(EnginesStore).data.set({
      heartmula: { available: true, mode: 'local', version: '1', container: { state: 'running', gpu: 0, port: 1 } },
    } as never);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=gpu-free-0]')).not.toBeNull();

    (el.querySelector('[data-testid=gpu-free-0]') as HTMLButtonElement).click();
    await settle({ '/api/music/engines/heartmula/stop': { container: { state: 'stopped' } }, '/api/music/engines?stats=1': { engines: {} }, '/api/environment': REPORT });
    expect(el.querySelector('[data-testid=gpu-freed-0]')?.textContent).toContain('HeartMuLa');
  });

  it('says there was nothing to let go of when the card holds nothing of the app', async () => {
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[data-testid=gpu-free-0]') as HTMLButtonElement).click();
    await settle({ '/api/environment': REPORT });
    expect(el.querySelector('[data-testid=gpu-freed-0]')?.textContent).toContain('nada');
  });

  it('unloads Ollama when the card holds its models', async () => {
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[data-testid=gpu-free-1]') as HTMLButtonElement).click();
    await settle({ '/api/environment/ollama/unload': { unloaded: ['gemma4:26b'] }, '/api/environment': REPORT });
    expect(el.querySelector('[data-testid=gpu-freed-1]')?.textContent).toContain('gemma4:26b');
  });


  describe('the models of the written movements', () => {
    const reload = async (more: Partial<EnvironmentReport>) => {
      (fixture.componentInstance as unknown as { refresh(): void }).refresh();
      http.expectOne('/api/environment').flush({ ...REPORT, ...more });
      await fixture.whenStable();
      fixture.detectChanges();
      for (const req of http.match('/api/music/engines?stats=1')) req.flush({ engines: {} });
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const panel = () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid="gestures-panel"]');

    it('with no voice installed, leads to the voices of Models, where one is installed', async () => {
      await reload({ voices: [] });
      const link = (fixture.nativeElement as HTMLElement).querySelector('[data-testid=voices-install]');
      expect(link?.getAttribute('href')).toBe('/models?tab=voice');
    });

    it('has no panel with a server that does not know them', () => {
      expect(panel()).toBeNull();
    });

    it('lists them, or says where to install them', async () => {
      await reload({ gestures: [], binaries: [...REPORT.binaries, { name: 'kmd-generate', required: false, present: false, fix: 'bash scripts/build-kimodo.sh' }] });
      expect(panel()!.textContent).toMatch(/Video|Vídeo/);
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid=fix-installation][title="bash scripts/build-kimodo.sh"]')).not.toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="movements-only"]')).not.toBeNull();
      await reload({ gestures: [{ name: 'kimodo.gguf', size: 2048 }] });
      expect(panel()!.textContent).toContain('kimodo.gguf');
    });
  });
});

describe('EnvironmentPageComponent music engine', () => {
  async function open(report: EnvironmentReport) {
    await TestBed.configureTestingModule({
      imports: [EnvironmentPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EnvironmentPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds: [] });
    http.expectOne('/api/environment').flush(report);
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/music/engines?stats=1').flush({ engines: {} });
    await fixture.whenStable();
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, http };
  }

  it('lists the engine with its fix when it is missing, as something only music projects need', async () => {
    const { el, http } = await open({
      ...REPORT,
      binaries: [
        ...REPORT.binaries,
        { name: 'ace-synth', required: false, present: false, fix: 'bash scripts/build-acestep.sh' },
        { name: 'ace-lm', required: false, present: true, path: '/x/ace-lm', version: 'acestep.cpp d881ad2' },
      ],
    });
    const rows = Array.from(el.querySelectorAll('.item'));
    const synth = rows.find((r) => r.textContent?.includes('ace-synth'))!;
    expect(synth.querySelector('[data-testid=fix-installation]')?.getAttribute('title')).toBe('bash scripts/build-acestep.sh');
    expect(synth.textContent).toContain('página de instalación');
    expect(synth.querySelector('[data-testid=music-only]')?.textContent).toContain('proyectos de música');
    expect(synth.querySelector('.item__state')?.classList.contains('missing')).toBe(false); // not an error for the others
    const lm = rows.find((r) => r.textContent?.includes('ace-lm'))!;
    expect(lm.textContent).toContain('acestep.cpp d881ad2');
    expect(lm.querySelector('[data-testid=music-only]')).toBeNull();
    http.verify();
  });

  describe('with a server that says how each program is installed', () => {
    const blender = { name: 'blender', required: false, present: false, fix: 'Download Blender 4.2 or later', setup: { features: [{ id: '3d.blender', title: { es: 'Escenas 3D (Blender)', en: '3D scenes (Blender)' } }] } };

    it('names the feature that installs a missing program, with the link to the page', async () => {
      const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, blender] });
      const row = Array.from(el.querySelectorAll('.item')).find((r) => r.textContent?.includes('blender'))!;
      expect(row.querySelector('[data-testid=setup-with]')?.textContent).toContain('Se instala con «Escenas 3D (Blender)»');
      expect(row.querySelector('[data-testid=setup-installation]')?.getAttribute('href')).toBe('/installation');
      expect(row.querySelector('[data-testid=fix-installation]')).toBeNull();
      http.verify();
    });

    it('names every feature when several install it', async () => {
      const two = { ...blender, setup: { features: [...blender.setup.features, { id: 'motion.chrome', title: { es: 'Movimiento', en: 'Motion' } }] } };
      const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, two] });
      expect(el.querySelector('[data-testid=setup-with]')?.textContent).toContain('«Escenas 3D (Blender)», «Movimiento»');
      http.verify();
    });

    it('says it with less firmness when the answer comes from the manifest the program was built with', async () => {
      const soft = { ...blender, setup: { ...blender.setup, manifest: 'program' as const } };
      const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, soft] });
      expect(el.querySelector('[data-testid=setup-with]')?.textContent).toContain('Probablemente se instala con «Escenas 3D (Blender)»');
      http.verify();
    });

    it('says a program comes with every install', async () => {
      const ffmpeg = { name: 'ffmpeg', required: true, present: false, fix: 'apt install ffmpeg', setup: { base: true } };
      const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, ffmpeg] });
      expect(el.querySelector('[data-testid=setup-base]')?.textContent).toContain('Viene con toda instalación');
      http.verify();
    });

    it('does not send to the page what it does not install: it shows the fix text, and no link', async () => {
      const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, blender] });
      const smi = Array.from(el.querySelectorAll('.item')).find((r) => r.textContent?.includes('nvidia-smi'))!;
      expect(smi.querySelector('[data-testid=fix-text]')?.textContent).toContain('install the NVIDIA driver');
      expect(smi.querySelector('a')).toBeNull();
      http.verify();
    });
  });

  it('lists the retouch files in their own panel, apart from the image models', async () => {
    const { el, http } = await open({
      ...REPORT,
      models: [{ name: 'sdxl.safetensors', size: 7e9 }],
      retouch: [{ name: 'Qwen-Image-Edit-2509-Q4_K_M.gguf', size: 13e9 }],
    });
    const panel = el.querySelector('[data-testid="retouch-panel"]')!;
    expect(panel.textContent).toContain('Modelos de retoque (1)');
    expect(panel.textContent).toContain('Qwen-Image-Edit-2509');
    expect(panel.textContent).not.toContain('sdxl');
    expect(el.textContent).toContain('Modelos (1)');
    http.verify();
  });

  it('puts the big panels first and, with the retouch panel, stacks disk and RAM so the rows stay four and four', async () => {
    const { el, http } = await open({
      ...REPORT,
      retouch: [{ name: 'q.gguf', size: 1 }],
      music: [{ name: 'vae-BF16.gguf', size: 2048 }],
      disk: { total_bytes: 928e9, free_bytes: 231e9, low: false },
    });
    const titles = Array.from(el.querySelectorAll('mo-panel [data-testid=panel-title]')).map((t) => t.textContent?.replace(/ \(\d+\)$/, ''));
    expect(titles).toEqual(['Binarios', 'Voces', 'Modelos', 'Modelos de música', 'Modelos de retoque', 'LoRAs', 'GPUs', 'Disco', 'RAM']);
    const stack = el.querySelector('.stack')!;
    expect(stack.classList).toContain('stack--on');
    expect(stack.querySelector('[data-testid="disk-panel"]')).not.toBeNull();
    expect(stack.querySelector('[data-testid="ram-panel"]')).not.toBeNull();
    http.verify();
  });

  it('shows no retouch panel when there are no retouch files', async () => {
    const { el, http } = await open(REPORT);
    expect(el.querySelector('[data-testid="retouch-panel"]')).toBeNull();
    http.verify();
  });

  it('shows the installed music models in their own panel, with a hint when there are none', async () => {
    const full = await open({ ...REPORT, music: [{ name: 'vae-BF16.gguf', size: 2048 }] });
    const titles = Array.from(full.el.querySelectorAll('mo-panel [data-testid=panel-title]')).map((t) => t.textContent);
    expect(titles).toContain('Modelos de música (1)');
    expect(full.el.querySelector('[data-testid=music-panel]')?.textContent).toContain('vae-BF16.gguf');
    full.http.verify();
  });

  it('says how to install them when the panel is empty', async () => {
    const { el, http } = await open({ ...REPORT, music: [] });
    expect(el.querySelector('[data-testid=music-panel]')?.textContent).toContain('pestaña Música');
    http.verify();
  });
});

describe('EnvironmentPageComponent long names', () => {
  const LONG = 'Juggernaut-XL_v9_RunDiffusionPhoto_v2.safetensors';

  it('renders a long model name whole, and the stylesheet lets it wrap inside its panel', async () => {
    await TestBed.configureTestingModule({
      imports: [EnvironmentPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EnvironmentPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds: [] });
    http.expectOne('/api/environment').flush({ ...REPORT, models: [{ name: LONG, size: 7_000_000_000 }] });
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/music/engines?stats=1').flush({ engines: {} });
    await fixture.whenStable();
    fixture.detectChanges();

    const names = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.item__name')).map((n) => n.textContent);
    expect(names).toContain(LONG);
    // jsdom has no layout: the real overflow is checked in a browser; here the rule that prevents it.
    const css = readFileSync('apps/dashboard-full/src/app/environment/environment-page/environment-page.component.scss', 'utf8');
    expect(css).toMatch(/&__name\s*{[^}]*overflow-wrap:\s*anywhere/);
    http.verify();
  });

});

describe('EnvironmentPageComponent: the video models', () => {
  async function open(kinds: unknown[]) {
    await TestBed.configureTestingModule({ imports: [EnvironmentPageComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EnvironmentPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds });
    http.expectOne('/api/environment').flush(REPORT);
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/music/engines?stats=1').flush({ engines: {} });
    await fixture.whenStable();
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, http };
  }

  it('lists them from the inventory, with their count, their size and what each does on this machine', async () => {
    const fit = { status: 'unfit', reasons: [{ code: 'no_ram', severity: 'blocks', text: { es: 'Falta RAM: pide 24 GB, hay 20', en: 'x' } }] };
    const { el, http } = await open([{ kind: 'video', dir: 'models/video', extensions: [], assets: [{ name: 'wan2.2_5b.gguf', size: 5_000_000_000, fit }, { name: 'mine.gguf', size: 1_000_000 }] }]);
    const panel = el.querySelector('[data-testid="video-panel"]')!;
    expect(panel.querySelector('h3, .mo-panel__title, [class*="heading"]')?.textContent ?? panel.textContent).toContain('Modelos de vídeo (2)');
    expect(panel.textContent).toContain('wan2.2_5b.gguf');
    expect(panel.textContent).toContain('Falta RAM: pide 24 GB, hay 20');
    http.verify();
  });

  it('says there is none, with the way to install one, when the inventory has the kind empty', async () => {
    const { el } = await open([{ kind: 'video', dir: 'models/video', extensions: [], assets: [] }]);
    expect(el.querySelector('[data-testid="video-panel"]')?.textContent).toContain('Modelos de vídeo (0)');
    expect(el.querySelector('[data-testid="video-install"]')).not.toBeNull();
  });

  it('draws no panel for a server that sent no inventory', async () => {
    const { el } = await open([]);
    expect(el.querySelector('[data-testid="video-panel"]')).toBeNull();
  });
});

describe('EnvironmentPageComponent: a program that is there and does not start', () => {
  async function open(report: EnvironmentReport) {
    await TestBed.configureTestingModule({
      imports: [EnvironmentPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EnvironmentPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds: [] });
    http.expectOne('/api/environment').flush(report);
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/music/engines?stats=1').flush({ engines: {} });
    await fixture.whenStable();
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, http };
  }
  const BROKEN = { name: 'blender', required: false, present: false, broken: true, path: '/usr/bin/blender', problem: 'blender: error while loading shared libraries: libSM.so.6', libs: ['libSM.so.6', 'libICE.so.6'], packages: ['libsm6', 'libice6'], install_command: 'sudo apt install libsm6 libice6' };

  it('says «está, pero no arranca» and not «falta», with a warning icon, the libraries, the packages and the command to copy, and no link to install it again', async () => {
    const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, { ...BROKEN, fix: 'bash scripts/get-blender.sh', setup: { features: [{ id: 'x', title: { es: 'Blender', en: 'Blender' } }], manifest: 'release' } }] });
    const row = Array.from(el.querySelectorAll('.item')).find((r) => r.textContent?.includes('blender'))!;
    expect(row.querySelector('[data-testid=binary-broken]')?.textContent).toContain('está, pero no arranca');
    expect(row.textContent).not.toContain('falta');
    expect(row.querySelector('.item__state')?.textContent?.trim()).toBe('warning');
    expect(row.querySelector('.item__state')?.classList.contains('missing')).toBe(false);
    expect(row.querySelector('[data-testid=broken-problem]')?.textContent).toContain('libSM.so.6');
    expect(row.querySelector('[data-testid=broken-libs]')?.textContent).toContain('Librerías que no encuentra: libSM.so.6, libICE.so.6');
    expect(row.querySelector('[data-testid=broken-packages]')?.textContent).toContain('Paquetes que las traen: libsm6, libice6');
    expect(row.querySelector('[data-testid=folders-command]')?.textContent).toBe('sudo apt install libsm6 libice6');
    expect(row.querySelector('[data-testid=folders-command-copy]')).not.toBeNull();
    // nothing sends the person to install it again
    expect(row.querySelector('[data-testid=setup-installation]')).toBeNull();
    expect(row.querySelector('[data-testid=fix-installation]')).toBeNull();
    expect(row.querySelector('[data-testid=setup-with]')).toBeNull();
    http.verify();
  });

  it('says it in the singular for one library and one package, and shows no command when the server gives none', async () => {
    const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, { ...BROKEN, libs: ['libSM.so.6'], packages: ['libsm6'], install_command: undefined }] });
    const row = Array.from(el.querySelectorAll('.item')).find((r) => r.textContent?.includes('blender'))!;
    expect(row.querySelector('[data-testid=broken-libs]')?.textContent).toContain('Librería que no encuentra: libSM.so.6');
    expect(row.querySelector('[data-testid=broken-packages]')?.textContent).toContain('Paquete que la trae: libsm6');
    expect(row.querySelector('[data-testid=folders-command]')).toBeNull();
    http.verify();
  });

  it('keeps «falta» for a program that is not on the disk', async () => {
    const { el, http } = await open({ ...REPORT, binaries: [...REPORT.binaries, { name: 'blender', required: false, present: false }] });
    const row = Array.from(el.querySelectorAll('.item')).find((r) => r.textContent?.includes('blender'))!;
    expect(row.textContent).toContain('falta');
    expect(row.querySelector('[data-testid=binary-broken]')).toBeNull();
    http.verify();
  });
});
