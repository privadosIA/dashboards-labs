import { provideHttpClient } from '@angular/common/http';
import { ConfirmService } from '@lab/confirm-ui';
import { fakeConfirm, settleConfirm } from '@lab/confirm-ui/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TicketService } from '@lab/server-connection';
import { of } from 'rxjs';

import { UsagePrices } from '../../../core/api.models';
import { UsageStore } from '../usage.store';
import { UsagePricesComponent } from './usage-prices.component';

const prices: UsagePrices = {
  as_of: '2026-12-01',
  note: 'Check them against the provider.',
  defaults: [],
  overrides: [{ model: 'mine', input: 1, output: 2 }],
  effective: [
    { provider: 'openai', model: 'gpt-4.1', input: 2, cached_input: 0.5, output: 8 },
    { provider: 'gemini', model: 'gemini-new', input: 0.3, output: 2.5, until: '2026-12-31', then: { input: 1, output: 5 } },
    { model: 'mine', input: 1, output: 2, custom: true },
  ],
};

function mount(confirm = true, list: UsagePrices = prices) {
  const ask = fakeConfirm(confirm);
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }, { provide: ConfirmService, useValue: ask.service }],
  });
  TestBed.overrideComponent(UsagePricesComponent, { add: { providers: [{ provide: ConfirmService, useValue: ask.service }] } });
  const store = TestBed.inject(UsageStore);
  store.prices.set(list);
  store.pricesPager.items.set(list.effective);
  store.pricesPager.total.set(list.effective.length);
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(UsagePricesComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  return { fixture, store, http, el, q, ask, type };
}

