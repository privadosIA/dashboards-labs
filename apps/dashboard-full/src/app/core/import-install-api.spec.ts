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
