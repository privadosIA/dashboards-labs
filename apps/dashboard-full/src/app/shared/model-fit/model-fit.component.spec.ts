import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServerConnection } from '@lab/server-connection';
import { LabWindowService } from '@lab/window-ui';
import { of } from 'rxjs';

import type { CatalogLicence, ModelFit, ModelFitReason } from '../../core/api.models';
import { ModelFitComponent } from './model-fit.component';

const reason = (code: string, over: Partial<ModelFitReason> = {}): ModelFitReason =>
  ({ code, severity: 'blocks', text: { es: `es ${code}`, en: `en ${code}` }, ...over }) as ModelFitReason;
const LICENCE: CatalogLicence = { id: 'minimax-h3-community', name: 'MiniMax H3', accepted: false, commercial: 'conditions' };
const open = vi.fn();

function mount(inputs: { fit?: ModelFit; installed?: boolean; licence?: CatalogLicence; compact?: boolean }) {
  open.mockReset();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideServerConnection({ lang: 'es' }), { provide: LabWindowService, useValue: { open } }],
  });
  const fixture = TestBed.createComponent(ModelFitComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, http: TestBed.inject(HttpTestingController), q: (s: string) => el.querySelector(s) as HTMLElement | null };
}

describe('ModelFitComponent', () => {
  it('draws nothing for a model with no state (an older server)', () => {
    expect(mount({}).q('[data-testid="model-fit"]')).toBeNull();
  });

  it('says a ready installed model with an icon and a word', () => {
    const { q } = mount({ fit: { status: 'ready', reasons: [] }, installed: true });
    expect(q('[data-testid="fit-chip"]')?.textContent).toContain('Instalado · listo');
    expect(q('[data-testid="fit-chip"] mat-icon')?.textContent).toContain('check_circle');
    expect(q('[data-testid="fit-reasons"]')).toBeNull();
  });

  it('lists every reason in the page language, the program first, and links the setup', () => {
    const fit: ModelFit = {
      status: 'unfit',
      reasons: [
        reason('missing_program', { text: { es: 'Falta el programa sd-ideogram', en: 'x' }, detail: { setup_feature: 'pictures.ideogram' } }),
        reason('no_vram', { text: { es: 'No cabe en la tarjeta', en: 'y' } }),
      ],
    };
    const { el, q } = mount({ fit, installed: true });
    const items = [...el.querySelectorAll('[data-testid="fit-reasons"] li')].map((li) => li.textContent);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('Falta el programa sd-ideogram');
    expect(q('[data-testid="fit-setup-link"]')?.getAttribute('href')).toContain('/setup/#feature=pictures.ideogram');
  });

  it('links an age judge that is missing to Settings > Assistant', () => {
    const { q } = mount({ fit: { status: 'ready', reasons: [reason('no_age_judge', { severity: 'warn' })] } });
    expect(q('[data-testid="fit-age-link"]')?.getAttribute('href')).toBe('/settings/assistant#age-model');
  });

  it('shows only the first reason when compact', () => {
    const { el } = mount({ fit: { status: 'unfit', reasons: [reason('no_ram'), reason('no_vram')] }, compact: true });
    expect(el.querySelectorAll('[data-testid="fit-reasons"] li')).toHaveLength(1);
  });

  it('says the licence is not accepted, with commercial use and a button, and keeps it out of the reasons', () => {
    const fit: ModelFit = { status: 'ready', reasons: [reason('licence_unaccepted', { severity: 'warn', detail: { licence_id: 'minimax-h3-community' } })] };
    const { q } = mount({ fit, installed: true, licence: LICENCE });
    expect(q('[data-testid="fit-licence"]')?.textContent).toContain('Instalado · licencia sin aceptar');
    expect(q('[data-testid="fit-commercial"]')?.textContent).toContain('con condiciones');
    expect(q('[data-testid="fit-read-licence"]')).not.toBeNull();
    expect(q('[data-testid="fit-reasons"]')).toBeNull();
  });

  it('has no button when the terms did not come with the model', () => {
    const fit: ModelFit = { status: 'ready', reasons: [reason('licence_unaccepted', { severity: 'warn', detail: { licence_id: 'x' } })] };
    expect(mount({ fit, installed: true }).q('[data-testid="fit-read-licence"]')).toBeNull();
  });

  it('sends nothing until the person accepts in the window, then records it and says so', async () => {
    const fit: ModelFit = { status: 'ready', reasons: [reason('licence_unaccepted', { severity: 'warn', detail: { licence_id: 'minimax-h3-community' } })] };
    const { fixture, http, q } = mount({ fit, installed: true, licence: LICENCE });
    open.mockReturnValue({ afterClosed: () => of(undefined) });
    const done = vi.fn();
    fixture.componentInstance.accepted.subscribe(done);
    q('[data-testid="fit-read-licence"]')?.click();
    await fixture.whenStable();
    http.expectNone((r) => r.url.includes('/licences/'));
    expect(done).not.toHaveBeenCalled();

    open.mockReturnValue({ afterClosed: () => of('minimax-h3-community') });
    q('[data-testid="fit-read-licence"]')?.click();
    await new Promise((r) => setTimeout(r));
    const req = http.expectOne((r) => r.url.endsWith('/licences/minimax-h3-community/accept'));
    expect(req.request.body).toEqual({ accept_licence: 'minimax-h3-community' });
    req.flush({ licence: { id: 'minimax-h3-community', accepted: true } });
    await fixture.whenStable();
    expect(done).toHaveBeenCalledWith('minimax-h3-community');
  });

  it('says why when the server refuses the acceptance, and stays unaccepted', async () => {
    const fit: ModelFit = { status: 'ready', reasons: [reason('licence_unaccepted', { severity: 'warn', detail: { licence_id: 'minimax-h3-community' } })] };
    const { fixture, http, q } = mount({ fit, installed: true, licence: LICENCE });
    open.mockReturnValue({ afterClosed: () => of('minimax-h3-community') });
    const done = vi.fn();
    fixture.componentInstance.accepted.subscribe(done);
    q('[data-testid="fit-read-licence"]')?.click();
    await new Promise((r) => setTimeout(r));
    http.expectOne((r) => r.url.endsWith('/accept')).flush({ error: { code: 'invalid_request', message: 'the server said no' } }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('[data-testid="fit-failed"]')?.textContent).toContain('the server said no');
    expect(done).not.toHaveBeenCalled();
  });
});
