import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { ShareService } from '../../core/share.service';
import { UsageStore } from './usage.store';
import { dayAgo } from './usage-format';

const totals = { calls: 3, tokens_in: 10, tokens_cached: 0, tokens_out: 5, duration_ms: 100, errors: 0, cost_usd: 0.5, estimated_calls: 0, remote_calls: 1, local_calls: 2 };
const report = (groups: unknown[] = []) => ({ totals, groups, without_price: [], compression: { count: 0 }, all_local: false, prices_as_of: '2026-12-01' });
const prices = { as_of: '2026-12-01', defaults: [], overrides: [], effective: [] };

function setup() {
  const saveBlob = vi.fn();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }, { provide: ShareService, useValue: { saveBlob } }],
  });
  return { store: TestBed.inject(UsageStore), http: TestBed.inject(HttpTestingController), saveBlob };
}
const usageCalls = (http: HttpTestingController) => http.match((r) => r.url === '/api/usage');
/** Answers everything asked, and what the answers make the store ask in turn, with an empty report. */
function settle(http: HttpTestingController, answer: (group: string | null) => object = () => report()): void {
  for (let pending = http.match(() => true); pending.length; pending = http.match(() => true)) {
    pending.filter((r) => !r.cancelled).forEach((r) => r.flush(r.request.url.endsWith('prices') ? prices : answer(r.request.params.get('group'))));
  }
}

describe('UsageStore', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks nothing until the card is opened, and opens once', () => {
    const { store, http } = setup();
    expect(usageCalls(http)).toHaveLength(0);
    store.open();
    const first = http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model');
    first.flush(report([{ key: 'gpt-4.1', ...totals }]));
    for (const g of ['provider', 'day', 'task', 'project']) http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === g).flush(report([{ key: g + '-x', ...totals }]));
    http.expectOne((r) => r.url === '/api/usage/prices').flush(prices);
    expect(store.loading()).toBe(false);
    store.open();
    expect(usageCalls(http)).toHaveLength(0);
    expect(store.opened()).toBe(true);
  });

  it('opens the prices section when a tile points at a model, and says it was folded only the first time', () => {
    const { store } = setup();
    expect(store.sections()).toEqual({ charts: true, data: false, prices: false });
    store.focusPrice('some-new-model', 'openai');
    expect(store.sections().prices).toBe(true);
    expect(store.priceFocus()).toEqual({ model: 'some-new-model', provider: 'openai', wasClosed: true });
    store.focusPrice('another');
    expect(store.priceFocus()?.wasClosed).toBe(false);
    store.toggleSection('prices');
    expect(store.sections().prices).toBe(false);
  });

  it('asks again with the matching parameters when a filter changes', () => {
    const { store, http } = setup();
    store.open();
    settle(http);
    store.setFilters({ period: '7d', provider: 'openai', task: 'assistant' });
    const asks = usageCalls(http);
    expect(asks).toHaveLength(1);
    expect(asks[0].request.params.get('from')).toBe(dayAgo(6));
    expect(asks[0].request.params.get('to')).toBe(dayAgo(0));
    expect(asks[0].request.params.get('provider')).toBe('openai');
    expect(asks[0].request.params.get('task')).toBe('assistant');
    settle(http);
  });

  it('turns this machine and the remote ones into the remote parameter, and a custom period into its two days', () => {
    const { store } = setup();
    store.filters.update((f) => ({ ...f, provider: 'local' }));
    expect(store.query().remote).toBe(false);
    store.filters.update((f) => ({ ...f, provider: 'remote', period: 'custom', from: '2026-12-01', to: '2026-12-05' }));
    expect(store.query()).toEqual({ remote: true, from: '2026-12-01', to: '2026-12-05' });
    store.filters.update((f) => ({ ...f, from: '2026-12-09' }));
    expect(store.periodInvalid()).toBe(true);
  });

  it('keeps the options of the selects when a narrowed report shows fewer', () => {
    const { store, http } = setup();
    store.open();
    settle(http, (g) =>
      g === 'model' ? report([{ key: 'a', ...totals }, { key: 'b', ...totals }])
      : g === 'project' ? report([{ key: 'p1', ...totals }, { key: 'p2', ...totals }])
      : g === 'provider' ? report([{ key: 'openai', label: 'OpenAI', ...totals }])
      : report());
    store.setFilters({ model: 'a', project: 'p1' });
    settle(http, (g) => report([{ key: g === 'project' ? 'p1' : g === 'provider' ? 'openai' : 'a', ...totals }]));
    expect(store.models()).toEqual(['a', 'b']);
    expect(store.projects()).toEqual(['p1', 'p2']);
    expect(store.providers()).toEqual([{ id: 'openai', label: 'OpenAI' }]);
  });

  it('shows a failure of the report with a way to try again, and a failing secondary call only leaves its own chart out', () => {
    const { store, http } = setup();
    store.open();
    http.expectOne((r) => r.url === '/api/usage').flush({ error: {} }, { status: 500, statusText: 'x' });
    http.expectOne((r) => r.url === '/api/usage/prices').flush(prices);
    expect(store.failed()).toBe(true);
    expect(store.loading()).toBe(false);
    store.load();
    http.expectOne((r) => r.url === '/api/usage').flush(report());
    const rest = usageCalls(http);
    rest.find((r) => r.request.params.get('group') === 'day')!.flush({}, { status: 500, statusText: 'x' });
    rest.filter((r) => r.request.params.get('group') !== 'day').forEach((r) => r.flush(report([{ key: 'z', ...totals }])));
    http.expectOne((r) => r.url === '/api/usage/prices').flush(prices);
    expect(store.failed()).toBe(false);
    expect(store.groups().day).toBeNull();
    expect(store.groups().task).toHaveLength(1);
  });

  it('ignores an answer that a newer ask has replaced', () => {
    const { store, http } = setup();
    store.open();
    const old = http.expectOne((r) => r.url === '/api/usage');
    store.load();
    const fresh = http.match((r) => r.url === '/api/usage');
    old.flush(report([{ key: 'old', ...totals }]));
    expect(store.report()).toBeNull();
    fresh[0].flush(report([{ key: 'fresh', ...totals }]));
    expect(store.report()?.groups[0].key).toBe('fresh');
    settle(http);
  });

  it('saves the CSV it fetched under a fixed name, or says it could not', () => {
    const { store, http, saveBlob } = setup();
    store.downloadCsv();
    http.expectOne((r) => r.url === '/api/usage/export.csv').flush(new Blob(['x']));
    expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), 'veritmo-usage.csv');
    store.downloadCsv();
    http.expectOne((r) => r.url === '/api/usage/export.csv').flush(new Blob(['no']), { status: 500, statusText: 'x' });
    expect(store.notice()?.kind).toBe('error');
    expect(store.exporting()).toBe(false);
  });
});
