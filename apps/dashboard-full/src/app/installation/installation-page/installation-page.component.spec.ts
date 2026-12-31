import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Installation, UninstallPlan } from '../../core/api.models';
import { InstallationPageComponent } from './installation-page.component';

const INSTALLATION: Installation = {
  installed: true,
  dir: '/home/ana/Veritmo',
  mode: 'native',
  groups: [
    { id: 'programs', size_bytes: 610_000_000, items: [{ key: 'archive/sd/cuda', name: 'sd (CUDA)', kind: 'archive', size_bytes: 610_000_000, files: 12 }] },
    { id: 'models', size_bytes: 4_000_000_000, items: [{ key: 'model/sd-1-5/', name: 'Stable Diffusion 1.5', kind: 'model', size_bytes: 4_000_000_000, files: 1 }] },
    { id: 'data', size_bytes: 820_000_000, items: [{ path: 'projects', size_bytes: 820_000_000 }] },
  ],
  total_bytes: 5_430_000_000,
  launchers: [],
  server: { pid: 1 },
};

const plan = (over: Partial<UninstallPlan> = {}): UninstallPlan => ({
  plan_id: 'p1',
  mode: 'keep-programs',
  items: ['model/sd-1-5/'],
  files: 1,
  freed_bytes: 4_000_000_000,
  kept: [{ path: 'models/x.gguf', why: 'it was changed after it was installed' }],
  data: [{ path: 'projects', size: 820_000_000 }],
  data_deleted: false,
  everything: false,
  icons: [],
  stops_server: false,
  ...over,
});

