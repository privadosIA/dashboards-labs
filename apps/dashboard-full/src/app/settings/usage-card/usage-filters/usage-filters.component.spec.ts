import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { dayAgo } from '../usage-format';
import { UsageStore } from '../usage.store';
import { UsageFiltersComponent } from './usage-filters.component';

const totals = { calls: 1, tokens_in: 1, tokens_cached: 0, tokens_out: 1, duration_ms: 1, errors: 0, cost_usd: 0, estimated_calls: 0, remote_calls: 0, local_calls: 1 };
const report = (groups: unknown[] = []) => ({ totals, groups, without_price: [], compression: { count: 0 }, all_local: true, prices_as_of: '2026-12-01' });

function mount() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const store = TestBed.inject(UsageStore);
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(UsageFiltersComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = () => {
    for (let p = http.match(() => true); p.length; p = http.match(() => true)) {
      p.forEach((r) => r.flush(r.request.url.endsWith('prices') ? { as_of: 'x', defaults: [], overrides: [], effective: [] } : report()));
    }
  };
  return { fixture, store, http, el, settle };
}

describe('UsageFiltersComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks the report with the last 7 days when that period is picked', () => {
    const { fixture, store, http, el, settle } = mount();
    store.toggle();
    settle();
    (el.querySelector('[data-testid=usage-period-7d] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const ask = http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model');
    expect(ask.request.params.get('from')).toBe(dayAgo(6));
    expect(ask.request.params.get('to')).toBe(dayAgo(0));
    ask.flush(report());
    settle();
  });

  it('shows the two days only for a custom period, and asks with them', () => {
    const { fixture, store, http, el, settle } = mount();
    store.toggle();
    settle();
    expect(el.querySelector('[data-testid=usage-from]')).toBeNull();
    (el.querySelector('[data-testid=usage-period-custom] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    settle();
    const from = el.querySelector('[data-testid=usage-from]') as HTMLInputElement;
    from.value = '2026-12-01';
    from.dispatchEvent(new Event('change'));
    const ask = http.expectOne((r) => r.url === '/api/usage' && r.params.get('group') === 'model');
    expect(ask.request.params.get('from')).toBe('2026-12-01');
    ask.flush(report());
    settle();
  });

  it('asks nothing and says so when the first day is after the last one', () => {
    const { fixture, store, http, el, settle } = mount();
    store.toggle();
    settle();
    store.filters.update((f) => ({ ...f, period: 'custom', from: '2026-12-09', to: '2026-12-01' }));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=usage-period-invalid]')).not.toBeNull();
    store.setFilters({ model: 'x' });
    http.expectNone((r) => r.url === '/api/usage');
  });

  it('offers the options the reports showed and the seven tasks', () => {
    const { fixture, store, el } = mount();
    store.projects.set(['demo-musica']);
    store.providers.set([{ id: 'openai', label: 'OpenAI' }]);
    store.models.set(['gpt-4.1']);
    fixture.detectChanges();
    for (const id of ['usage-project', 'usage-provider', 'usage-model', 'usage-task']) expect(el.querySelector(`[data-testid="${id}"]`)).not.toBeNull();
    (el.querySelector('[data-testid=usage-provider] .mat-mdc-select-trigger') as HTMLElement).click();
    fixture.detectChanges();
    const options = Array.from(document.querySelectorAll('mat-option')).map((o) => o.textContent!.trim());
    expect(options).toEqual(expect.arrayContaining(['Esta máquina', 'Las remotas', 'OpenAI']));
  });
});
