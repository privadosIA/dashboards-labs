import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { UsageGroup, UsageReport } from '../../../core/api.models';
import { UsageStore } from '../usage.store';
import { UsageTablesComponent } from './usage-tables.component';

const t = { calls: 4, tokens_in: 1000, tokens_cached: 0, tokens_out: 200, duration_ms: 8000, errors: 1, cost_usd: 0.25 as number | null, estimated_calls: 0, remote_calls: 4, local_calls: 0 };
const g = (key: string, over: Partial<UsageGroup> = {}): UsageGroup => ({ key, ...t, ...over });
const noCompression = { count: 0, chars_in: 0, chars_out: 0, tokens_in: 0, tokens_out: 0, tokens_saved: 0, saved_pct: 0, saved_usd: 0, duration_ms: 0 };
const report = (over: Partial<UsageReport> = {}): UsageReport => ({
  totals: t, groups: [g('gpt-4.1'), g('some-new-model', { cost_usd: null })], without_price: [], compression: noCompression, all_local: false, prices_as_of: '2026-12-01', ...over,
});

function mount(r: UsageReport = report(), groups?: Partial<Record<'provider' | 'day' | 'task' | 'project', UsageGroup[] | null>>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const store = TestBed.inject(UsageStore);
  store.report.set(r);
  store.groups.set({
    provider: [g('openai', { label: 'OpenAI' })],
    day: [],
    task: [g('describe_image')],
    project: [g('demo-musica'), g('demo-video', { estimated_calls: 2 })],
    ...groups,
  });
  const fixture = TestBed.createComponent(UsageTablesComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

describe('UsageTablesComponent', () => {
  it('lists the projects with their calls, tokens, cost, time and errors', () => {
    const { q } = mount();
    const row = q('usage-row-project-demo-musica')!;
    const cells = Array.from(row.querySelectorAll('td')).map((c) => c.textContent!.trim());
    expect(cells).toEqual(['4', '1000', '200', expect.stringContaining('0,25'), '8 s', '1']);
    expect(q('usage-row-project-demo-video')).not.toBeNull();
    expect(q('usage-table-provider')!.textContent).toContain('OpenAI');
    expect(q('usage-table-task')!.textContent).toContain('Describir una imagen');
  });

  it('says "No price" in the cost cell of a model with a null cost, never 0', () => {
    const { q } = mount();
    expect(q('usage-row-model-some-new-model')!.querySelector('[data-testid=usage-cost-cell]')!.textContent).toContain('Sin precio');
    expect(q('usage-row-model-gpt-4.1')!.querySelector('[data-testid=usage-cost-cell]')!.textContent).not.toContain('Sin precio');
  });

  it('says "No price" in every table whose group has a null cost', () => {
    const { el } = mount(report(), { provider: [g('openai', { label: 'OpenAI', cost_usd: null })], task: [g('assistant', { cost_usd: null })], project: [g('p', { cost_usd: null })] });
    const cells = Array.from(el.querySelectorAll('[data-testid=usage-cost-cell]')).map((c) => c.textContent!.trim());
    expect(cells.filter((c) => c === 'Sin precio')).toHaveLength(4);
  });

  it('marks the rows whose tokens are estimated', () => {
    const { q } = mount();
    expect(q('usage-row-project-demo-video')!.textContent).toContain('estimados');
    expect(q('usage-row-project-demo-musica')!.textContent).not.toContain('estimados');
  });

  it('has no cost column when every call was local', () => {
    const { el } = mount(report({ all_local: true }));
    expect(el.querySelectorAll('[data-testid=usage-cost-cell]')).toHaveLength(0);
    expect(Array.from(el.querySelectorAll('th')).map((h) => h.textContent!.trim())).not.toContain('Coste');
  });

  it('shows the compression tables by engine and by result and a link to its statistics only when it ran', () => {
    const none = mount();
    expect(none.q('usage-compression')).toBeNull();
    const ran = mount(report({
      compression: {
        ...noCompression, count: 5, tokens_saved: 2000, saved_pct: 40, saved_usd: 0.01, service_stats: 'http://ctx.lan/stats',
        by_engine: [{ key: 'learned', ...noCompression, count: 3, tokens_saved: 1500, saved_pct: 45 }],
        by_result: [{ key: 'shrunk', ...noCompression, count: 4, tokens_saved: 2000, saved_pct: 40 }, { key: 'too_large', ...noCompression, count: 1 }],
      },
    }));
    expect(ran.q('usage-compression-engine')!.textContent).toContain('learned');
    expect(ran.q('usage-compression-result')!.textContent).toContain('Demasiado grande');
    const link = ran.q('usage-compression-stats') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('http://ctx.lan/stats');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});