describe('InstallationPageComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<InstallationPageComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (sel: string) => el().querySelector(sel) as HTMLElement | null;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const click = async (sel: string) => {
    q(sel)!.click();
    await settle();
  };

  async function open(installation: Installation = INSTALLATION): Promise<void> {
    fixture = TestBed.createComponent(InstallationPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/install').flush(installation);
    await settle();
  }
  const planFlush = async (body: UninstallPlan) => {
    http.expectOne('/api/install/uninstall/plan').flush(body);
    await settle();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [InstallationPageComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('screen 1: three groups closed with their size, and the data says it is the person\'s', async () => {
    await open();
    expect(el().querySelectorAll('details.group').length).toBe(3);
    expect(q('[data-testid=group-models]')!.textContent).toContain('4.0 GB');
    expect(q('[data-testid=data-note]')!.textContent).toContain('No se quita salvo que tú lo elijas');
    expect((q('[data-testid=group-data]') as HTMLDetailsElement).open).toBe(false);
  });

  it('an installation that is not one says so and offers nothing to continue', async () => {
    await open({ ...INSTALLATION, installed: false, mode: 'docker', groups: [] });
    expect(q('[data-testid=installation-none]')!.textContent).toContain('docker compose down');
    expect(q('[data-testid=to-choose]')).toBeNull();
  });

  it('leaving before confirming only asked the plan', async () => {
    await open();
    await click('[data-testid=to-choose]');
    await click('[data-testid=to-confirm]');
    const req = http.expectOne('/api/install/uninstall/plan');
    expect(req.request.body).toEqual({ mode: 'keep-programs' });
    req.flush(plan());
    await settle();
    expect(q('[data-testid=step-confirm]')).not.toBeNull();
    expect(q('[data-testid=plan-freed]')!.textContent).toContain('4.0 GB');
    expect(q('[data-testid=plan-freed]')!.textContent).toMatch(/Libera\s+4\.0 GB/);
    expect(q('[data-testid=plan-kept]')!.textContent).toContain('it was changed');
    expect(q('[data-testid=plan-data]')!.textContent).toContain('projects');
    expect(q('[data-testid=plan-stops]')).toBeNull();
    http.expectNone('/api/install/uninstall');
  });

  it('the data box exists only under Remove everything, off by default; the word gates the button and goes as confirm_text', async () => {
    await open();
    await click('[data-testid=to-choose]');
    expect(q('[data-testid=with-data]')).toBeNull();
    (q('[data-testid=mode-all] input') as HTMLInputElement).click();
    await settle();
    expect(q('[data-testid=with-data]')).not.toBeNull();
    expect(q('[data-testid=with-data] input:checked')).toBeNull();
    (q('[data-testid=with-data] input') as HTMLInputElement).click();
    await settle();
    await click('[data-testid=to-confirm]');
    const req = http.expectOne('/api/install/uninstall/plan');
    expect(req.request.body).toEqual({ mode: 'all', with_data: true });
    req.flush(plan({ mode: 'all', everything: true, stops_server: true, data_deleted: true, items: ['model/sd-1-5/', 'archive/sd/cuda'] }));
    await settle();
    const remove = q('[data-testid=remove]') as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    const word = q('[data-testid=word]') as HTMLInputElement;
    word.value = 'Borrar mis datos';
    word.dispatchEvent(new Event('input'));
    await settle();
    expect(remove.disabled).toBe(false);
    remove.click();
    await settle();
    // the screen that says the page will stop answering is already there when the call is made
    expect(q('[data-testid=final-stops]')).not.toBeNull();
    const call = http.expectOne('/api/install/uninstall');
    expect(call.request.body).toEqual({ mode: 'all', with_data: true, plan_id: 'p1', confirm_text: 'borrar mis datos' });
    call.flush({ state: 'scheduled', result_file: '/cfg/veritmo/last-uninstall.json' }, { status: 202, statusText: 'Accepted' });
    await settle();
    expect(q('[data-testid=final-result-file]')!.textContent).toMatch(/en\s+\/cfg\/veritmo\/last-uninstall\.json/);
  });

  it('after the server stops, the page asks for the outcome and says it is done', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      await open();
      await click('[data-testid=to-choose]');
      await click('[data-testid=to-confirm]');
      await planFlush(plan({ mode: 'all', everything: true, stops_server: true, items: ['model/sd-1-5/'] }));
      await click('[data-testid=remove]');
      http.expectOne('/api/install/uninstall').flush({ state: 'scheduled', result_file: '/cfg/veritmo/last-uninstall.json' }, { status: 202, statusText: 'Accepted' });
      await settle();
      expect(q('[data-testid=final-finished]')).toBeNull();
      await vi.advanceTimersByTimeAsync(2000);
      http.expectOne('/api/install/uninstall/result').flush('', { status: 404, statusText: 'Not Found' }); // the server is going down
      await vi.advanceTimersByTimeAsync(2000);
      http.expectOne('/api/install/uninstall/result').flush({ at: 'x', removed_files: 21970, freed_bytes: 115_100_000_000, kept: [] });
      await settle();
      expect(q('[data-testid=final-finished]')!.textContent).toContain('21970');
      expect(q('[data-testid=final-stops]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a removal that stops the server and whose answer is lost is not an error: the final screen says the server stopped', async () => {
    await open();
    await click('[data-testid=to-choose]');
    await click('[data-testid=to-confirm]');
    await planFlush(plan({ mode: 'all', everything: true, stops_server: true, items: ['model/sd-1-5/'] }));
    await click('[data-testid=remove]');
    http.expectOne('/api/install/uninstall').error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    await settle();
    expect(q('[data-testid=final-lost]')).not.toBeNull();
    expect(q('[data-testid=installation-problem]')).toBeNull();
    expect(q('[data-testid=step-final]')).not.toBeNull();
  });

  it('models only: the answer is the final screen with what was removed and freed', async () => {
    await open();
    await click('[data-testid=to-choose]');
    await click('[data-testid=to-confirm]');
    await planFlush(plan());
    await click('[data-testid=remove]');
    http.expectOne('/api/install/uninstall').flush({ state: 'done', removed_files: 1, freed_bytes: 4_000_000_000, kept: [] });
    await settle();
    expect(q('[data-testid=final-done]')!.textContent).toContain('4.0 GB');
    expect(q('[data-testid=final-stops]')).toBeNull();
  });

  it('plan-changed shows the new plan and removes nothing', async () => {
    await open();
    await click('[data-testid=to-choose]');
    await click('[data-testid=to-confirm]');
    await planFlush(plan());
    await click('[data-testid=remove]');
    http.expectOne('/api/install/uninstall').flush({ error: { code: 'plan-changed', message: 'changed' }, plan: plan({ plan_id: 'p2', freed_bytes: 1_000_000_000 }) }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(q('[data-testid=plan-changed]')).not.toBeNull();
    expect(q('[data-testid=plan-freed]')!.textContent).toContain('1.0 GB');
    expect(q('[data-testid=final-done]')).toBeNull();
  });

  it('a refusal (busy) is a plain message on the screen where the person is', async () => {
    await open();
    await click('[data-testid=to-choose]');
    await click('[data-testid=to-confirm]');
    await planFlush(plan({ stops_server: true }));
    await click('[data-testid=remove]');
    http.expectOne('/api/install/uninstall').flush({ error: { code: 'busy', message: 'busy' } }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(q('[data-testid=step-confirm]')).not.toBeNull();
    expect(q('[data-testid=installation-problem]')!.textContent).toContain('en cola o en marcha');
  });

  it('Choose what to remove needs an item ticked and sends its keys', async () => {
    await open();
    await click('[data-testid=to-choose]');
    (q('[data-testid=mode-custom] input') as HTMLInputElement).click();
    await settle();
    expect((q('[data-testid=to-confirm]') as HTMLButtonElement).disabled).toBe(true);
    (q('[data-testid="pick-model/sd-1-5/"] input') as HTMLInputElement).click();
    await settle();
    await click('[data-testid=to-confirm]');
    const req = http.expectOne('/api/install/uninstall/plan');
    expect(req.request.body).toEqual({ mode: 'custom', keys: ['model/sd-1-5/'] });
    req.flush(plan({ mode: 'custom' }));
  });

  describe('the models that were already in the folder', () => {
    const FOUND = {
      dir: '/mnt/nas/models',
      items: [{ id: 'sd15', name: 'Stable Diffusion 1.5', size_bytes: 4_000_000_000 }],
      incomplete: [{ id: 'wan5b', name: 'Wan 2.2 5B', size_bytes: 3_000_000_000, missing: ['umt5.safetensors', 'vae.safetensors'] }],
      others_count: 12,
      others_bytes: 31_000_000_000,
      note: { es: 'Estos modelos no los instaló Veritmo: desinstalar nunca los borra.', en: 'Veritmo did not install these models: uninstalling never deletes them.' },
    };

    it('lists the complete ones, the incomplete ones with their missing files, the others counted, and says uninstalling never deletes them', async () => {
      await open({ ...INSTALLATION, found: FOUND });
      const block = q('[data-testid=found-models]')!;
      expect(block.textContent).toContain('/mnt/nas/models');
      expect(block.textContent).toContain('desinstalar nunca los borra');
      expect(q('[data-testid=found-items]')!.textContent).toContain('Stable Diffusion 1.5');
      expect(q('[data-testid=found-incomplete]')!.textContent).toContain('umt5.safetensors, vae.safetensors');
      expect(q('[data-testid=found-others]')!.textContent).toContain('12');
      expect(q('[data-testid=found-problem]')).toBeNull();
    });

    it('says when the folder was not read to the end, did not answer or is not there', async () => {
      await open({ ...INSTALLATION, found: { ...FOUND, partial: true } });
      expect(q('[data-testid=found-problem]')!.textContent).toContain('no se leyó hasta el final');
    });

    it('says the folder is not there when it is an unmounted network folder', async () => {
      await open({ ...INSTALLATION, found: { ...FOUND, items: [], incomplete: undefined, error: 'not_available' } });
      expect(q('[data-testid=found-problem]')!.textContent).toContain('no está ahora');
      expect(q('[data-testid=found-items]')).toBeNull();
    });

    it('draws nothing for a server that does not send it', async () => {
      await open();
      expect(q('[data-testid=found-models]')).toBeNull();
    });
  });
});
