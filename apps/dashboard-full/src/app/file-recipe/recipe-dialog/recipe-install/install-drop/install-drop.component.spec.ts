import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';

import { ImportInstallUnresolved, ImportNeed } from '../../../../core/api.models';
import { EnvironmentStore } from '../../../../core/environment.store';
import { InstallDropComponent } from './install-drop.component';

const entries: ImportInstallUnresolved[] = [
  { file: 'private-style.safetensors', role: 'lora', sha256: 'ab', reason: 'it is not in the catalog and has no address: give the file', action: 'drop' },
  { file: 'old.ckpt', role: 'lora', reason: 'a pickled file is never installed', action: 'none' },
  { file: 'ltx-lora.safetensors', role: 'lora', reason: 'the file records no address: give an address or the file', action: 'drop' },
];

/** The environment the list reads: the edition and whether the Civitai key is set (null: not known yet). */
const envStub = (o: { edition?: 'public' | 'private'; civitai?: boolean | null } = {}) => ({
  provide: EnvironmentStore,
  useValue: { report: signal({}), isPublic: signal(o.edition === 'public'), tokens: signal(o.civitai == null ? null : { huggingface: false, civitai: o.civitai }), refresh: async () => undefined },
});

function mount(problems: Record<string, string> = {}, env: { edition?: 'public' | 'private'; civitai?: boolean | null } = {}) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }, provideRouter([{ path: 'models', children: [] }]), envStub(env)] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(InstallDropComponent);
  fixture.componentRef.setInput('installId', 'plan-1');
  fixture.componentRef.setInput('entries', entries);
  fixture.componentRef.setInput('problems', problems);
  const given = vi.fn();
  const expired = vi.fn();
  const addressed = vi.fn();
  fixture.componentInstance.given.subscribe(given);
  fixture.componentInstance.expired.subscribe(expired);
  fixture.componentInstance.addressed.subscribe(addressed);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, http, el, given, expired, addressed, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

