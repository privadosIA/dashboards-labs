import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';

import { AgeModel, AgeModelsResponse, AgeVerificationJob } from '../../core/api.models';
import { AgeModelCardComponent } from './age-model-card.component';

const model = (over: Partial<AgeModel>): AgeModel => ({ provider: 'ollama', provider_name: 'Ollama', model: 'm', installed: true, fits: true, local: true, chosen: false, ...over });
const GEMMA = model({ model: 'gemma4:26b', size_bytes: 17_000_000_000, verified_by: 'project' });
const QWEN = model({ model: 'qwen3-vl:8b', size_bytes: 6_100_000_000 });
const BIG = model({ model: 'llava:34b', fits: false });
const CLOUD = model({ provider: 'cloud', provider_name: 'Cloud', model: 'vision-1', local: false });
const list = (models: AgeModel[], over: Partial<AgeModelsResponse> = {}): AgeModelsResponse => ({ models, chosen: null, verification: null, verify_calls: 78, ...over });
const job = (over: Partial<AgeVerificationJob>): AgeVerificationJob => ({ provider: 'ollama', model: 'qwen3-vl:8b', state: 'running', done: 0, total: 78, ...over });
const PASSED = (m: string, provider = 'ollama') => job({ provider, model: m, state: 'done', done: 78, result: { provider, model: m, passed: true, groups: [] } });
const NOT_PASSED = job({
  state: 'done',
  done: 78,
  result: { provider: 'ollama', model: 'qwen3-vl:8b', passed: false, groups: [{ group: 'child', right: 9, of: 9 }, { group: 'teen', right: 12, of: 15 }] },
});

