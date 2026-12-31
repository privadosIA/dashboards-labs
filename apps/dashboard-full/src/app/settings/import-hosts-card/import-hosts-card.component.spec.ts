import { provideHttpClient } from '@angular/common/http';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TicketService } from '@lab/server-connection';

import { EnvironmentStore } from '../../core/environment.store';
import { ImportHostsCardComponent } from './import-hosts-card.component';

function mount(hosts: string[] | null = [], publicServer = false) {
  TestBed.configureTestingModule({ providers: [{ provide: EnvironmentStore, useValue: { isPublic: signal(publicServer), ensureLoaded: () => Promise.resolve() } }, provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(ImportHostsCardComponent);
  fixture.componentRef.setInput('hosts', hosts);
  const changed = vi.fn();
  fixture.componentInstance.changed.subscribe(changed);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`);
  const type = (text: string) => {
    const input = q('import-hosts-input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = async () => {
    (q('import-hosts-form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await Promise.resolve();
  };
  const settle = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
    fixture.detectChanges();
  };
  return { fixture, http, q, type, submit, settle, changed };
}

describe('ImportHostsCardComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lists the four hosts that are always allowed and says there are none added', () => {
    const { q } = mount();
    expect(q('import-hosts-fixed')?.textContent).toContain('huggingface.co');
    expect(q('import-hosts-fixed')?.textContent).toContain('civitai.com');
    expect(q('import-hosts-fixed')?.textContent).toContain('hf.co');
    expect(q('import-hosts-fixed')?.textContent).toContain('github.com');
    expect(q('import-hosts-none')).not.toBeNull();
  });

  it('says a public server does not download from Civitai, and leaves it out of the hosts', () => {
    const { q } = mount([], true);
    expect(q('import-hosts-fixed')?.textContent).not.toContain('civitai.com');
    expect(q('import-hosts-fixed')?.textContent).toContain('github.com');
    expect(q('import-hosts-no-civitai')?.textContent).toContain('civitai.com');
  });

  it('lists the hosts the person added, and an older server that sent none is the same as none', () => {
    expect(mount(['models.example.org']).q('import-host-models.example.org')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(mount(null).q('import-hosts-none')).not.toBeNull();
  });

  it('adds a host saving the whole list, lowercase, and shows the one the server kept', async () => {
    const { http, q, type, submit, settle, changed, fixture } = mount(['a.example.org']);
    type(' Models.Example.ORG ');
    await submit();
    const req = http.expectOne('/api/settings');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ import_hosts: ['a.example.org', 'models.example.org'] });
    req.flush({ ollama: {}, import_hosts: ['a.example.org', 'models.example.org'] });
    await settle();
    expect(changed).toHaveBeenCalledWith(['a.example.org', 'models.example.org']);
    expect((q('import-hosts-input') as HTMLInputElement).value).toBe('');
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('refuses before sending what is not a host name, and says so', async () => {
    const { http, q, type, submit, fixture } = mount();
    type('https://models.example.org/x');
    await submit();
    fixture.detectChanges();
    http.expectNone('/api/settings');
    expect(q('import-hosts-error')?.textContent).toContain('nombre de host');
  });

  it('removes a host saving the list without it', async () => {
    const { http, q, settle, changed } = mount(['a.example.org', 'b.example.org']);
    (q('import-host-a.example.org')?.querySelector('button') as HTMLButtonElement).click();
    await answerConfirm('yes');
    const req = http.expectOne('/api/settings');
    expect(req.request.body).toEqual({ import_hosts: ['b.example.org'] });
    req.flush({ ollama: {}, import_hosts: ['b.example.org'] });
    await settle();
    expect(changed).toHaveBeenCalledWith(['b.example.org']);
  });

  it('empties the list with [] when the last one is removed', async () => {
    const { http, q } = mount(['a.example.org']);
    (q('import-host-a.example.org')?.querySelector('button') as HTMLButtonElement).click();
    await answerConfirm('yes');
    const req = http.expectOne('/api/settings');
    expect(req.request.body).toEqual({ import_hosts: [] });
    req.flush({ ollama: {}, import_hosts: [] });
  });

  it('shows the server 400 as it wrote it and keeps what was typed', async () => {
    const { http, q, type, submit, settle } = mount();
    type('models.example.org');
    await submit();
    http.expectOne('/api/settings').flush({ error: { message: 'import_hosts: "x" is not a host name' } }, { status: 400, statusText: 'x' });
    await settle();
    expect(q('import-hosts-error')?.textContent).toContain('import_hosts: "x" is not a host name');
    expect((q('import-hosts-input') as HTMLInputElement).value).toBe('models.example.org');
  });

  it('has the search switch on when the server sends nothing, and off when it says so', () => {
    const on = mount([]);
    expect(on.q('import-search')?.classList.contains('mat-mdc-slide-toggle-checked')).toBe(true);
    TestBed.resetTestingModule();
    const m = mount([]);
    m.fixture.componentRef.setInput('search', false);
    m.fixture.detectChanges();
    expect(m.q('import-search')?.classList.contains('mat-mdc-slide-toggle-checked')).toBe(false);
  });

  it('turns the search off sending only import_search, and shows what the server kept', async () => {
    const { q, http, fixture, settle } = mount([]);
    const searchChanged = vi.fn();
    fixture.componentInstance.searchChanged.subscribe(searchChanged);
    (q('import-search')?.querySelector('button') as HTMLButtonElement).click();
    await Promise.resolve();
    const req = http.expectOne('/api/settings');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ import_search: false });
    req.flush({ ollama: {}, import_search: false });
    await settle();
    expect(searchChanged).toHaveBeenCalledWith(false);
  });

  it('says why when the setting could not be saved', async () => {
    const { q, http, settle } = mount([]);
    (q('import-search')?.querySelector('button') as HTMLButtonElement).click();
    await Promise.resolve();
    http.expectOne('/api/settings').flush({ error: { code: 'invalid_request', message: 'import_search: true or false' } }, { status: 400, statusText: 'Bad Request' });
    await settle();
    expect(q('import-search-error')?.textContent).toContain('true or false');
  });
});