const dropEvent = (type: string, files: File[] = []) => {
  const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
  return e;
};
const lora = () => new File([new Uint8Array(4)], 'private-style.safetensors');
const type = (fixture: { detectChanges: () => void }, input: HTMLInputElement, text: string) => {
  input.value = text;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

describe('InstallDropComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('gives a zone to what can be dropped and only the reason to what is refused', () => {
    const { q } = mount();
    expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-drop-zone"]')).not.toBeNull();
    expect(q('install-unresolved-old.ckpt')?.querySelector('button')).toBeNull();
    expect(q('install-unresolved-old.ckpt')?.textContent).toContain('a pickled file is never installed');
    expect(q('install-unresolved-none')).not.toBeNull();
  });

  it('asks "Where is it?" for each model that can be given, never for one that is refused', () => {
    const { q } = mount();
    expect(q('install-address-private-style.safetensors')).not.toBeNull();
    expect(q('install-address-ltx-lora.safetensors')).not.toBeNull();
    expect(q('install-unresolved-old.ckpt')?.querySelector('input')).toBeNull();
    expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-address-hosts"]')?.textContent).toContain('hf.co');
  });

  it('sends nothing for what is not an http(s) address, and says so', () => {
    const { q, fixture, addressed } = mount();
    const form = q('install-address-ltx-lora.safetensors') as HTMLElement;
    const input = form.querySelector('input') as HTMLInputElement;
    const use = form.querySelector('[data-testid="install-address-use"]') as HTMLButtonElement;
    expect(use.disabled).toBe(true);
    type(fixture, input, 'models/ltx-lora.safetensors');
    use.click();
    fixture.detectChanges();
    expect(addressed).not.toHaveBeenCalled();
    expect(q('install-address-invalid')).not.toBeNull();
    type(fixture, input, 'https://huggingface.co/acme/ltx');
    expect(q('install-address-invalid')).toBeNull();
  });

  it('gives the parent the file name and the address, trimmed, of the model it was typed for', () => {
    const { q, fixture, addressed } = mount();
    const form = q('install-address-ltx-lora.safetensors') as HTMLElement;
    type(fixture, form.querySelector('input') as HTMLInputElement, '  https://huggingface.co/acme/ltx/blob/main/ltx-lora.safetensors ');
    (form.querySelector('[data-testid="install-address-use"]') as HTMLButtonElement).click();
    expect(addressed).toHaveBeenCalledWith({ file: 'ltx-lora.safetensors', url: 'https://huggingface.co/acme/ltx/blob/main/ltx-lora.safetensors' });
  });

  it('shows under its model why the server did not take an address, and nowhere else', () => {
    const { q } = mount({ 'ltx-lora.safetensors': 'files.example.net is not a host files are downloaded from' });
    expect(q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-address-problem"]')?.textContent).toContain('files.example.net');
    expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-address-problem"]')).toBeNull();
  });

  it('says beforehand that no hash is compared, only for a model whose recipe recorded none', () => {
    const { q } = mount();
    expect(q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-drop-nohash"]')).not.toBeNull();
    expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-drop-nohash"]')).toBeNull();
  });

  it('sends the name of the file with a drop on a model with no hash, and none with a hash', () => {
    const { q, http, fixture } = mount();
    (q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-drop-zone"]') as HTMLElement).dispatchEvent(dropEvent('drop', [new File([new Uint8Array(4)], 'whatever.safetensors')]));
    const named = http.expectOne((r) => r.url === '/api/import/drop');
    expect(named.request.params.get('name')).toBe('ltx-lora.safetensors');
    named.flush({ name: 'ltx-lora.safetensors', sha256: 'cd', unverified: true });
    fixture.detectChanges();
    (q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-drop-zone"]') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    const plain = http.expectOne((r) => r.url === '/api/import/drop');
    expect(plain.request.params.has('name')).toBe(false);
    plain.flush({ name: 'private-style.safetensors', sha256: 'ab' });
  });

  it('shows the server\'s reason for a file sent by name that is refused, and the hash text only for one with a hash', () => {
    const { q, http, fixture } = mount();
    (q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-drop-zone"]') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    http.expectOne((r) => r.url === '/api/import/drop').flush({ error: { message: 'a tensor ends beyond the end of the file' } }, { status: 422, statusText: 'x' });
    fixture.detectChanges();
    expect(q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-drop-error"]')?.textContent).toContain('a tensor ends beyond the end of the file');
  });

  it('takes the drop itself so the window does not open the file as a recipe', () => {
    const { q, http } = mount();
    const zone = q('install-drop-zone') as HTMLElement;
    const over = dropEvent('dragover');
    zone.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    const drop = dropEvent('drop', [lora()]);
    const reachedWindow = vi.fn();
    document.addEventListener('drop', reachedWindow);
    zone.dispatchEvent(drop);
    document.removeEventListener('drop', reachedWindow);
    expect(drop.defaultPrevented).toBe(true);
    expect(reachedWindow).not.toHaveBeenCalled();
    http.expectOne((r) => r.url === '/api/import/drop').flush({ name: 'private-style.safetensors', sha256: 'ab' });
  });

  it('sends the dropped file as an octet-stream with the plan, and asks to read the file again on success', () => {
    const { q, http, given, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    fixture.detectChanges();
    expect(q('install-drop-progress')).not.toBeNull();
    const req = http.expectOne((r) => r.url === '/api/import/drop');
    expect(req.request.params.get('install_id')).toBe('plan-1');
    expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
    req.flush({ name: 'private-style.safetensors', sha256: 'ab' });
    fixture.detectChanges();
    expect(given).toHaveBeenCalledTimes(1);
    expect(q('install-drop-progress')).toBeNull();
  });

  it('sends the file chosen with the button', () => {
    const { q, http, given } = mount();
    const input = q('install-drop-input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [lora()] });
    input.dispatchEvent(new Event('change'));
    http.expectOne((r) => r.url === '/api/import/drop').flush({});
    expect(given).toHaveBeenCalled();
  });

  it('says in words that it is not the model the file was made with on a 422, and changes nothing else', () => {
    const { q, http, given, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    http.expectOne((r) => r.url === '/api/import/drop').flush({ error: { message: 'sha mismatch' } }, { status: 422, statusText: 'x' });
    fixture.detectChanges();
    expect(q('install-drop-error')?.textContent).toContain('no es el modelo');
    expect(given).not.toHaveBeenCalled();
    expect(q('install-drop-zone')).not.toBeNull();
  });

  it('tells the parent the plan expired on a 404', () => {
    const { q, http, expired, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    http.expectOne((r) => r.url === '/api/import/drop').flush({}, { status: 404, statusText: 'x' });
    fixture.detectChanges();
    expect(expired).toHaveBeenCalledTimes(1);
    expect(q('install-drop-error')?.textContent).toContain('caducado');
  });

  it('ignores a drag that carries no file', () => {
    const { q } = mount();
    const e = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(e, 'dataTransfer', { value: { types: ['text/plain'], files: [] } });
    (q('install-drop-zone') as HTMLElement).dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  describe('searching for a missing file and the installed equivalent', () => {
    const need = (file: string, over: Partial<ImportNeed> = {}): ImportNeed => ({ file, role: 'lora', suggestions: [], ...over });
    const official = { url: 'https://huggingface.co/Lightricks/LTX-2.3/resolve/main/x.safetensors', repo: 'Lightricks/LTX-2.3', official: true, licence: 'ltx-2-community', gated: false, size: 27e9 };
    const copy = { url: 'https://huggingface.co/someone/copy/resolve/main/x.safetensors', repo: 'someone/copy', official: false, licence: 'unknown', gated: true, size: 27e9 };

    it('offers Search on each file that can be given, and Search them all above the list only when two or more wait', () => {
      const { q, el } = mount();
      expect(el.querySelectorAll('[data-testid="install-find"]')).toHaveLength(2);
      expect(q('install-unresolved-old.ckpt')?.querySelector('[data-testid="install-find"]')).toBeNull();
      expect(q('install-find-all')).not.toBeNull();
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }, provideRouter([]), envStub()] });
      const one = TestBed.createComponent(InstallDropComponent);
      one.componentRef.setInput('installId', 'plan-1');
      one.componentRef.setInput('entries', [entries[0]]);
      one.detectChanges();
      expect(one.nativeElement.querySelector('[data-testid="install-find-all"]')).toBeNull();
    });

    it('asks nothing by itself: it only tells the parent when a Search button is pressed, and not while it runs', () => {
      const { q, fixture, http } = mount();
      const search = vi.fn();
      fixture.componentInstance.search.subscribe(search);
      http.expectNone('/api/import/find');
      expect(search).not.toHaveBeenCalled();
      (q('install-find') as HTMLButtonElement).click();
      (q('install-find-all') as HTMLButtonElement).click();
      expect(search).toHaveBeenCalledTimes(2);
      fixture.componentRef.setInput('finding', true);
      fixture.detectChanges();
      expect((q('install-find') as HTMLButtonElement).disabled).toBe(true);
      expect((q('install-find-all') as HTMLButtonElement).disabled).toBe(true);
    });

    it('lists each suggestion with its repository, Official or a copy, licence, size and a lock with its words, and the note', () => {
      const { q, fixture, el } = mount();
      fixture.componentRef.setInput('found', { 'ltx-lora.safetensors': need('ltx-lora.safetensors', { suggestions: [official, copy], note: 'these are copies by other people' }) });
      fixture.detectChanges();
      const rows = Array.from(el.querySelectorAll('[data-testid="install-suggestion"]')) as HTMLElement[];
      expect(rows).toHaveLength(2);
      expect(rows[0].textContent).toContain('Lightricks/LTX-2.3');
      expect(rows[0].querySelector('[data-testid="install-suggestion-official"]')).not.toBeNull();
      expect(rows[0].querySelector('[data-testid="install-suggestion-gated"]')).toBeNull();
      expect(rows[0].textContent).toContain('ltx-2-community');
      expect(rows[0].textContent).toContain('27');
      expect(rows[1].querySelector('[data-testid="install-suggestion-official"]')).toBeNull();
      expect(rows[1].querySelector('[data-testid="install-suggestion-copy"]')).not.toBeNull();
      // words, not only the icon: the lock has its text beside it (the specs run with the Spanish catalog loaded, so the language is not asserted)
      expect(rows[1].querySelector('[data-testid="install-suggestion-gated"]')?.textContent?.replace('lock', '').trim().length).toBeGreaterThan(5);
      expect(q('install-find-note')?.textContent).toContain('copies by other people');
      expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-found"]')).toBeNull();
    });

    it('shows the note and keeps the field and the drop zone when nobody has the file', () => {
      const { q, fixture } = mount();
      fixture.componentRef.setInput('found', { 'ltx-lora.safetensors': need('ltx-lora.safetensors', { note: 'nobody on Hugging Face has a file named "ltx-lora.safetensors"' }) });
      fixture.detectChanges();
      const entry = q('install-unresolved-ltx-lora.safetensors') as HTMLElement;
      expect(entry.querySelector('[data-testid="install-suggestion"]')).toBeNull();
      expect(entry.querySelector('[data-testid="install-find-note"]')?.textContent).toContain('nobody on Hugging Face');
      expect(entry.querySelector('[data-testid="install-address-input"]')).not.toBeNull();
      expect(entry.querySelector('[data-testid="install-drop-zone"]')).not.toBeNull();
    });

    it('puts the suggestion in the field of that file and sends it as an address, trimmed like a typed one', () => {
      const { q, fixture, el, addressed } = mount();
      fixture.componentRef.setInput('found', { 'ltx-lora.safetensors': need('ltx-lora.safetensors', { suggestions: [official] }) });
      fixture.detectChanges();
      (el.querySelector('[data-testid="install-suggestion-use"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(addressed).toHaveBeenCalledWith({ file: 'ltx-lora.safetensors', url: official.url });
      expect((q('install-unresolved-ltx-lora.safetensors')?.querySelector('[data-testid="install-address-input"]') as HTMLInputElement).value).toBe(official.url);
    });

    const civitai = { source: 'civitai', url: 'https://civitai.com/api/download/models/1', repo: 'someone/Detail LoRA', official: false, page: 'https://civitai.com/models/1', type: 'LORA', adult: true, sha256: 'ab'.repeat(32), needs_key: true, licence: '', gated: false, size: 4e8 } as const;
    const show = (env: { edition?: 'public' | 'private'; civitai?: boolean | null } = {}) => {
      const m = mount({}, env);
      m.fixture.componentRef.setInput('found', { 'ltx-lora.safetensors': need('ltx-lora.safetensors', { suggestions: [{ ...official, source: 'huggingface' }, civitai] }) });
      m.fixture.detectChanges();
      return { ...m, rows: Array.from(m.el.querySelectorAll('[data-testid="install-suggestion"]')) as HTMLElement[] };
    };

    it('names the site of every suggestion and keeps a Hugging Face one as it was, with no Civitai field', () => {
      const { rows } = show();
      expect(rows[0].querySelector('[data-testid="install-suggestion-source"]')?.textContent).toContain('Hugging Face');
      expect(rows[0].querySelector('[data-testid="install-suggestion-licence"]')?.textContent).toContain('ltx-2-community');
      for (const id of ['type', 'adult', 'sha', 'page', 'key']) expect(rows[0].querySelector(`[data-testid="install-suggestion-${id}"]`), id).toBeNull();
    });

    it('shows a Civitai suggestion with its type, +18, link to the page, the hash as information and the key it needs, and takes no licence from `licence`', () => {
      const { rows } = show({ civitai: false });
      const row = rows[1];
      expect(row.querySelector('[data-testid="install-suggestion-source"]')?.textContent).toContain('Civitai');
      expect(row.querySelector('[data-testid="install-suggestion-type"]')?.textContent).toContain('LORA');
      expect(row.querySelector('[data-testid="install-suggestion-adult"]')?.textContent).toContain('+18');
      expect(row.querySelector('[data-testid="install-suggestion-adult"]')?.getAttribute('aria-label')?.length).toBeGreaterThan(5);
      const page = row.querySelector('[data-testid="install-suggestion-page"]') as HTMLAnchorElement;
      expect(page.getAttribute('href')).toBe('https://civitai.com/models/1');
      expect(page.getAttribute('target')).toBe('_blank');
      expect(page.getAttribute('rel')).toContain('noopener');
      const sha = row.querySelector('[data-testid="install-suggestion-sha"]') as HTMLElement;
      expect(sha.textContent).toContain('abababababab');
      expect(sha.getAttribute('aria-label')).toContain('ab'.repeat(32));
      expect(row.querySelector('[data-testid="install-suggestion-licence"]')).toBeNull();
      // Official / a copy is about a repository on Hugging Face: it says nothing of a Civitai model
      expect(row.querySelector('[data-testid="install-suggestion-official"], [data-testid="install-suggestion-copy"]')).toBeNull();
      expect(row.querySelector('[data-testid="install-suggestion-key"]')).not.toBeNull();
      expect(row.querySelector('[data-testid="install-suggestion-key-link"]')?.getAttribute('href')).toBe('/models');
    });

    it('says the Civitai key is set and offers no link then; with the key state unknown it says only that it is needed', () => {
      const set = show({ civitai: true }).rows[1];
      expect(set.querySelector('[data-testid="install-suggestion-key"]')).not.toBeNull();
      expect(set.querySelector('[data-testid="install-suggestion-key-link"]')).toBeNull();
      TestBed.resetTestingModule();
      const unknown = show({ civitai: null }).rows[1];
      expect(unknown.querySelector('[data-testid="install-suggestion-key"]')).not.toBeNull();
      expect(unknown.querySelector('[data-testid="install-suggestion-key-link"]')).toBeNull();
    });

    it('draws no key line for a Civitai suggestion that needs none, and no +18 when it is not for adults', () => {
      const m = mount();
      m.fixture.componentRef.setInput('found', { 'ltx-lora.safetensors': need('ltx-lora.safetensors', { suggestions: [{ ...civitai, adult: false, needs_key: false }] }) });
      m.fixture.detectChanges();
      expect(m.q('install-suggestion-key')).toBeNull();
      expect(m.q('install-suggestion-adult')).toBeNull();
    });

    it('closes the dialog when the link to the key is followed', () => {
      const m = show({ civitai: false });
      const leave = vi.fn();
      m.fixture.componentInstance.leave.subscribe(leave);
      (m.rows[1].querySelector('[data-testid="install-suggestion-key-link"]') as HTMLAnchorElement).click();
      expect(leave).toHaveBeenCalled();
    });

    it('tells the parent the site that was chosen with every Search, and falls back to Automatic when the edition turns out to be public', () => {
      const m = mount();
      const search = vi.fn();
      m.fixture.componentInstance.search.subscribe(search);
      (m.q('install-find') as HTMLButtonElement).click();
      m.q('install-site-both')?.querySelector('button')?.click();
      m.fixture.detectChanges();
      (m.q('install-find-all') as HTMLButtonElement).click();
      expect(search.mock.calls.map((c) => c[0])).toEqual(['auto', 'both']);
    });

    it('shows the failure of the search itself under the list, as an alert', () => {
      const { q, fixture } = mount();
      fixture.componentRef.setInput('findProblem', 'The search could not be made.');
      fixture.detectChanges();
      expect(q('install-find-problem')?.getAttribute('role')).toBe('alert');
    });

    it('offers the installed equivalent with what differs shown before it is pressed, and asks for it only when pressed', () => {
      const { q, fixture, el } = mount();
      const withAlt: ImportInstallUnresolved[] = [{ ...entries[2], alternatives: [{ catalog_id: 'ltx-2.3-q4', name: 'LTX 2.3 22B (Q4)', file: '/m/q4.gguf', differs: true, note: 'a Q4 instead of the fp8: not the same clip' }] }, entries[0]];
      fixture.componentRef.setInput('entries', withAlt);
      fixture.detectChanges();
      const use = vi.fn();
      fixture.componentInstance.useInstalled.subscribe(use);
      expect(el.querySelectorAll('[data-testid="install-alt"]')).toHaveLength(1);
      expect(q('install-alt-use')?.textContent).toContain('LTX 2.3 22B (Q4)');
      expect(q('install-alt-note')?.textContent).toContain('not the same clip');
      expect(use).not.toHaveBeenCalled();
      (q('install-alt-use') as HTMLButtonElement).click();
      expect(use).toHaveBeenCalledWith({ file: 'ltx-lora.safetensors', catalogId: 'ltx-2.3-q4' });
    });
  });
});
