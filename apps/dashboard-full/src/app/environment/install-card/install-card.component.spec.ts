import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InstallInfo } from '../../core/api.models';
import { EnvironmentStore } from '../../core/environment.store';
import { InstallCardComponent } from './install-card.component';

const COMMAND = "veritmo setup --dir '/home/me/Veritmo'";
const SECRET_URL = 'http://127.0.0.1:41234/?t=secret-token';

describe('InstallCardComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<InstallCardComponent>;

  const q = (sel: string) => (fixture.nativeElement as HTMLElement).querySelector(sel) as HTMLElement | null;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function show(install?: InstallInfo): Promise<void> {
    TestBed.inject(EnvironmentStore).report.set({ binaries: [], models: [], voices: [], loras: [], gpus: [], ...(install ? { install } : {}) });
    fixture = TestBed.createComponent(InstallCardComponent);
    fixture.detectChanges();
    await settle();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [InstallCardComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('managed from the machine of the server: the button takes this tab to the page, and the address is not shown', async () => {
    await show({ managed: true, dir: '/home/me/Veritmo', command: COMMAND, can_open: true });
    expect(q('[data-testid=install-card]')).not.toBeNull();
    expect(q('[data-testid=install-command]')?.textContent).toContain(COMMAND);
    const goTo = vi.spyOn(fixture.componentInstance as unknown as { goTo(url: string): void }, 'goTo').mockImplementation(() => undefined);
    q('[data-testid=install-manage]')!.click();
    const req = http.expectOne('/api/install/manage');
    expect(req.request.method).toBe('POST');
    req.flush({ url: SECRET_URL });
    await settle();
    expect(goTo).toHaveBeenCalledWith(SECRET_URL);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('secret-token');
    expect(q('[data-testid=install-error]')).toBeNull();
  });

  it('managed but used from another machine: no button, only the command, which can be copied', async () => {
    await show({ managed: true, command: COMMAND, can_open: false });
    expect(q('[data-testid=install-manage]')).toBeNull();
    expect(q('[data-testid=install-command]')?.textContent).toContain(COMMAND);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    q('[data-testid=install-copy]')!.click();
    await settle();
    expect(writeText).toHaveBeenCalledWith(COMMAND);
  });

  it('not managed: the card does not appear', async () => {
    await show({ managed: false, command: COMMAND, can_open: true });
    expect(q('[data-testid=install-card]')).toBeNull();
  });

  it('a server that does not report the install: the card does not appear', async () => {
    await show();
    expect(q('[data-testid=install-card]')).toBeNull();
  });

  for (const [status, code, message] of [
    [403, 'forbidden', 'La petición no viene de la máquina del servidor.'],
    [409, 'conflict', 'Esta carpeta no es una instalación gestionada.'],
    [502, 'internal_error', 'La página no arrancó: falta el puerto.'],
  ] as const) {
    it(`a ${status} from the server is explained beside the button and the card keeps working`, async () => {
      await show({ managed: true, command: COMMAND, can_open: true });
      const goTo = vi.spyOn(fixture.componentInstance as unknown as { goTo(url: string): void }, 'goTo').mockImplementation(() => undefined);
      q('[data-testid=install-manage]')!.click();
      http.expectOne('/api/install/manage').flush({ error: { code, message } }, { status, statusText: code });
      await settle();
      expect(q('[data-testid=install-error]')?.textContent).toContain(message);
      expect(goTo).not.toHaveBeenCalled();
      expect(q('[data-testid=install-command]')?.textContent).toContain(COMMAND);
      expect((q('[data-testid=install-manage]') as HTMLButtonElement).disabled).toBe(false);
    });
  }

  it('an error without a body gets a generic message', async () => {
    await show({ managed: true, command: COMMAND, can_open: true });
    q('[data-testid=install-manage]')!.click();
    http.expectOne('/api/install/manage').flush('boom', { status: 500, statusText: 'x' });
    await settle();
    expect(q('[data-testid=install-error]')?.textContent?.trim().length).toBeGreaterThan(0);
  });
});
