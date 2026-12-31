import { provideHttpClient } from '@angular/common/http';
import { ConfirmService } from '@lab/confirm-ui';
import { fakeConfirm, settleConfirm } from '@lab/confirm-ui/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TicketService } from '@lab/server-connection';
import { of } from 'rxjs';

import { UsageStore } from '../usage.store';
import { UsageForgetComponent } from './usage-forget.component';

function mount(confirm: boolean) {
  const ask = fakeConfirm(confirm);
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  TestBed.overrideComponent(UsageForgetComponent, { add: { providers: [{ provide: ConfirmService, useValue: ask.service }] } });
  const store = TestBed.inject(UsageStore);
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(UsageForgetComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const day = el.querySelector('[data-testid=usage-forget-day]') as HTMLInputElement;
  const button = el.querySelector('[data-testid=usage-forget-button]') as HTMLButtonElement;
  const pick = (v: string) => {
    day.value = v;
    day.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { fixture, store, http, ask, day, button, pick };
}

describe('UsageForgetComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('starts with no day and nothing to press', () => {
    const { day, button } = mount(true);
    expect(day.value).toBe('');
    expect(button.disabled).toBe(true);
  });

  it('asks for confirmation saying the day, then forgets, says how many and asks the report again', async () => {
    const { store, http, ask, button, pick } = mount(true);
    store.opened.set(true);
    pick('2026-11-01');
    button.click();
    await settleConfirm();
    const request = ask.requests[0] as { question: string; detail: string };
    expect(request.detail).toContain('2026-11-01');
    expect(request.detail).toContain('no se puede deshacer');
    const del = http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/usage');
    expect(del.request.params.get('before')).toBe('2026-11-01');
    del.flush({ deleted: 120 });
    expect(store.notice()?.text).toContain('120');
    const asks = http.match((r) => r.url === '/api/usage' && r.method === 'GET');
    expect(asks.length).toBeGreaterThan(0);
    http.match(() => true);
  });

  it('sends nothing when the confirmation is closed', async () => {
    const { http, button, pick } = mount(false);
    pick('2026-11-01');
    button.click();
    await settleConfirm();
    http.expectNone((r) => r.method === 'DELETE');
  });
});
