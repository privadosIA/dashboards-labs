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

  it('opens on arrival, with no button to press, and reads the report once', () => {
    const { q, http, settle } = mount();
    expect(q('usage-toggle')).toBeNull();
    expect(q('usage-body')).not.toBeNull();
    const asks = http.match((r) => r.url === '/api/usage' && r.params.get('group') === 'model');
    expect(asks).toHaveLength(1);
    asks[0].flush(report());
    settle();
    http.expectNone((r) => r.url === '/api/usage' && r.params.get('group') === 'model');
  });

  it('draws the tiles, charts, tables and prices', () => {
    const { http, q, settle } = mount();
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

describe('UsageCardComponent: sections', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('starts with the charts open and the data behind them and the prices folded, and each one folds on its own', () => {
    const { fixture, http, q, settle } = mount();
    http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model').flush(report());
    settle();
    const open = (k: string) => q(`usage-section-toggle-${k}`)!.getAttribute('aria-expanded');
    expect([open('charts'), open('data'), open('prices')]).toEqual(['true', 'false', 'false']);
    q('usage-section-toggle-prices')!.click();
    q('usage-section-toggle-charts')!.click();
    fixture.detectChanges();
    expect([open('charts'), open('data'), open('prices')]).toEqual(['false', 'false', 'true']);
  });

  it('keeps the prices in the page when they are folded, so what was typed and not saved is not lost', () => {
    const { fixture, http, q, settle } = mount();
    http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model').flush(report());
    settle();
    q('usage-section-toggle-prices')!.click();
    fixture.detectChanges();
    q('usage-price-add')!.click();
    fixture.detectChanges();
    q('usage-section-toggle-prices')!.click();
    fixture.detectChanges();
    expect(q('usage-prices-save')).not.toBeNull();
    expect((q('usage-prices-save') as HTMLButtonElement).disabled).toBe(true); // a row added and still empty: nothing to save yet
    q('usage-section-toggle-prices')!.click();
    fixture.detectChanges();
    expect(q('usage-prices')!.querySelectorAll('[data-testid=usage-price-model]')).toHaveLength(1);
  });

  it('has the prices section even when the period has no calls, and no charts or data then', () => {
    const { q, settle } = mount();
    settle(() => report(0));
    expect(q('usage-section-toggle-prices')).not.toBeNull();
    expect(q('usage-section-toggle-charts')).toBeNull();
    expect(q('usage-section-toggle-data')).toBeNull();
  });
});

describe('UsageCardComponent: failing and empty', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows a failure in the block, without a toast, with a way to try again', () => {
    const { fixture, q, http, settle } = mount();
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
    const { q, settle } = mount();
    settle(() => report(0));
    expect(q('usage-empty')).not.toBeNull();
    expect(q('usage-charts')).toBeNull();
    expect(q('usage-prices')).not.toBeNull();
  });
});
