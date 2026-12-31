import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import type { MetadataSetting } from '../../core/api.models';
import { MetadataCardComponent } from './metadata-card.component';

describe('MetadataCardComponent', () => {
  function mount(metadata: MetadataSetting | null) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MetadataCardComponent);
    fixture.componentRef.setInput('metadata', metadata);
    const changed: MetadataSetting[] = [];
    fixture.componentInstance.changed.subscribe((m) => changed.push(m));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const q = <T extends HTMLElement>(id: string) => el.querySelector(`[data-testid=${id}]`) as T | null;
    const radio = (level: string) => q(`metadata-${level}`)!.querySelector('input[type=radio]') as HTMLInputElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, http, el, q, radio, changed, settle };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the level in use, where it comes from and the four levels', () => {
    const { q, el } = mount({ level: 'basic', source: 'setting' });
    expect(q('metadata-levels')!.querySelectorAll('mat-radio-button').length).toBe(4);
    expect(radio_checked(el)).toBe('basic');
    expect(el.querySelector('app-source-chip')).not.toBeNull();
    expect(q('metadata-reset')).not.toBeNull();
  });

  it('says plainly what a file carries by default and that a project\'s own level wins', () => {
    const { q } = mount({ level: 'full', source: 'default' });
    const note = q('metadata-note')!.textContent!;
    expect(note).toContain('prompts');
    expect(note).toContain('ruta');
    expect(note).toContain('metadata:');
    expect(q('metadata-reset')).toBeNull();
  });

  it('is the default level when the server sends no block', () => {
    const { el } = mount(null);
    expect(radio_checked(el)).toBe('full');
  });

  it('saves a level at once and reports the answer', async () => {
    const { http, radio, changed, settle } = mount({ level: 'full', source: 'default' });
    radio('none').click();
    const req = http.expectOne('/api/settings');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ metadata: 'none' });
    req.flush({ metadata: { level: 'none', source: 'setting' } });
    await settle();
    expect(changed).toEqual([{ level: 'none', source: 'setting' }]);
  });

  it('goes back to the default with an empty level', async () => {
    const { http, q, changed, settle } = mount({ level: 'basic', source: 'setting' });
    q('metadata-reset')!.click();
    const req = http.expectOne('/api/settings');
    expect(req.request.body).toEqual({ metadata: '' });
    req.flush({ metadata: { level: 'full', source: 'default' } });
    await settle();
    expect(changed).toEqual([{ level: 'full', source: 'default' }]);
  });

  it('shows the reason of a refusal and keeps the level that was in force', async () => {
    const { http, el, q, radio, changed, settle, fixture } = mount({ level: 'full', source: 'default' });
    radio('none').click();
    http.expectOne('/api/settings').flush({ error: { message: 'metadata: not a level' } }, { status: 400, statusText: 'Bad Request' });
    await settle();
    fixture.detectChanges();
    expect(q('metadata-error')?.textContent).toContain('not a level');
    expect(changed).toEqual([]);
    expect(radio_checked(el)).toBe('full');
  });
});

/** The value of the radio that is checked. */
function radio_checked(el: HTMLElement): string {
  const checked = el.querySelector('mat-radio-button.mat-mdc-radio-checked');
  return checked?.closest('[data-testid]')?.getAttribute('data-testid')?.replace('metadata-', '') ?? '';
}