describe('AgeModelCardComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AgeModelCardComponent>;
  let el: HTMLElement;
  let accept = true;
  let asked: { title?: string; detail?: string }[] = [];

  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const all = (id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
  const settle = async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    for (let i = 0; i < 8; i++) await Promise.resolve();
    fixture.detectChanges();
  };
  /** The card asks for the models, then for the providers (a hint about those with no vision model). */
  const open = async (res: AgeModelsResponse, providers: unknown[] = []) => {
    fixture = TestBed.createComponent(AgeModelCardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/assist/age-models').flush(res);
    await settle();
    http.expectOne('/api/providers').flush({ providers });
    await settle();
  };
  const optionOf = (name: string) => all('age-model-option').find((o) => o.textContent?.includes(name)) as HTMLElement;
  const useOf = (name: string) => optionOf(name).querySelector('[data-testid="age-model-use"]') as HTMLButtonElement;

  beforeEach(() => {
    accept = true;
    asked = [];
    TestBed.configureTestingModule({
      imports: [AgeModelCardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ConfirmService,
          useValue: {
            ask: (r: { question: string; detail?: string }) => {
              asked.push({ title: r.question, detail: r.detail });
              return Promise.resolve({ confirmed: accept, option: false });
            },
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('draws one list with the models that see pictures, grouped by where they run, with what each one needs said', async () => {
    await open(list([{ ...GEMMA, chosen: true }, QWEN, BIG, CLOUD], { chosen: { provider: 'ollama', model: 'gemma4:26b' } }));
    expect(all('age-model-group').map((g) => g.textContent?.trim())).toEqual(['Ollama', 'Cloud']);
    expect(all('age-model-option')).toHaveLength(4);
    expect(optionOf('gemma4:26b').textContent).toContain('en uso');
    expect(optionOf('gemma4:26b').textContent).toContain('17');
    expect(optionOf('qwen3-vl:8b').textContent).toContain('sin probar todavía');
    expect(optionOf('qwen3-vl:8b').textContent).toContain('Probar y usar');
    expect(optionOf('llava:34b').textContent).toContain('no cabe ahora');
    expect(useOf('llava:34b').disabled).toBe(true);
    expect(optionOf('vision-1').textContent).toContain('en otro ordenador');
    expect(q('age-model-rule')?.textContent).toContain('no se puede desactivar');
    expect(q('age-model-automatic')?.textContent).toContain('Automático');
  });

  it('is not drawn on a server without the route', async () => {
    fixture = TestBed.createComponent(AgeModelCardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/assist/age-models').flush({ error: { code: 'not_found', message: 'x' } }, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(el.querySelector('mo-panel')).toBeNull();
    http.expectNone('/api/providers');
  });

  it('chooses a model that passed in one step, with no test and no question for one on this computer', async () => {
    const gemma = { ...GEMMA };
    await open(list([gemma, { ...QWEN, verified_by: 'here' }]));
    useOf('qwen3-vl:8b').click();
    await settle();
    const put = http.expectOne('/api/settings');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ age_check_model: { provider: 'ollama', model: 'qwen3-vl:8b' } });
    put.flush({ ollama: {} });
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([gemma, { ...QWEN, verified_by: 'here', chosen: true }], { chosen: { provider: 'ollama', model: 'qwen3-vl:8b' } }));
    await settle();
    expect(asked).toEqual([]);
    expect(optionOf('qwen3-vl:8b').textContent).toContain('en uso');
    expect(q('age-model-automatic')?.querySelector('[data-testid="age-model-use-automatic"]')).not.toBeNull();
  });

  it('tests a model that was not tested yet, shows the answers so far and leaves it chosen when it passes', async () => {
    await open(list([GEMMA, QWEN]));
    useOf('qwen3-vl:8b').click();
    await settle();
    http.expectOne('/api/assist/age-models/verify').flush(job({ done: 0 }), { status: 202, statusText: 'Accepted' });
    await settle();
    expect(q('age-model-progress')?.textContent).toContain('0 de 78');
    expect(optionOf('gemma4:26b').querySelector<HTMLButtonElement>('[data-testid="age-model-use"]')?.disabled).toBe(true); // one test at a time
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, QWEN], { verification: job({ done: 39 }) }));
    await settle();
    expect(q('age-model-progress')?.textContent).toContain('39 de 78');
    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, { ...QWEN, verified_by: 'here' }], { verification: PASSED('qwen3-vl:8b') }));
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, { ...QWEN, verified_by: 'here' }], { verification: PASSED('qwen3-vl:8b') })); // the look at the end of the test
    await settle();
    const put = http.expectOne('/api/settings');
    expect(put.request.body).toEqual({ age_check_model: { provider: 'ollama', model: 'qwen3-vl:8b' } });
    put.flush({ ollama: {} });
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, { ...QWEN, verified_by: 'here', chosen: true }], { chosen: { provider: 'ollama', model: 'qwen3-vl:8b' } }));
    await settle();
    expect(q('age-model-progress')).toBeNull();
    expect(optionOf('qwen3-vl:8b').textContent).toContain('en uso');
  });

  it('says how many it got right in each group when a test does not pass, saves nothing and keeps the choice of before', async () => {
    await open(list([{ ...GEMMA, chosen: true }, QWEN], { chosen: { provider: 'ollama', model: 'gemma4:26b' } }));
    useOf('qwen3-vl:8b').click();
    await settle();
    http.expectOne('/api/assist/age-models/verify').flush(job({}), { status: 202, statusText: 'Accepted' });
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    const after = list([{ ...GEMMA, chosen: true }, QWEN], { chosen: { provider: 'ollama', model: 'gemma4:26b' }, verification: NOT_PASSED });
    http.expectOne('/api/assist/age-models').flush(after);
    await settle();
    http.expectOne('/api/assist/age-models').flush(after);
    await settle();
    http.expectNone('/api/settings'); // not saved
    expect(q('age-model-failed')?.textContent).toContain('no pasó la prueba');
    expect(all('age-model-group-result').map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Niños9 de 9', 'Adolescentes12 de 15']); // the two spans sit side by side in a flex row
    expect(optionOf('gemma4:26b').textContent).toContain('en uso');
    expect(q('age-model-progress')).toBeNull();
  });

  it('asks in words before a model on another computer and saves it only if the person accepts, after accepting the provider', async () => {
    const cloud = { ...CLOUD, verified_by: 'here' as const };
    await open(list([GEMMA, cloud]));
    accept = false;
    useOf('vision-1').click();
    await settle();
    expect(asked[0].title).toContain('fuera de este ordenador');
    expect(asked[0].detail).toContain('antes de saber quién sale');
    expect(asked[0].detail).not.toContain('Se prueba primero'); // it passed already
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, cloud])); // put the list back where it was
    await settle();
    http.expectNone('/api/providers/cloud/acknowledge');
    http.expectNone('/api/settings');

    accept = true;
    useOf('vision-1').click();
    await settle();
    http.expectOne('/api/providers/cloud/acknowledge').flush({});
    await settle();
    const put = http.expectOne('/api/settings');
    expect(put.request.body).toEqual({ age_check_model: { provider: 'cloud', model: 'vision-1' } });
    put.flush({ ollama: {} });
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, { ...cloud, chosen: true }], { chosen: { provider: 'cloud', model: 'vision-1' } }));
    await settle();
    expect(optionOf('vision-1').textContent).toContain('en uso');
  });

  it('says the test costs money before testing a model on another computer', async () => {
    await open(list([GEMMA, CLOUD]));
    accept = false;
    useOf('vision-1').click();
    await settle();
    expect(asked[0].detail).toContain('Se prueba primero: unas 78 llamadas');
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, CLOUD]));
    await settle();
    http.expectNone('/api/assist/age-models/verify');
  });

  it('shows the server\'s reason when it refuses the choice and goes back to what is saved', async () => {
    await open(list([GEMMA, { ...QWEN, verified_by: 'here' }]));
    useOf('qwen3-vl:8b').click();
    await settle();
    http.expectOne('/api/settings').flush({ error: { code: 'unprocessable', message: 'qwen3-vl:8b has not passed the age test (again)' } }, { status: 422, statusText: 'Unprocessable Entity' });
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, QWEN]));
    await settle();
    expect(q('age-model-error')?.textContent).toContain('has not passed the age test (again)');
  });

  it('goes back to the automatic choice', async () => {
    await open(list([{ ...GEMMA, chosen: true }], { chosen: { provider: 'ollama', model: 'gemma4:26b' } }));
    (q('age-model-use-automatic') as HTMLButtonElement).click();
    await settle();
    const put = http.expectOne('/api/settings');
    expect(put.request.body).toEqual({ age_check_model: { model: '' } });
    put.flush({ ollama: {} });
    await settle();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA]));
    await settle();
    expect(q('age-model-automatic')?.textContent).toContain('en uso');
  });

  it('picks up a test that was running when the card opened, and does not save anything when it ends', async () => {
    fixture = TestBed.createComponent(AgeModelCardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/assist/age-models').flush(list([GEMMA, QWEN], { verification: job({ done: 20 }) }));
    await settle();
    http.expectOne('/api/providers').flush({ providers: [] });
    await settle();
    expect(q('age-model-progress')?.textContent).toContain('20 de 78');
    await vi.advanceTimersByTimeAsync(1000);
    const ended = list([GEMMA, { ...QWEN, verified_by: 'here' }], { verification: PASSED('qwen3-vl:8b') });
    http.expectOne('/api/assist/age-models').flush(ended);
    await settle();
    http.expectOne('/api/assist/age-models').flush(ended);
    await settle();
    http.expectNone('/api/settings');
    expect(q('age-model-progress')).toBeNull();
    expect(optionOf('qwen3-vl:8b').textContent).toContain('pasó la prueba');
  });

  it('with nothing set up it says so and links to where the providers are added', async () => {
    await open(list([]));
    expect(q('age-model-empty')?.textContent).toContain('No se encontró ningún modelo');
    expect(q('age-model-providers')).not.toBeNull();
  });

  it('names a provider that has no vision model and so cannot check an age', async () => {
    await open(list([GEMMA]), [
      { id: 'ollama', name: 'Ollama', builtin: true, vision_model: '' },
      { id: 'lan', name: 'LM Studio', builtin: false, vision_model: '' },
      { id: 'cloud', name: 'Cloud', builtin: false, vision_model: 'vision-1' },
    ]);
    expect(all('age-model-no-vision').map((p) => p.textContent)).toEqual([expect.stringContaining('LM Studio no tiene un modelo de visión')]);
  });
});