describe('UsagePricesComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the date and the note of the table beside it and marks the prices that are the person\'s own', () => {
    const { q, el } = mount();
    expect(q('usage-prices-asof')!.textContent).toContain('2026-12-01');
    expect(q('usage-prices-note')!.textContent).toContain('Check them against the provider.');
    expect(el.querySelectorAll('[data-testid=usage-price-mine]')).toHaveLength(1);
    expect(el.querySelectorAll('[data-testid=usage-price-ships]')).toHaveLength(2);
    expect(q('usage-price-row-gemini-new')!.textContent).toContain('hasta 2026-12-31');
  });

  it('saves only the prices that are the person\'s own, the shipped one they edited included', () => {
    const { fixture, store, http, q, type } = mount();
    const row = q('usage-price-row-gpt-4.1')!;
    type(row.querySelector('[data-testid=usage-price-output]') as HTMLInputElement, '9');
    expect(q('usage-prices-save')!.hasAttribute('disabled')).toBe(false);
    q('usage-prices-save')!.click();
    const put = http.expectOne('/api/usage/prices');
    expect(put.request.body).toEqual({
      prices: [{ model: 'mine', input: 1, output: 2 }, { model: 'gpt-4.1', provider: 'openai', input: 2, cached_input: 0.5, output: 9 }],
    });
    put.flush({ ...prices, overrides: [{ model: 'mine', input: 1, output: 2 }] });
    // the page is read again, because the prices that are in use may have changed
    http.expectOne((r) => r.method === 'GET' && r.url === '/api/usage/prices').flush(prices, { headers: { 'X-Total-Count': '3' } });
    fixture.detectChanges();
    expect(store.notice()?.kind).toBe('info');
    expect(store.prices()?.overrides).toHaveLength(1);
    expect(q('usage-prices-save')!.hasAttribute('disabled')).toBe(true);
  });

  it('adds a model for the person to fill, and refuses a price below 0 before sending', () => {
    const { fixture, http, q, el, type } = mount();
    q('usage-price-add')!.click();
    fixture.detectChanges();
    type(q('usage-price-model') as HTMLInputElement, 'some-new-model');
    const added = el.querySelectorAll('tbody tr')[0];
    type(added.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '-1');
    type(added.querySelector('[data-testid=usage-price-output]') as HTMLInputElement, '2');
    expect(q('usage-prices-invalid')!.textContent).toContain('some-new-model');
    expect(q('usage-prices-save')!.hasAttribute('disabled')).toBe(true);
    q('usage-prices-save')!.click();
    http.expectNone((r) => r.method === 'PUT');
    type(added.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '1');
    expect(q('usage-prices-invalid')).toBeNull();
  });

  it('asks for the output price when it is missing', () => {
    const { fixture, q, el, type } = mount();
    q('usage-price-add')!.click();
    fixture.detectChanges();
    type(q('usage-price-model') as HTMLInputElement, 'x');
    const added = el.querySelectorAll('tbody tr')[0];
    type(added.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '1');
    expect(q('usage-prices-invalid')!.textContent).toContain('falta');
  });

  it('shows the server\'s reason when it refuses the prices', () => {
    const { fixture, http, q, type } = mount();
    type(q('usage-price-row-gpt-4.1')!.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '3');
    q('usage-prices-save')!.click();
    http.expectOne('/api/usage/prices').flush({ error: { code: 'invalid_request', message: 'prices[0].input: a number from 0 to 10000' } }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(q('usage-prices-error')!.textContent).toContain('prices[0].input: a number from 0 to 10000');
  });

  it('removes only a price of the person\'s own', () => {
    const { fixture, q, el } = mount();
    expect(q('usage-price-row-gpt-4.1')!.querySelector('[data-testid=usage-price-remove]')).toBeNull();
    (q('usage-price-row-mine')!.querySelector('[data-testid=usage-price-remove]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=usage-price-row-mine]')).toBeNull();
  });

  it('adds the row of the model the "No price" tile sent it for, ready to fill, when the server has no price for it', async () => {
    const { fixture, store, q, http } = mount();
    store.focusPrice('some-new-model', 'openai');
    fixture.detectChanges();
    expect(store.priceFocus()).toBeNull();
    const ask = http.expectOne((r) => r.url === '/api/usage/prices' && r.params.get('q') === 'some-new-model');
    ask.flush({ ...prices, effective: [] }, { headers: { 'X-Total-Count': '0' } });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('usage-price-row-some-new-model')).not.toBeNull();
  });

  it('recalculates the history once, after saying why, and not when the person closes the dialog', async () => {
    const yes = mount(true);
    yes.q('usage-recalculate')!.click();
    await settleConfirm();
    expect(yes.ask.requests).toHaveLength(1);
    expect(yes.ask.requests[0]).toMatchObject({ detail: expect.stringContaining('no reescribe') });
    yes.http.expectOne('/api/usage/recalculate').flush({ recalculated: 7 });
    expect(yes.store.notice()?.text).toContain('7');
    yes.http.match(() => true);
  });

  it('does not call the server when the confirmation is closed', async () => {
    const no = mount(false);
    no.q('usage-recalculate')!.click();
    await settleConfirm();
    no.http.expectNone('/api/usage/recalculate');
  });
  describe('paging', () => {
    const rowsOf = (el: HTMLElement) => Array.from(el.querySelectorAll('[data-testid^=usage-price-row-]')).map((r) => r.getAttribute('data-model'));
    const reads = (http: HttpTestingController) => http.match((r) => r.method === 'GET' && r.url === '/api/usage/prices');
    const model = (i: number) => ({ provider: 'openai', model: `model-${String(i).padStart(2, '0')}`, input: 1, output: 2 });
    const pageOf = (from: number, to: number, own: UsagePrices['overrides'] = []): UsagePrices => ({ ...prices, overrides: own, effective: Array.from({ length: to - from }, (_, i) => model(from + i)) });

    it('asks the server for ten prices at a time, sorted by model, and has a paginator over the total', () => {
      const { fixture, store, http, el } = mount();
      store.pricesPager.reload();
      const first = reads(http).at(-1)!;
      expect(first.request.params.get('limit')).toBe('10');
      expect(first.request.params.get('sort')).toBe('model');
      first.flush(pageOf(0, 10), { headers: { 'X-Total-Count': '24' } });
      fixture.detectChanges();
      expect(rowsOf(el)).toHaveLength(10);
      expect(el.querySelector('mat-paginator')).not.toBeNull();
      (el.querySelector('.mat-mdc-paginator-navigation-next') as HTMLButtonElement).click();
      fixture.detectChanges();
      const second = reads(http).at(-1)!;
      expect(second.request.params.get('offset')).toBe('10');
      second.flush(pageOf(10, 20), { headers: { 'X-Total-Count': '24' } });
      fixture.detectChanges();
      expect(rowsOf(el)[0]).toBe('model-10');
    });

    it('has no paginator while the table fits in a page', () => {
      const { el } = mount();
      expect(el.querySelector('mat-paginator')).toBeNull();
      expect(rowsOf(el)).toHaveLength(3);
    });

    it('sends the search to the server, from the first page', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const { fixture, http, q, type } = mount();
        type(q('usage-prices-search') as HTMLInputElement, 'gpt');
        vi.advanceTimersByTime(300);
        const read = reads(http).at(-1)!;
        expect(read.request.params.get('q')).toBe('gpt');
        expect(read.request.params.get('offset')).toBe('0');
        read.flush({ ...prices, effective: [prices.effective[0]] }, { headers: { 'X-Total-Count': '1' } });
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('[data-testid^=usage-price-row-]')).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps what was edited on a page while the person moves to another, and sends it together with the server\'s own list', () => {
      const { fixture, store, http, el, q, type } = mount(true, pageOf(0, 10, [{ model: 'mine', input: 1, output: 2 }]));
      store.pricesPager.total.set(24);
      type(q('usage-price-row-model-03')!.querySelector('[data-testid=usage-price-output]') as HTMLInputElement, '9');
      store.pricesPager.goTo({ pageIndex: 1, pageSize: 10 });
      reads(http).at(-1)!.flush(pageOf(10, 20, [{ model: 'mine', input: 1, output: 2 }]), { headers: { 'X-Total-Count': '24' } });
      fixture.detectChanges();
      expect(rowsOf(el)[0]).toBe('model-10');
      q('usage-prices-save')!.click();
      const put = http.expectOne((r) => r.method === 'PUT');
      expect(put.request.body.prices).toEqual([{ model: 'mine', input: 1, output: 2 }, { model: 'model-03', provider: 'openai', input: 1, output: 9 }]);
    });

    it('draws the rows added by hand above the page, whichever page it is, and goes to the first page', () => {
      const { fixture, store, http, el, q } = mount(true, pageOf(10, 20));
      store.pricesPager.total.set(24);
      store.pricesPager.index.set(1);
      q('usage-price-add')!.click();
      fixture.detectChanges();
      expect(reads(http).at(-1)!.request.params.get('offset')).toBe('0');
      expect(el.querySelector('[data-testid=usage-price-model]')).not.toBeNull();
    });

    it('shows the page that has the model the "No price" tile asks for, with its name in the search', async () => {
      const { fixture, store, http, q } = mount(true, pageOf(0, 10));
      store.focusPrice('model-15', 'openai');
      fixture.detectChanges();
      http.expectOne((r) => r.url === '/api/usage/prices' && r.params.get('q') === 'model-15').flush(pageOf(15, 16), { headers: { 'X-Total-Count': '1' } });
      await fixture.whenStable();
      fixture.detectChanges();
      expect((q('usage-prices-search') as HTMLInputElement).value).toBe('model-15');
    });
  });
});
