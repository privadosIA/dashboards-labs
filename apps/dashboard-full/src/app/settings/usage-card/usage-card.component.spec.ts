import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { UsageCardComponent } from './usage-card.component';

const totals = { calls: 6, tokens_in: 1000, tokens_cached: 0, tokens_out: 200, duration_ms: 8000, errors: 0, cost_usd: 0.5, estimated_calls: 0, remote_calls: 3, local_calls: 3 };
const none = { count: 0, chars_in: 0, chars_out: 0, tokens_in: 0, tokens_out: 0, tokens_saved: 0, saved_pct: 0, saved_usd: 0, duration_ms: 0 };
const report = (calls = 6) => ({ totals: { ...totals, calls }, groups: [{ key: 'gpt-4.1', ...totals }], without_price: [], compression: none, all_local: false, prices_as_of: '2026-12-01' });
const prices = { as_of: '2026-12-01', defaults: [], overrides: [], effective: [{ model: 'gpt-4.1', input: 2, output: 8 }] };

function mount() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(UsageCardComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const settle = (answer: (r: TestRequest) => unknown = () => report()) => {
    for (let p = http.match(() => true); p.length; p = http.match(() => true)) p.forEach((r) => r.flush(r.request.url.endsWith('prices') ? prices : (answer(r) as object)));
    fixture.detectChanges();
  };
  return { fixture, http, el, q, settle };
}

describe('UsageCardComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('is closed on arrival and asks nothing of the server', () => {
    const { q, http } = mount();
    expect(q('usage-toggle')!.getAttribute('aria-expanded')).toBe('false');
    expect(q('usage-body')).toBeNull();
    http.expectNone((r) => r.url.startsWith('/api/usage'));
  });

  it('reads the report once when it is opened and draws the tiles, charts, tables and prices', () => {
    const { fixture, q, http, settle } = mount();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    expect(q('usage-toggle')!.getAttribute('aria-expanded')).toBe('true');
    http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model').flush(report());
    settle();
    expect(q('usage-tiles')).not.toBeNull();
    expect(q('usage-charts')).not.toBeNull();
    expect(q('usage-tables')).not.toBeNull();
    expect(q('usage-prices')).not.toBeNull();
    expect(q('usage-csv')).not.toBeNull();
    expect(q('usage-forget')).not.toBeNull();
  });
});

describe('UsageCardComponent: coming and going', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('does not ask again when it is closed and opened again', () => {
    const { fixture, q, http, settle } = mount();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    settle();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    expect(q('usage-body')).toBeNull();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    expect(q('usage-tiles')).not.toBeNull();
    http.expectNone((r) => r.url.startsWith('/api/usage'));
  });

  it('shows a failure in the block, without a toast, with a way to try again', () => {
    const { fixture, q, http, settle } = mount();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/usage').flush({ error: { code: 'x', message: 'boom' } }, { status: 500, statusText: 'x' });
    http.match((r) => r.url === '/api/usage/prices').forEach((r) => r.flush(prices));
    fixture.detectChanges();
    expect(q('usage-error')).not.toBeNull();
    expect(q('usage-tiles')).toBeNull();
    q('usage-retry')!.click();
    settle();
    expect(q('usage-error')).toBeNull();
    expect(q('usage-tiles')).not.toBeNull();
  });

  it('says there is nothing in the period instead of drawing empty charts', () => {
    const { fixture, q, settle } = mount();
    q('usage-toggle')!.click();
    fixture.detectChanges();
    settle(() => report(0));
    expect(q('usage-empty')).not.toBeNull();
    expect(q('usage-charts')).toBeNull();
    expect(q('usage-prices')).not.toBeNull();
  });
});
