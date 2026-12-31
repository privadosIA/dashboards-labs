import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LabWindowService } from '@lab/window-ui';
import { of } from 'rxjs';

import type { AssetKindListing, CatalogEntry, ModelFit } from '../../core/api.models';
import { fakeEngines } from '../../core/engines.fake';
import { EnginesStore } from '../../core/engines.store';
import { DownloadStreamService } from '../../core/download-stream.service';
import { fakeStorage } from '../../core/storage-fake';
import { ModelsPageComponent } from './models-page.component';

const ready: ModelFit = { status: 'ready', reasons: [] };
const fit = ready;
const noRam: ModelFit = {
  status: 'unfit',
  reasons: [{ code: 'no_ram', severity: 'blocks', text: { es: 'Falta RAM: pide 24 GB, hay 20', en: 'Not enough RAM: it asks for 24 GB, there are 20' }, detail: { needed_gb: 24, have_gb: 20 } }],
};
const unaccepted: ModelFit = {
  status: 'ready',
  reasons: [{ code: 'licence_unaccepted', severity: 'warn', text: { es: 'Licencia sin aceptar', en: 'Licence not accepted' }, detail: { licence_id: 'h3', commercial: 'conditions' } }],
};
const entry = (id: string, over: Partial<CatalogEntry> = {}): CatalogEntry =>
  ({ id, kind: 'model', name: id, description: 'd', size_bytes: 1_000_000, files: [{ name: `${id}.safetensors`, url: 'u' }], installed: false, ...over }) as CatalogEntry;
const kinds = (assets: AssetKindListing['assets'] = [], note?: Partial<AssetKindListing>): AssetKindListing[] => [
  { kind: 'model', dir: 'models', extensions: ['.safetensors'], assets },
  { kind: 'lora', dir: 'models/loras', extensions: ['.safetensors'], assets: [], ...note },
];

