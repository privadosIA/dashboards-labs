import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LabWindowService } from '@lab/window-ui';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';
import { of } from 'rxjs';

import type { CatalogEntry, RecipeModel } from '../../../core/api.models';
import { ModelsStore } from '../../../core/models.store';
import { RecipeModelsComponent, entryFor, stateView } from './recipe-models.component';

const h3 = (id: string, file: string): CatalogEntry =>
  ({ id, kind: 'video', name: id, description: '', size_bytes: 1, files: [{ name: file, url: 'u' }], installed: false, licence_id: 'minimax-h3-community', licence: { id: 'minimax-h3-community', accepted: false } }) as CatalogEntry;

const models: RecipeModel[] = [
  { file: 'a.safetensors', role: 'checkpoint', state: 'present' },
  { file: 'wan.gguf', role: 'model', state: 'missing', catalog_id: 'wan5b', name: 'Wan 2.2 5B' },
  { file: 'private.safetensors', state: 'unknown' },
  { file: 'h3.gguf', role: 'model', state: 'licence', licence: 'minimax-h3-community' },
];

describe('RecipeModelsComponent', () => {
  const open = vi.fn();
  const start = vi.fn();

  function mount(list = models) {
    open.mockReset();
    start.mockReset().mockResolvedValue({});
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TicketService, useValue: { withTicket: (u: string) => u } },
        { provide: LabWindowService, useValue: { open } },
        { provide: ModelsStore, useValue: { start } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RecipeModelsComponent);
    fixture.componentRef.setInput('models', list);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const row = (file: string) => el.querySelector(`[data-file="${file}"]`) as HTMLElement;
    return { fixture, http, el, row };
  }
  const settle = async (fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('points a model the install plan lists as outside the catalog to the plan, with no catalog link, no licence button and no "catalog did not say" note', () => {
    const list: RecipeModel[] = [
      { file: 'style.safetensors', role: 'lora', state: 'licence', licence: 'hf:acme/styles' },
      { file: 'open.safetensors', role: 'checkpoint', state: 'missing' },
      { file: 'other.safetensors', state: 'missing' },
    ];
    open.mockReset();
    const { fixture, row } = mount(list);
    fixture.componentRef.setInput('listed', ['style.safetensors', 'open.safetensors']);
    fixture.detectChanges();
    for (const file of ['style.safetensors', 'open.safetensors']) {
      expect(row(file).querySelector('[data-testid="model-below"]')?.textContent).toContain('Lo que necesita');
      expect(row(file).querySelector('a, button')).toBeNull();
    }
    expect(row('other.safetensors').querySelector('[data-testid="model-below"]')).toBeNull();
  });

  it('tells each state in words and gives each its action', () => {
    const { row } = mount();
    expect(row('a.safetensors').textContent).toContain('Instalado');
    expect(row('wan.gguf').textContent).toContain('Sin instalar');
    expect(row('private.safetensors').textContent).toContain('No está en el catálogo');
    expect(row('h3.gguf').textContent).toContain('licencia');
    expect(row('a.safetensors').querySelector('a, button')).toBeNull();
  });

  it('links a model that is not installed to its entry of the models page', () => {
    const { row } = mount();
    const link = row('wan.gguf').querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toContain('/models');
    expect(link.getAttribute('href')).toContain('entry=wan5b');
  });

  it('shows an unknown state as the server sent it', () => {
    expect(stateView('mystery').text).toBe('mystery');
    const { row } = mount([{ file: 'x.bin', state: 'mystery' }]);
    expect(row('x.bin').textContent).toContain('mystery');
  });

  it('opens the licence of the entry that has the file and installs it with the licence id after the tick', async () => {
    const { fixture, http, row } = mount();
    open.mockReturnValue({ afterClosed: () => of('minimax-h3-community') });
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [h3('other-h3', 'o.gguf'), h3('h3-ref', 'h3.gguf')] });
    await settle(fixture);
    expect(open.mock.calls[0][1].data.entry.id).toBe('h3-ref');
    expect(start).toHaveBeenCalledWith({ id: 'h3-ref', accept_licence: 'minimax-h3-community' });
    expect(row('h3.gguf').textContent).toContain('Descarga iniciada');
  });

  it('asks for nothing when the licence dialog is closed without the tick', async () => {
    const { fixture, http, row } = mount();
    open.mockReturnValue({ afterClosed: () => of(undefined) });
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [h3('h3-ref', 'h3.gguf')] });
    await settle(fixture);
    expect(start).not.toHaveBeenCalled();
    expect(row('h3.gguf').querySelector('[data-testid=model-accept]')).not.toBeNull();
  });

  it('says the licence id when the catalog has no entry with it', async () => {
    const { fixture, http, row } = mount();
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [] });
    await settle(fixture);
    expect(open).not.toHaveBeenCalled();
    expect(row('h3.gguf').querySelector('[data-testid=model-no-entry]')?.textContent).toContain('minimax-h3-community');
  });

  it('accepts the licence of a model that is already installed without downloading anything', async () => {
    const { fixture, http, row } = mount();
    open.mockReturnValue({ afterClosed: () => of('minimax-h3-community') });
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [{ ...h3('h3-ref', 'h3.gguf'), installed: true }] });
    await fixture.whenStable();
    const req = http.expectOne('/api/licences/minimax-h3-community/accept');
    expect(req.request.body).toEqual({ accept_licence: 'minimax-h3-community' });
    req.flush({ licence: { id: 'minimax-h3-community', accepted: true } });
    await settle(fixture);
    expect(start).not.toHaveBeenCalled();
    expect(row('h3.gguf').querySelector('[data-testid=model-accepted]')).not.toBeNull();
  });

  it('records nothing when the licence of an installed model is closed without the tick', async () => {
    const { fixture, http, row } = mount();
    open.mockReturnValue({ afterClosed: () => of(undefined) });
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [{ ...h3('h3-ref', 'h3.gguf'), installed: true }] });
    await settle(fixture);
    http.expectNone('/api/licences/minimax-h3-community/accept');
    expect(start).not.toHaveBeenCalled();
  });

  it('shows the server\'s reason when the acceptance is refused', async () => {
    const { fixture, http, el, row } = mount();
    open.mockReturnValue({ afterClosed: () => of('minimax-h3-community') });
    (row('h3.gguf').querySelector('[data-testid=model-accept]') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({ entries: [{ ...h3('h3-ref', 'h3.gguf'), installed: true }] });
    await fixture.whenStable();
    http.expectOne('/api/licences/minimax-h3-community/accept').flush({ error: { message: 'no catalog entry asks for it' } }, { status: 404, statusText: 'Not Found' });
    await settle(fixture);
    expect(el.querySelector('[data-testid=models-failed]')?.textContent).toContain('no catalog entry asks for it');
    expect(row('h3.gguf').querySelector('[data-testid=model-accept]')).not.toBeNull();
  });

  it('prefers the entry the server names, then the one that has the file', () => {
    const entries = [h3('a', 'a.gguf'), h3('b', 'b.gguf')];
    expect(entryFor(entries, { file: 'a.gguf', state: 'licence', licence: 'minimax-h3-community', catalog_id: 'b' })?.id).toBe('b');
    expect(entryFor(entries, { file: 'b.gguf', state: 'licence', licence: 'minimax-h3-community' })?.id).toBe('b');
    expect(entryFor(entries, { file: 'z.gguf', state: 'licence', licence: 'minimax-h3-community', catalog_id: 'b' })?.id).toBe('b');
    expect(entryFor(entries, { file: 'z.gguf', state: 'licence', licence: 'minimax-h3-community' })?.id).toBe('a');
    expect(entryFor(entries, { file: 'z.gguf', state: 'licence', licence: 'another' })).toBeUndefined();
  });
});
