import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { UsageStore } from '../usage.store';
import { UsageSectionComponent } from './usage-section.component';

@Component({
  imports: [UsageSectionComponent],
  template: `<app-usage-section key="data" heading="Data of the charts"><input data-testid="inside" /></app-usage-section>`,
})
class HostComponent {}

function mount() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), UsageStore, { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
  });
  const store = TestBed.inject(UsageStore);
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  return { fixture, store, q };
}

describe('UsageSectionComponent', () => {
  it('is a button with the heading, folded or open as the store says, and says so to a screen reader', () => {
    const { fixture, store, q } = mount();
    const toggle = q('usage-section-toggle-data')!;
    expect(toggle.textContent).toContain('Data of the charts');
    expect(toggle.getAttribute('aria-expanded')).toBe('false'); // the data starts folded
    expect(toggle.getAttribute('aria-controls')).toBe(q('usage-section-body-data')!.id);
    store.sections.update((s) => ({ ...s, data: true }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('folds and opens with its heading, keeping what it holds in the page', () => {
    const { fixture, store, q } = mount();
    q('usage-section-toggle-data')!.click();
    fixture.detectChanges();
    expect(store.sections().data).toBe(true);
    expect(q('usage-section-body-data')!.classList.contains('body--open')).toBe(true);
    q('usage-section-toggle-data')!.click();
    fixture.detectChanges();
    expect(store.sections().data).toBe(false);
    expect(q('inside')).not.toBeNull(); // folded, not removed: what was typed in it is still there
  });

  it('takes what it holds out of the tab order and the reading order while folded', () => {
    const { fixture, q } = mount();
    const inner = q('usage-section-body-data')!.querySelector('.inner')!;
    expect(inner.hasAttribute('inert')).toBe(true);
    q('usage-section-toggle-data')!.click();
    fixture.detectChanges();
    expect(inner.hasAttribute('inert')).toBe(false);
  });
});