describe('ModelsPageComponent: what each model does on this machine', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ModelsPageComponent>;
  const root = () => fixture.nativeElement as HTMLElement;
  const q = (s: string) => root().querySelector(s) as HTMLElement | null;
  const settle = async () => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  };
  async function open(cat: CatalogEntry[], assets: AssetKindListing['assets'] = [], note?: Partial<AssetKindListing>): Promise<void> {
    fixture.detectChanges();
    http.expectOne('/api/assets').flush({ kinds: kinds(assets, note) });
    http.expectOne('/api/assets/catalog').flush({ entries: cat });
    http.expectOne('/api/downloads').flush({ downloads: [] });
    http.expectOne('/api/environment').flush({ binaries: [], models: [], voices: [], loras: [], gpus: [], tokens: { huggingface: false, civitai: false }, token_sources: {} });
    await settle();
  }

  beforeEach(async () => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('sessionStorage', fakeStorage());
    await TestBed.configureTestingModule({
      imports: [ModelsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: EnginesStore, useValue: fakeEngines() }, { provide: LabWindowService, useValue: { open: () => ({ afterClosed: () => of(undefined) }) } }],
    }).compileComponents();
    TestBed.inject(DownloadStreamService).connect = () => ({ close: () => undefined });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ModelsPageComponent);
  });
  afterEach(() => http.verify());

  it('says "Instalado · listo" for an installed model that is ready, with the icon', async () => {
    await open([entry('sd', { installed: true, fit: ready })]);
    const chip = q('[data-entry="sd"] [data-testid="fit-chip"]');
    expect(chip?.textContent).toContain('Instalado · listo');
    expect(chip?.querySelector('mat-icon')?.textContent).toContain('check_circle');
    expect(q('[data-entry="sd"] .entry__state')).toBeNull();
  });

  it('keeps the old "installed" mark for a server that sends no state', async () => {
    await open([entry('sd', { installed: true })]);
    expect(q('[data-entry="sd"] .entry__state')?.textContent).toContain('instalado');
    expect(q('[data-testid="fit-filter"]')).toBeNull();
  });

  it('says why an installed model will not run, with the numbers, in Spanish', async () => {
    await open([entry('big', { installed: true, fit: noRam })]);
    expect(q('[data-entry="big"] [data-testid="fit-reasons"]')?.textContent).toContain('Falta RAM: pide 24 GB, hay 20');
  });

  it('shows the state of an installed file too, by the file', async () => {
    await open([entry('sd', { fit: ready })], [{ name: 'sd.safetensors', size: 10, fit: noRam }]);
    expect(q('[data-testid="installed-section"] [data-testid="fit-chip"]')?.textContent).toContain('Instalado');
  });

  it('puts the one reason in the label of an installed model when one says it all, and keeps «no funcionará aquí» for several', async () => {
    const two: ModelFit = { status: 'unfit', reasons: [...noRam.reasons, { code: 'no_vram', severity: 'blocks', text: { es: 'No cabe en la tarjeta', en: 'Does not fit' } }] };
    await open([entry('one', { installed: true, fit: noRam }), entry('many', { installed: true, fit: two })]);
    expect(q('[data-entry="one"] [data-testid="fit-chip"]')?.textContent).toContain('Instalado · le falta RAM');
    expect(q('[data-entry="many"] [data-testid="fit-chip"]')?.textContent).toContain('Instalado · no funcionará aquí');
    expect(q('[data-entry="many"] [data-testid="fit-reasons"]')?.querySelectorAll('li')).toHaveLength(2);
  });

  it('says «nobody knows what it needs» once above the list of files, and each file keeps its label only', async () => {
    const unknown: ModelFit = { status: 'unknown', reasons: [{ code: 'unknown_requirements', severity: 'info', text: { es: 'No sabemos qué necesita este modelo: puede que no funcione.', en: 'We do not know what it needs.' } }] };
    await open([], [{ name: 'a.safetensors', size: 1, fit: unknown }, { name: 'b.safetensors', size: 1, fit: unknown }, { name: 'c.safetensors', size: 1, fit: unknown }]);
    const section = q('[data-testid="installed-section"]')!;
    expect(section.querySelectorAll('[data-testid="fit-unknown-note"]')).toHaveLength(1);
    expect(section.querySelector('[data-testid="fit-unknown-note"]')?.textContent).toContain('No sabemos qué necesita este modelo');
    expect(section.querySelectorAll('[data-testid="fit-chip"]')).toHaveLength(3);
    expect(section.querySelectorAll('[data-testid="fit-reasons"]')).toHaveLength(0);
    expect(section.textContent?.match(/No sabemos qué necesita/g)).toHaveLength(1);
  });

  it('shows one state for a package: the files that are part of it carry no state and show none', async () => {
    await open([], [{ name: 'heart-a.safetensors', size: 1, catalog_id: 'heartmula', fit }, { name: 'README.md', size: 1, catalog_id: 'heartmula', part_of: 'heartmula' }, { name: 'config.json', size: 1, catalog_id: 'heartmula', part_of: 'heartmula' }]);
    expect(q('[data-testid="installed-section"]')!.querySelectorAll('[data-testid="fit-chip"]')).toHaveLength(1);
  });

  it('filters what works here, says how many it leaves out and lets the person see them', async () => {
    await open([entry('a', { fit: ready }), entry('b', { fit: noRam }), entry('c', { fit: { status: 'tight', reasons: [] } }), entry('d', { fit: { status: 'unknown', reasons: [] } })]);
    expect(root().querySelectorAll('[data-entry]')).toHaveLength(4);
    (q('[data-testid="fit-only"] button') as HTMLElement).click();
    await settle();
    expect([...root().querySelectorAll('[data-entry]')].map((e) => e.getAttribute('data-entry'))).toEqual(['a', 'c']);
    expect(q('[data-testid="fit-count"]')?.textContent).toContain('2 funcionan aquí; quedan fuera 2');

    q('[data-testid="fit-left-out"]')?.click();
    await settle();
    expect([...root().querySelectorAll('[data-entry]')].map((e) => e.getAttribute('data-entry'))).toEqual(['a', 'c', 'd', 'b']);

    q('[data-testid="fit-left-out"]')?.click();
    await settle();
    expect(root().querySelectorAll('[data-entry]')).toHaveLength(2);
  });

  it('offers no button to see the left out ones when nothing is left out', async () => {
    await open([entry('a', { fit: ready })]);
    (q('[data-testid="fit-only"] button') as HTMLElement).click();
    await settle();
    expect(q('[data-testid="fit-left-out"]')).toBeNull();
    expect(q('[data-testid="fit-count"]')?.textContent).toContain('Los 1 funcionan');
  });

  it('says "licencia sin aceptar" with the button to read it, for a model already in the folder', async () => {
    const h3 = entry('h3', { installed: true, fit: unaccepted, licence: { id: 'h3', name: 'H3', accepted: false, commercial: 'conditions' } });
    await open([h3]);
    expect(q('[data-entry="h3"] [data-testid="fit-licence"]')?.textContent).toContain('Instalado · licencia sin aceptar');
    expect(q('[data-entry="h3"] [data-testid="fit-read-licence"]')).not.toBeNull();
    expect(q('[data-entry="h3"] [data-testid="fit-commercial"]')?.textContent).toContain('con condiciones');
  });

  it('shows the note of a kind in the language of the page, not the English one', async () => {
    await open([entry('a', { fit: ready })], [], { note: 'LoRAs are stored but not applied', note_text: { es: 'Los LoRA se guardan, no se aplican', en: 'LoRAs are stored but not applied' } });
    const tab = [...root().querySelectorAll('[role="tab"]')].find((t) => t.textContent?.includes('LoRA')) as HTMLElement | undefined;
    tab?.click();
    await settle();
    const notes = [...root().querySelectorAll('[data-testid="kind-note"]')].map((n) => n.textContent);
    expect(notes.join(' ')).toContain('Los LoRA se guardan, no se aplican');
    expect(notes.join(' ')).not.toContain('are stored');
  });
});
