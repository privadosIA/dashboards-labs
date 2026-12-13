import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';

describe('ApiService: what the language models cost', () => {
  let http: HttpTestingController;
  let api: ApiService;
  const quiet = (context: HttpContext) => context.get(SKIP_ERROR_TOAST) === true;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (url: string) => url } }],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });
  afterEach(() => http.verify());

  it('asks for the report with only the filters that are set, remote as true or false', () => {
    api.getUsage({ from: '2026-12-01', to: '2026-12-12', provider: 'openai', remote: false, project: '', model: undefined, group: 'model' }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/usage');
    expect(req.request.params.keys().sort()).toEqual(['from', 'group', 'provider', 'remote', 'to']);
    expect(req.request.params.get('remote')).toBe('false');
    expect(quiet(req.request.context)).toBe(true);
    req.flush({});
  });

  it('asks for the whole report when nothing is set', () => {
    api.getUsage().subscribe();
    expect(http.expectOne('/api/usage').request.params.keys()).toEqual([]);
  });

  it('fetches the CSV as a blob with the filters and without a group', () => {
    let blob: Blob | undefined;
    api.getUsageCsv({ task: 'assistant', group: 'day' }).subscribe((b) => (blob = b));
    const req = http.expectOne((r) => r.url === '/api/usage/export.csv');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.params.get('task')).toBe('assistant');
    expect(req.request.params.has('group')).toBe(false);
    req.flush(new Blob(['time,task\n']));
    expect(blob).toBeInstanceOf(Blob);
  });

  it('reads and replaces the prices the person set, and recalculates and forgets on purpose', () => {
    let page: unknown;
    api.getUsagePricesPage({ limit: 10, offset: 20, q: 'gpt', sort: 'provider' }).subscribe((p) => (page = p));
    const get = http.expectOne((r) => r.url === '/api/usage/prices');
    expect(get.request.params.keys().sort()).toEqual(['limit', 'offset', 'q', 'sort']);
    expect(get.request.params.get('offset')).toBe('20');
    get.flush({ as_of: '2026-12-12', defaults: [], overrides: [{ model: 'mine', input: 1, output: 2 }], effective: [{ model: 'gpt-4.1', input: 2, output: 8 }] }, { headers: { 'X-Total-Count': '41' } });
    expect(page).toMatchObject({ total: 41, items: [{ model: 'gpt-4.1' }], prices: { overrides: [{ model: 'mine' }] } });
    api.putUsagePrices([{ model: 'm', input: 1, output: 2 }]).subscribe();
    const put = http.expectOne('/api/usage/prices');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ prices: [{ model: 'm', input: 1, output: 2 }] });
    expect(quiet(put.request.context)).toBe(true);
    put.flush({ as_of: 'x', defaults: [], overrides: [], effective: [] });
    api.recalculateUsage().subscribe();
    const re = http.expectOne('/api/usage/recalculate');
    expect(re.request.method).toBe('POST');
    re.flush({ recalculated: 3 });
    api.forgetUsage('2026-11-01').subscribe();
    const del = http.expectOne((r) => r.url === '/api/usage');
    expect(del.request.method).toBe('DELETE');
    expect(del.request.params.get('before')).toBe('2026-11-01');
    del.flush({ deleted: 5 });
  });
});
