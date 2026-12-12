import { provideHttpClient } from '@angular/common/http';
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
  overrides: [],
  effective: [
    { provider: 'openai', model: 'gpt-4.1', input: 2, cached_input: 0.5, output: 8 },
    { provider: 'gemini', model: 'gemini-new', input: 0.3, output: 2.5, until: '2026-12-31', then: { input: 1, output: 5 } },
    { model: 'mine', input: 1, output: 2, custom: true },
  ],
};

function mount(confirm = true, list: UsagePrices = prices) {
  const open = vi.fn(() => ({ afterClosed: () => of(confirm) }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }, { provide: MatDialog, useValue: { open } }],
  });
  TestBed.overrideComponent(UsagePricesComponent, { add: { providers: [{ provide: MatDialog, useValue: { open } }] } });
  const store = TestBed.inject(UsageStore);
  store.prices.set(list);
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
  return { fixture, store, http, el, q, open, type };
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
      prices: [{ model: 'gpt-4.1', provider: 'openai', input: 2, cached_input: 0.5, output: 9 }, { model: 'mine', input: 1, output: 2 }],
    });
    put.flush({ ...prices, overrides: [{ model: 'mine', input: 1, output: 2 }] });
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
    const rows = el.querySelectorAll('tbody tr');
    const added = rows[rows.length - 1];
    type(added.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '-1');
    type(added.querySelector('[data-testid=usage-price-output]') as HTMLInputElement, '2');
    expect(q('usage-prices-invalid')!.textContent).toContain('some-new-model');
    expect(q('usage-prices-save')!.hasAttribute('disabled')).toBe(true);
    q('usage-prices-save')!.click();
    http.expectNone('/api/usage/prices');
    type(added.querySelector('[data-testid=usage-price-input]') as HTMLInputElement, '1');
    expect(q('usage-prices-invalid')).toBeNull();
  });

  it('asks for the output price when it is missing', () => {
    const { fixture, q, el, type } = mount();
    q('usage-price-add')!.click();
    fixture.detectChanges();
    type(q('usage-price-model') as HTMLInputElement, 'x');
    const added = el.querySelectorAll('tbody tr')[3];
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

  it('adds the row of the model the "No price" tile sent it for, ready to fill', () => {
    const { fixture, store, q } = mount();
    store.focusPrice('some-new-model', 'openai');
    fixture.detectChanges();
    expect(store.priceFocus()).toBeNull();
    expect(q('usage-price-row-some-new-model')).not.toBeNull();
  });

  it('recalculates the history once, after saying why, and not when the person closes the dialog', () => {
    const yes = mount(true);
    yes.q('usage-recalculate')!.click();
    expect(yes.open).toHaveBeenCalledTimes(1);
    expect((yes.open.mock.calls[0] as unknown[])[1]).toMatchObject({ data: { message: expect.stringContaining('no reescribe') } });
    yes.http.expectOne('/api/usage/recalculate').flush({ recalculated: 7 });
    expect(yes.store.notice()?.text).toContain('7');
    yes.http.match(() => true);
  });

  it('does not call the server when the confirmation is closed', () => {
    const no = mount(false);
    no.q('usage-recalculate')!.click();
    no.http.expectNone('/api/usage/recalculate');
  });
  describe('paging', () => {
    /** Twenty-three shipped prices (model-00 to model-22) and one of the person's own, last: 24 rows, three pages of ten. */
    const many: UsagePrices = {
      ...prices,
      effective: [
        ...Array.from({ length: 23 }, (_, i) => ({ provider: 'openai', model: `model-${String(i).padStart(2, '0')}`, input: 1, output: 2 })),
        { model: 'mine', input: 1, output: 2, custom: true },
      ],
    };
    const rowsOf = (el: HTMLElement) => Array.from(el.querySelectorAll('[data-testid^=usage-price-row-]')).map((r) => r.getAttribute('data-model'));
    const next = (fixture: { detectChanges(): void }, el: HTMLElement) => {
      (el.querySelector('.mat-mdc-paginator-navigation-next') as HTMLButtonElement).click();
      fixture.detectChanges();
    };

    it('draws ten prices at a time, with a paginator, like the other lists', () => {
      const { fixture, el } = mount(true, many);
      expect(rowsOf(el)).toHaveLength(10);
      expect(rowsOf(el)[0]).toBe('model-00');
      expect(el.querySelector('mat-paginator')).not.toBeNull();
      next(fixture, el);
      expect(rowsOf(el)[0]).toBe('model-10');
      next(fixture, el);
      expect(rowsOf(el)).toEqual(['model-20', 'model-21', 'model-22', 'mine']);
    });

    it('has no paginator while the table fits in a page', () => {
      const { el } = mount();
      expect(el.querySelector('mat-paginator')).toBeNull();
      expect(rowsOf(el)).toHaveLength(3);
    });

    it('goes to the last page to show the model just added', () => {
      const { fixture, q, el } = mount(true, many);
      expect(el.querySelector('[data-testid=usage-price-model]')).toBeNull();
      q('usage-price-add')!.click();
      fixture.detectChanges();
      expect(el.querySelector('[data-testid=usage-price-model]')).not.toBeNull();
      expect(rowsOf(el)).toEqual(['model-20', 'model-21', 'model-22', 'mine', '']);
    });

    it('goes to the page of the model the "No price" tile asks for', () => {
      const { fixture, store, el } = mount(true, many);
      store.focusPrice('model-15', 'openai');
      fixture.detectChanges();
      expect(rowsOf(el)).toContain('model-15');
      expect(rowsOf(el)[0]).toBe('model-10');
    });

    it('goes back a page when the last price of the last page is removed', () => {
      const { fixture, el } = mount(true, { ...many, effective: [...many.effective.slice(0, 10), { model: 'mine', input: 1, output: 2, custom: true }] });
      next(fixture, el);
      expect(rowsOf(el)).toEqual(['mine']);
      (el.querySelector('[data-testid=usage-price-remove]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(rowsOf(el)).toHaveLength(10);
      expect(rowsOf(el)[0]).toBe('model-00');
    });
  });
});
