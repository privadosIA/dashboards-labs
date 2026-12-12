import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TicketService } from '@lab/server-connection';
import { of } from 'rxjs';

import { UsageStore } from '../usage.store';
import { UsageForgetComponent } from './usage-forget.component';

function mount(confirm: boolean) {
  const open = vi.fn(() => ({ afterClosed: () => of(confirm) }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  TestBed.overrideComponent(UsageForgetComponent, { add: { providers: [{ provide: MatDialog, useValue: { open } }] } });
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
  return { fixture, store, http, open, day, button, pick };
}

describe('UsageForgetComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('starts with no day and nothing to press', () => {
    const { day, button } = mount(true);
    expect(day.value).toBe('');
    expect(button.disabled).toBe(true);
  });

  it('asks for confirmation saying the day, then forgets, says how many and asks the report again', () => {
    const { store, http, open, button, pick } = mount(true);
    store.opened.set(true);
    pick('2026-11-01');
    button.click();
    const data = (open.mock.calls[0] as unknown[])[1] as { data: { message: string; destructive: boolean } };
    expect(data.data.message).toContain('2026-11-01');
    expect(data.data.message).toContain('no se puede deshacer');
    expect(data.data.destructive).toBe(true);
    const del = http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/usage');
    expect(del.request.params.get('before')).toBe('2026-11-01');
    del.flush({ deleted: 120 });
    expect(store.notice()?.text).toContain('120');
    const asks = http.match((r) => r.url === '/api/usage' && r.method === 'GET');
    expect(asks.length).toBeGreaterThan(0);
    http.match(() => true);
  });

  it('sends nothing when the confirmation is closed', () => {
    const { http, button, pick } = mount(false);
    pick('2026-11-01');
    button.click();
    http.expectNone((r) => r.method === 'DELETE');
  });
});
