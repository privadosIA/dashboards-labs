import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { UsageGroup } from '../../../core/api.models';
import { UsageStore } from '../usage.store';
import { UsageChartsComponent } from './usage-charts.component';

const t = { calls: 1, tokens_in: 100, tokens_cached: 0, tokens_out: 50, duration_ms: 4000, errors: 0, cost_usd: 0 as number | null, estimated_calls: 0, remote_calls: 0, local_calls: 1 };
const g = (key: string, over: Partial<UsageGroup> = {}): UsageGroup => ({ key, ...t, ...over });
const report = (groups: UsageGroup[], all_local = false) => ({
  totals: t, groups, without_price: [], compression: { count: 0, chars_in: 0, chars_out: 0, tokens_in: 0, tokens_out: 0, tokens_saved: 0, saved_pct: 0, saved_usd: 0, duration_ms: 0 }, all_local, prices_as_of: '2026-12-01',
});

function mount(opts: { models?: UsageGroup[]; allLocal?: boolean; days?: UsageGroup[] | null; providers?: UsageGroup[] | null; tasks?: UsageGroup[] | null } = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const store = TestBed.inject(UsageStore);
  store.report.set(report(opts.models ?? [g('gpt-4.1', { cost_usd: 1.5 }), g('some-new-model', { cost_usd: null }), g('gemma4:26b')], opts.allLocal));
  store.groups.set({
    provider: opts.providers === undefined ? [g('openai', { label: 'OpenAI', cost_usd: 1.5 }), g('ollama', { label: 'Ollama' })] : opts.providers,
    day: opts.days === undefined ? [g('2026-12-11'), g('2026-12-12', { calls: 5 })] : opts.days,
    task: opts.tasks === undefined ? [g('assistant', { duration_ms: 9000 })] : opts.tasks,
    project: [],
  });
  const fixture = TestBed.createComponent(UsageChartsComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

describe('UsageChartsComponent', () => {
  it('draws the cost and the tokens per model and per provider, the calls per day and the time per task, each with an accessible label', () => {
    const { el, q } = mount();
    for (const id of ['usage-chart-cost-model', 'usage-chart-cost-provider', 'usage-chart-tokens-model', 'usage-chart-tokens-provider', 'usage-chart-days', 'usage-chart-time-task']) expect(q(id)).not.toBeNull();
    const labels = Array.from(el.querySelectorAll('mo-bar-chart svg')).map((s) => s.getAttribute('aria-label'));
    expect(labels).toEqual(['Coste por modelo', 'Coste por proveedor', 'Tokens por modelo', 'Tokens por proveedor', 'Llamadas por día', 'Tiempo por tarea']);
  });

  it('leaves a model with no price out of the cost bars and names it as "No price", never as a bar of 0', () => {
    const { q } = mount();
    const bars = Array.from(q('usage-chart-cost-model')!.querySelectorAll('g.row')).map((b) => b.getAttribute('aria-label'));
    expect(bars).toHaveLength(2);
    expect(bars.join()).not.toContain('some-new-model');
    expect(q('usage-chart-cost-model-unpriced')!.textContent).toContain('Sin precio');
    expect(q('usage-chart-cost-model-unpriced')!.textContent).toContain('some-new-model');
  });

  it('draws no cost chart when every call was local', () => {
    const { q } = mount({ allLocal: true });
    expect(q('usage-chart-cost-model')).toBeNull();
    expect(q('usage-chart-cost-provider')).toBeNull();
    expect(q('usage-chart-tokens-model')).not.toBeNull();
  });

  it('leaves out only the chart whose call failed and says so', () => {
    const { q } = mount({ days: null });
    expect(q('usage-chart-days')).toBeNull();
    expect(q('usage-chart-days-failed')).not.toBeNull();
    expect(q('usage-chart-time-task')).not.toBeNull();
    expect(q('usage-chart-tokens-model')).not.toBeNull();
  });
});
