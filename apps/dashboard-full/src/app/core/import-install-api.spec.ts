import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';

describe('ApiService: installing what an opened file needs', () => {
  let http: HttpTestingController;
  let api: ApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });
  afterEach(() => http.verify());

  it('sends the install with only what it is given, quietly', () => {
    api.installImport({ install_id: 'plan-1', accept_licences: ['lic-a'], confirm_urls: [], client: 'dashboard-full' }).subscribe();
    const req = http.expectOne('/api/import/install');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ install_id: 'plan-1', accept_licences: ['lic-a'], confirm_urls: [], client: 'dashboard-full' });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ downloads: [], skipped: [] }, { status: 202, statusText: 'Accepted' });
  });

  it('makes the plan again with the addresses given, quietly, with no file and no query', () => {
    let answer: unknown;
    api.planImport('plan-1', { 'ltx.safetensors': 'https://huggingface.co/acme/ltx/blob/main/ltx.safetensors' }).subscribe((a) => (answer = a));
    const req = http.expectOne('/api/import/plan');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ install_id: 'plan-1', urls: { 'ltx.safetensors': 'https://huggingface.co/acme/ltx/blob/main/ltx.safetensors' } });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ install: { install: [], disk_bytes: 0, fits: true }, install_id: 'plan-1', skipped: [{ item: 'x', reason: 'no' }] });
    expect((answer as { skipped: unknown[] }).skipped).toHaveLength(1);
  });

  it('carries urls in the install only when it is given them', () => {
    api.installImport({ install_id: 'plan-1', accept_licences: [], confirm_urls: ['https://huggingface.co/a/b/resolve/main/c'], urls: { c: 'https://huggingface.co/a/b/blob/main/c' } }).subscribe();
    const req = http.expectOne('/api/import/install');
    expect(req.request.body.urls).toEqual({ c: 'https://huggingface.co/a/b/blob/main/c' });
    req.flush({ downloads: [], skipped: [] }, { status: 202, statusText: 'Accepted' });
  });

  it('gives the file name in the query when the file is dropped by name, and not otherwise', () => {
    const file = new File([new Uint8Array(4)], 'x.safetensors');
    api.dropImportFile('plan-1', file, 'ltx.safetensors').subscribe();
    const named = http.expectOne((r) => r.url === '/api/import/drop');
    expect(named.request.params.get('name')).toBe('ltx.safetensors');
    named.flush({ name: 'ltx.safetensors', sha256: 'ab', unverified: true });
    api.dropImportFile('plan-1', file).subscribe();
    const plain = http.expectOne((r) => r.url === '/api/import/drop');
    expect(plain.request.params.has('name')).toBe(false);
    plain.flush({ name: 'a', sha256: 'b' });
  });

  it('drops a file as an octet-stream body with the plan in the query, and answers the progress and the result', () => {
    const file = new File([new Uint8Array(4)], 'lora.safetensors');
    const events: unknown[] = [];
    api.dropImportFile('plan 1', file).subscribe((e) => events.push(e));
    const req = http.expectOne((r) => r.url === '/api/import/drop');
    expect(req.request.params.get('install_id')).toBe('plan 1');
    expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(req.request.body).toBe(file);
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.event({ type: 1, loaded: 2, total: 4 } as never);
    req.flush({ name: 'lora.safetensors', sha256: 'ab' });
    expect(events).toEqual([{ type: 'progress', loaded: 2, total: 4 }, { type: 'done', result: { name: 'lora.safetensors', sha256: 'ab' } }]);
  });

  it('saves the hosts as the whole list in the settings, quietly', () => {
    api.putImportHosts(['models.example.org']).subscribe();
    const req = http.expectOne('/api/settings');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ import_hosts: ['models.example.org'] });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ ollama: {}, import_hosts: ['models.example.org'] });
  });

  it('asks where a missing file is only when called, quietly, and makes the list of a Go null a list', () => {
    http.expectNone('/api/import/find');
    api.findImport('i1').subscribe((a) => expect(a.needs[0].suggestions).toEqual([]));
    const req = http.expectOne('/api/import/find');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ install_id: 'i1' });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ install_id: 'i1', needs: [{ file: 'a.safetensors', suggestions: null, note: 'nobody has it' }] });
  });

  it('sends `sources` only when a site was named, in the order given, and never an empty list', () => {
    api.findImport('i1', ['huggingface', 'civitai']).subscribe();
    const both = http.expectOne('/api/import/find');
    expect(both.request.body).toEqual({ install_id: 'i1', sources: ['huggingface', 'civitai'] });
    both.flush({ install_id: 'i1', needs: [] });
    api.findImport('i1', []).subscribe();
    const none = http.expectOne('/api/import/find');
    expect(none.request.body).toEqual({ install_id: 'i1' });
    none.flush({ install_id: 'i1', needs: [] });
  });

  it('sends the installed equivalent as `use` only when it was chosen, and the addresses only when there are some', () => {
    api.planImport('i1', {}, { 'ltx.safetensors': 'ltx-2.3-q4' }).subscribe();
    const chosen = http.expectOne('/api/import/plan');
    expect(chosen.request.body).toEqual({ install_id: 'i1', use: { 'ltx.safetensors': 'ltx-2.3-q4' } });
    chosen.flush({ install: { install: [], disk_bytes: 0, fits: true }, install_id: 'i1', again: 'x: 1', skipped: [] });
    api.planImport('i1', { 'a.safetensors': 'https://huggingface.co/o/r/resolve/main/a.safetensors' }).subscribe();
    const given = http.expectOne('/api/import/plan');
    expect(given.request.body).toEqual({ install_id: 'i1', urls: { 'a.safetensors': 'https://huggingface.co/o/r/resolve/main/a.safetensors' } });
    given.flush({ install: { install: [], disk_bytes: 0, fits: true }, install_id: 'i1', skipped: [] });
  });

  it('turns the search on and off in the settings, alone and quietly', () => {
    api.putImportSearch(false).subscribe();
    const req = http.expectOne('/api/settings');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ import_search: false });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ ollama: {}, import_search: false });
  });

  it('asks the zip export without the recipe only for a zip', () => {
    api.exportProject('p', 'zip', 'en', true).subscribe();
    expect(http.expectOne((r) => r.url.startsWith('/api/projects/p/export')).request.url).toBe('/api/projects/p/export?format=zip&lang=en&strip=true');
    api.exportProject('p', 'zip', 'en', 'all').subscribe();
    expect(http.expectOne((r) => r.url.includes('strip=all')).request.url).toContain('format=zip');
    api.exportProject('p', 'zip', 'en').subscribe();
    expect(http.expectOne((r) => r.url.startsWith('/api/projects/p/export')).request.url).not.toContain('strip');
    api.exportProject('p', 'dataset', 'en', true).subscribe();
    expect(http.expectOne((r) => r.url.startsWith('/api/projects/p/export')).request.url).not.toContain('strip');
  });
});
