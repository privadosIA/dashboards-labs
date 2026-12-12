import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { UsageReport } from '../../../core/api.models';
import { UsageStore } from '../usage.store';
import { UsageTilesComponent } from './usage-tiles.component';

const base: UsageReport = {
  totals: { calls: 30, tokens_in: 52000, tokens_cached: 4500, tokens_out: 14000, duration_ms: 305_000, errors: 2, cost_usd: 0.1234, estimated_calls: 4, remote_calls: 14, local_calls: 16 },
  groups: [],
  without_price: [],
  compression: { count: 0, chars_in: 0, chars_out: 0, tokens_in: 0, tokens_out: 0, tokens_saved: 0, saved_pct: 0, saved_usd: 0, duration_ms: 0 },
  all_local: false,
  prices_as_of: '2026-12-01',
};

function mount(report: UsageReport) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const store = TestBed.inject(UsageStore);
  store.report.set(report);
  const fixture = TestBed.createComponent(UsageTilesComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, store, el, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

describe('UsageTilesComponent', () => {
  it('shows the cost, the tokens, the calls, the time and the errors, saying the cost is the remote calls only', () => {
    const { q } = mount(base);
    expect(q('usage-tile-cost')!.textContent).toContain('0,1234');
    expect(q('usage-tile-cost')!.textContent).toContain('solo las remotas');
    expect(q('usage-tile-tokens')!.textContent).toContain('66.000');
    expect(q('usage-tile-calls')!.textContent).toContain('30');
    expect(q('usage-tile-time')!.textContent).toContain('5 min 05 s');
    expect(q('usage-tile-errors')!.textContent).toContain('2');
    expect(q('usage-tile-compression')).toBeNull();
  });

  it('says the tokens are estimated for the calls whose provider reported none', () => {
    const { q } = mount(base);
    expect(q('usage-estimated')!.textContent).toContain('estimados');
    expect(q('usage-estimated')!.textContent).toContain('4');
    const none = mount({ ...base, totals: { ...base.totals, estimated_calls: 0 } });
    expect(none.q('usage-estimated')).toBeNull();
  });

  it('says "No price" instead of 0 when the cost is null, and lists the models with no price with a link to set it', () => {
    const { q, store } = mount({ ...base, totals: { ...base.totals, cost_usd: null }, without_price: [{ model: 'some-new-model', provider_id: 'openai', calls: 3 }] });
    expect(q('usage-tile-cost')!.textContent).toContain('Sin precio');
    expect(q('usage-tile-cost')!.textContent).not.toMatch(/0,00/);
    expect(q('usage-without-price')!.textContent).toContain('some-new-model');
    (q('usage-price-link-some-new-model') as HTMLButtonElement).click();
    expect(store.priceFocus()).toEqual({ model: 'some-new-model', provider: 'openai', wasClosed: true });
  });

  it('shows what the compression saved only when it ran', () => {
    const { q } = mount({ ...base, compression: { ...base.compression, count: 6, saved_pct: 41.25, tokens_saved: 3200, saved_usd: 0.0064 } });
    expect(q('usage-tile-compression')!.textContent).toContain('41,3 %');
    expect(q('usage-tile-compression')!.textContent).toContain('3200');
    expect(q('usage-tile-compression')!.textContent).toContain('0,0064');
  });

  it('says every call was local and draws no cost, no "No price" and no money when all were', () => {
    const { q } = mount({ ...base, all_local: true, totals: { ...base.totals, cost_usd: 0, remote_calls: 0, local_calls: 30 }, without_price: [{ model: 'x', calls: 1 }], compression: { ...base.compression, count: 2, saved_pct: 30, tokens_saved: 100, saved_usd: 0 } });
    expect(q('usage-all-local')).not.toBeNull();
    expect(q('usage-tile-cost')).toBeNull();
    expect(q('usage-without-price')).toBeNull();
    expect(q('usage-tile-compression')!.textContent).not.toContain('$');
    expect(q('usage-tile-tokens')).not.toBeNull();
  });
});
