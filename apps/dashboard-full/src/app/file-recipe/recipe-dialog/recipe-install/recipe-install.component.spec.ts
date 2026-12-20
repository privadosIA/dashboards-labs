import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LabWindowService } from '@lab/window-ui';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { DownloadRecord, ImportInstallItem, ImportInstallPlan, ImportInstallUnresolved } from '../../../core/api.models';
import { EnvironmentStore } from '../../../core/environment.store';
import { ModelsStore } from '../../../core/models.store';
import { RecipeInstallComponent } from './recipe-install.component';

const plan: ImportInstallPlan = {
  install: [
    { kind: 'model', action: 'install', id: 'video-h3', name: 'MiniMax H3', size: 14e9, licence: 'h3-lic' },
    { kind: 'model', action: 'install', id: '', name: 'detail.safetensors', size: 150e6, outside: true, host: 'models.example.org', unverified: true, files: [{ name: 'detail.safetensors', url: 'https://models.example.org/detail.safetensors' }] },
  ],
  licences: [{ id: 'h3-lic', items: ['MiniMax H3'] }],
  tokens: ['civitai'],
  disk_bytes: 14.15e9,
  free_bytes: 100e9,
  fits: true,
};
const entries = { entries: [{ id: 'video-h3', licence_id: 'h3-lic', licence: { id: 'h3-lic' }, files: [] }] };

/** The environment the dialog reads: the edition and whether the Civitai key is set (null: not known yet). */
export const envStub = (o: { edition?: 'public' | 'private'; civitai?: boolean | null } = {}) => ({
  provide: EnvironmentStore,
  useValue: { report: signal({}), isPublic: signal(o.edition === 'public'), tokens: signal(o.civitai == null ? null : { huggingface: false, civitai: o.civitai }), refresh: async () => undefined },
});

export function mount(over: Partial<ImportInstallPlan> = {}, agreed: string | null = 'h3-lic', env: { edition?: 'public' | 'private'; civitai?: boolean | null } = {}) {
  TestBed.resetTestingModule();
  const open = vi.fn(() => ({ afterClosed: () => of(agreed) }));
  const downloads = signal<DownloadRecord[]>([]);
  const refresh = vi.fn(async () => undefined);
  const cancel = vi.fn(async (id: string) => downloads.update((l) => l.map((d) => (d.id === id ? { ...d, state: 'cancelled' as const } : d))));
  const start = vi.fn(async (req: { id?: string }) => {
    const download: DownloadRecord = { id: 'dl-own', state: 'queued', kind: 'model', name: 'x', files: [], source: `catalog:${req.id}`, bytes: 0, created_at: '' };
    downloads.update((l) => [download, ...l]);
    return download;
  });
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: TicketService, useValue: { withTicket: (u: string) => u } }, { provide: ModelsStore, useValue: { downloads, refresh, start, cancel } }, envStub(env)],
  });
  TestBed.overrideComponent(RecipeInstallComponent, { add: { providers: [{ provide: LabWindowService, useValue: { open } }] } });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RecipeInstallComponent);
  fixture.componentRef.setInput('installId', 'plan-1');
  fixture.componentRef.setInput('plan', { ...plan, ...over });
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`);
  const reread = vi.fn();
  fixture.componentInstance.reread.subscribe(reread);
  return { fixture, http, el, q, open, downloads, refresh, start, cancel, reread, component: fixture.componentInstance as unknown as Record<string, any> };
}

/** The Download button of one item of the plan. */
export const goOf = (m: { el: HTMLElement }, name: string) =>
  m.el.querySelector(`:is([data-testid="install-item-${name}"], [data-testid="install-outside-${name}"]) [data-testid="install-item-go"]`) as HTMLButtonElement;

/** Answers every pending request of the catalog and lets the promises that wait for it run. */
export async function settle(http: HttpTestingController, answer: object = entries) {
  for (let i = 0; i < 5; i++) {
    for (const r of http.match('/api/assets/catalog')) r.flush(answer);
    await Promise.resolve();
  }
}

describe('RecipeInstallComponent: what the person decides', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lists the licence with its items and nothing ticked, the outside file with its host and the missing key', () => {
    const { q } = mount();
    expect(q('install-licence-h3-lic')?.textContent).toContain('MiniMax H3');
    expect(q('install-licence-accepted')).toBeNull();
    expect(q('install-outside-detail.safetensors')?.textContent).toContain('models.example.org');
    expect(q('install-outside-detail.safetensors')?.textContent).toContain('https://models.example.org/detail.safetensors');
    expect(q('install-unverified')).not.toBeNull();
    expect(q('install-tokens')?.textContent).toContain('civitai');
    expect(q('install-keys-link')).not.toBeNull();
  });

  it('lists the licence of a file outside the catalog with its terms and nothing ticked, says a licence the server could not read, and says what a gated model needs', () => {
    const { q } = mount({
      install: [
        { kind: 'model', action: 'install', id: '', name: 'style.safetensors', size: 1, outside: true, host: 'huggingface.co', licence: 'hf:acme/styles', licence_name: 'Other (custom terms)', role: 'lora', files: [{ name: 'style.safetensors', url: 'https://huggingface.co/acme/styles/resolve/main/style.safetensors' }] },
        { kind: 'model', action: 'install', id: '', name: 'vae.safetensors', size: 1, outside: true, host: 'models.example.org', licence: 'outside:models.example.org', role: 'vae', files: [{ name: 'vae.safetensors', url: 'https://models.example.org/vae.safetensors' }] },
        { kind: 'model', action: 'install', id: '', name: 'text.safetensors', size: 1, outside: true, host: 'huggingface.co', token: 'huggingface', files: [{ name: 'text.safetensors', url: 'https://huggingface.co/acme/gated/resolve/main/text.safetensors' }] },
      ],
      licences: [
        { id: 'hf:acme/styles', items: ['style.safetensors'], terms: { id: 'hf:acme/styles', name: 'Other (custom terms)', url: 'https://huggingface.co/acme/styles', commercial: 'unknown' } },
        { id: 'outside:models.example.org', items: ['vae.safetensors'], terms: { id: 'outside:models.example.org', name: 'outside:models.example.org', commercial: 'unknown' } },
      ],
      tokens: ['huggingface'],
    });
    expect(q('install-outside-style.safetensors')?.querySelector('[data-testid="install-licence-hf:acme/styles"]')?.textContent).toContain('Other (custom terms)');
    expect(q('install-licence-hf:acme/styles')?.querySelector('[data-testid="install-licence-unread"]')).toBeNull();
    expect(q('install-licence-outside:models.example.org')?.querySelector('[data-testid="install-licence-unread"]')?.textContent).toContain('outside:models.example.org');
    expect(q('install-licence-accepted')).toBeNull();
    expect(q('install-tokens')?.textContent).toContain('huggingface');
    expect(q('install-token-gated')?.textContent).toContain('restringe');
  });

  describe('a licence of a file outside the catalog', () => {
    const outsidePlan: Partial<ImportInstallPlan> = {
      install: [{ kind: 'model', action: 'install', id: '', name: 'style.safetensors', size: 1, outside: true, host: 'huggingface.co', licence: 'hf:acme/styles', files: [{ name: 'style.safetensors', url: 'https://huggingface.co/acme/styles/resolve/main/style.safetensors' }] }],
      licences: [{ id: 'hf:acme/styles', items: ['style.safetensors'], terms: { id: 'hf:acme/styles', name: 'Other (custom terms)', commercial: 'unknown' } }],
      tokens: [],
    };
    const send = async (m: ReturnType<typeof mount>) => {
      goOf(m, 'style.safetensors').click();
      await Promise.resolve();
      return m.http.expectOne('/api/import/install');
    };

    it('cannot be downloaded until its licence is accepted, even with the address confirmed', async () => {
      const m = mount(outsidePlan, 'hf:acme/styles');
      m.fixture.detectChanges();
      expect(goOf(m, 'style.safetensors').disabled).toBe(true);
      expect(m.q('install-item-why')?.textContent).toContain('licencia');
      await m.component['download'](outsidePlan.install?.[0]);
      m.http.expectNone('/api/import/install');
      expect(m.open).not.toHaveBeenCalled();
    });

    it('sends exactly the licence the person read and ticked in its dialog', async () => {
      const m = mount(outsidePlan, 'hf:acme/styles');
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
      expect(m.open).toHaveBeenCalledOnce();
      m.fixture.detectChanges();
      const req = await send(m);
      expect(req.request.body.accept_licences).toEqual(['hf:acme/styles']);
      req.flush({ downloads: [{ id: 'dl-1', item: 'style.safetensors' }], skipped: [] }, { status: 202, statusText: 'x' });
    });
  });

  it('accepts a licence only when the person agrees in its dialog', async () => {
    const { fixture, http, q, component } = mount();
    (q('install-licence-read') as HTMLButtonElement).click();
    await settle(http);
    fixture.detectChanges();
    expect(component['accepted']().has('h3-lic')).toBe(true);
    expect(q('install-licence-accepted')).not.toBeNull();
    (q('install-licence-takeback') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component['accepted']().size).toBe(0);
  });

  it('reads the licence from the terms the plan carries, with no request to the catalog, and the dialog only accepts', async () => {
    const terms = { name: 'MiniMax H3 Community License', commercial: 'conditions' as const, territory: 'not the EU', url: 'https://example.invalid/h3' };
    const { fixture, http, q, open, component } = mount({ licences: [{ id: 'h3-lic', items: ['MiniMax H3'], terms }] });
    expect(q('install-licence-h3-lic')?.textContent).toContain('MiniMax H3 Community License');
    (q('install-licence-read') as HTMLButtonElement).click();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    http.expectNone('/api/assets/catalog');
    const config = (open.mock.calls[0] as unknown as [unknown, { data: { entry: { name: string; licence: object }; acceptOnly: boolean } }])[1];
    expect(config.data.acceptOnly).toBe(true);
    expect(config.data.entry.name).toBe('MiniMax H3');
    expect(config.data.entry.licence).toEqual({ id: 'h3-lic', ...terms });
    fixture.detectChanges();
    expect(component['accepted']().has('h3-lic')).toBe(true);
  });

  it('accepts a licence the catalog has no entry for when the plan carries its terms', async () => {
    const { fixture, http, q, component } = mount({ licences: [{ id: 'unlisted', items: ['X'], terms: { name: 'Unlisted', commercial: 'unknown' } }] }, 'unlisted');
    (q('install-licence-read') as HTMLButtonElement).click();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    http.expectNone('/api/assets/catalog');
    fixture.detectChanges();
    expect(q('install-licence-noentry')).toBeNull();
    expect(component['accepted']().has('unlisted')).toBe(true);
  });

  it('accepts nothing when the licence dialog is closed without the tick', async () => {
    const { fixture, http, q, component } = mount({}, null);
    (q('install-licence-read') as HTMLButtonElement).click();
    await settle(http);
    fixture.detectChanges();
    expect(component['accepted']().size).toBe(0);
    expect(q('install-licence-read')).not.toBeNull();
  });

  it('says a licence with no catalog entry cannot be accepted here', async () => {
    const { fixture, http, q, component } = mount();
    (q('install-licence-read') as HTMLButtonElement).click();
    await settle(http, { entries: [] });
    fixture.detectChanges();
    expect(q('install-licence-noentry')).not.toBeNull();
    expect(component['accepted']().size).toBe(0);
  });

  it('says the catalog could not be read, and offers the licence again', async () => {
    const { fixture, http, q } = mount();
    (q('install-licence-read') as HTMLButtonElement).click();
    http.expectOne('/api/assets/catalog').flush({}, { status: 500, statusText: 'x' });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(q('install-failed')).not.toBeNull();
    expect(q('install-licence-read')).not.toBeNull();
  });

  it('shows no decision block for what the plan does not ask', () => {
    const { q } = mount({ licences: [], tokens: [], install: [plan.install[0]] });
    expect(q('install-licences')).toBeNull();
    expect(q('install-outside')).toBeNull();
    expect(q('install-tokens')).toBeNull();
  });

  describe('downloading each item', () => {
    const OUT = 'detail.safetensors';
    const URL = 'https://models.example.org/detail.safetensors';
    const confirm = (m: ReturnType<typeof mount>) => {
      m.fixture.detectChanges();
    };
    const accept = async (m: ReturnType<typeof mount>) => {
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
    };
    const go = async (m: ReturnType<typeof mount>, name: string) => {
      goOf(m, name).click();
      await Promise.resolve();
    };
    const finish = async (m: ReturnType<typeof mount>, body: object, status = 202) => {
      m.http.expectOne('/api/import/install').flush(body, { status, statusText: 'x' });
      for (let i = 0; i < 6; i++) await Promise.resolve();
      m.fixture.detectChanges();
    };
    const record = (state: DownloadRecord['state'], over: Partial<DownloadRecord> = {}): DownloadRecord => ({ id: 'dl-1', state, kind: 'model', name: 'x', files: [], source: URL, bytes: 1, total: 2, created_at: '', ...over });

    it('has no general Install button: each model has its own Download, and the one with a licence is off until it is accepted', async () => {
      const m = mount();
      expect(m.q('install-go')).toBeNull();
      expect(goOf(m, 'MiniMax H3').disabled).toBe(true);
      expect(m.q('install-item-MiniMax H3')?.textContent).toContain('licencia');
      await accept(m);
      expect(goOf(m, 'MiniMax H3').disabled).toBe(false);
    });

    it('keeps a file outside the catalog in one card, out of the list: its address, and Download naming the host it comes from', () => {
      const m = mount();
      expect(m.q(`install-item-${OUT}`)).toBeNull();
      const card = m.q(`install-outside-${OUT}`);
      expect(card?.closest('[data-testid="install-unresolved"]')).not.toBeNull();
      expect(card?.querySelector('[data-testid="install-given"]')?.textContent).toContain(URL);
      expect(goOf(m, OUT).textContent).toContain('models.example.org');
      expect(goOf(m, OUT).disabled).toBe(false);
      m.http.expectNone('/api/import/install');
    });

    it('keeps Download off for a model that needs a key that is not set', () => {
      const m = mount({ install: [{ ...plan.install[0], licence: undefined, token: 'civitai' }], licences: [] });
      expect(goOf(m, 'MiniMax H3').disabled).toBe(true);
      expect(m.q('install-item-why')?.textContent).toContain('clave');
    });

    it('downloads a model of the catalog alone, the way the Models page does, with the licence the person accepted', async () => {
      const m = mount();
      await accept(m);
      await go(m, 'MiniMax H3');
      m.fixture.detectChanges();
      expect(m.start).toHaveBeenCalledWith({ id: 'video-h3', accept_licence: 'h3-lic' });
      m.http.expectNone('/api/import/install');
      expect(m.q('install-item-MiniMax H3')?.querySelector('[data-testid="install-item-state"]')).not.toBeNull();
      expect(m.q(`install-outside-${OUT}`)?.querySelector('[data-testid="install-item-state"]')).toBeNull();
    });

    it('downloads a file outside the catalog through the plan, with only its address and no licence of another item', async () => {
      const m = mount();
      await accept(m);
      confirm(m);
      await go(m, OUT);
      expect(m.http.expectOne('/api/import/install').request.body).toEqual({ install_id: 'plan-1', accept_licences: [], confirm_urls: [URL], client: 'dashboard-full' });
      expect(m.start).not.toHaveBeenCalled();
    });

    it('shows the progress in the line of the item and asks to read the file again when it ended well', async () => {
      const m = mount();
      confirm(m);
      await go(m, OUT);
      m.downloads.set([record('running')]);
      await finish(m, { downloads: [{ id: 'dl-1', item: OUT }], skipped: [] });
      expect(m.refresh).toHaveBeenCalled();
      const row = m.q(`install-outside-${OUT}`);
      expect(row?.querySelector('[data-testid="install-item-bar"]')).not.toBeNull();
      expect(row?.textContent).toContain('50 %');
      expect(row?.querySelector('[data-testid="install-item-go"]')).toBeNull();
      expect(m.reread).not.toHaveBeenCalled();
      m.downloads.set([record('succeeded', { bytes: 2 })]);
      m.fixture.detectChanges();
      expect(m.reread).toHaveBeenCalledTimes(1);
    });

    it('shows a download that is already running for the item, started elsewhere', () => {
      const m = mount();
      m.downloads.set([record('running', { id: 'other', source: 'catalog:video-h3' })]);
      m.fixture.detectChanges();
      expect(m.q('install-item-MiniMax H3')?.querySelector('[data-testid="install-item-bar"]')).not.toBeNull();
    });

    it('does not read the file again when a download failed: says why in its line and offers Download again', async () => {
      const m = mount();
      confirm(m);
      await go(m, OUT);
      m.downloads.set([record('failed', { error: 'hash mismatch' })]);
      await finish(m, { downloads: [{ id: 'dl-1', item: OUT }], skipped: [] });
      m.fixture.detectChanges();
      expect(m.reread).not.toHaveBeenCalled();
      expect(m.q('install-some-failed')).not.toBeNull();
      expect(m.q(`install-outside-${OUT}`)?.textContent).toContain('hash mismatch');
      expect(goOf(m, OUT).disabled).toBe(false);
    });

    it('says in the line of the item why the server did not start it', async () => {
      const m = mount();
      confirm(m);
      await go(m, OUT);
      await finish(m, { downloads: [], skipped: [{ item: OUT, reason: 'the host is not allowed' }] });
      expect(m.q(`install-outside-${OUT}`)?.querySelector('[data-testid="install-item-error"]')?.textContent).toContain('the host is not allowed');
    });

    it('takes an answer with no lists (the server sends null) as a download that started, with no error', async () => {
      const m = mount();
      await go(m, OUT);
      m.downloads.set([record('running')]);
      await finish(m, { downloads: [{ id: 'dl-1', item: OUT }], skipped: null });
      expect(m.q('install-item-error')).toBeNull();
      expect(m.q(`install-outside-${OUT}`)?.querySelector('[data-testid="install-item-bar"]')).not.toBeNull();
    });

    it('cancels the download of an item when asked: its Download comes back and nothing is said to have failed', async () => {
      const m = mount();
      await go(m, OUT);
      m.downloads.set([record('running')]);
      await finish(m, { downloads: [{ id: 'dl-1', item: OUT }], skipped: [] });
      (m.q('install-item-cancel') as HTMLButtonElement).click();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      m.fixture.detectChanges();
      expect(m.cancel).toHaveBeenCalledWith('dl-1');
      expect(goOf(m, OUT)).not.toBeNull();
      expect(m.q('install-some-failed')).toBeNull();
      expect(m.reread).not.toHaveBeenCalled();
    });

    it('cancels what is downloading under a licence when its acceptance is taken back', async () => {
      const m = mount();
      await accept(m);
      await go(m, 'MiniMax H3');
      m.fixture.detectChanges();
      (m.q('install-licence-takeback') as HTMLButtonElement).click();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      m.fixture.detectChanges();
      expect(m.cancel).toHaveBeenCalledWith('dl-own');
      expect(goOf(m, 'MiniMax H3').disabled).toBe(true);
    });

    it('says the plan expired on a 404 and offers to open the file again', async () => {
      const m = mount();
      confirm(m);
      await go(m, OUT);
      await finish(m, { error: { message: 'gone' } }, 404);
      expect(m.q('install-expired')).not.toBeNull();
      (m.q('install-reopen') as HTMLButtonElement).click();
      expect(m.reread).toHaveBeenCalledTimes(1);
    });

    it('shows the server reason for any other refusal in the line and keeps the button', async () => {
      const m = mount();
      confirm(m);
      await go(m, OUT);
      await finish(m, { error: { message: 'confirm_urls: not a list' } }, 400);
      expect(m.q('install-item-error')?.textContent).toContain('confirm_urls');
      expect(goOf(m, OUT).disabled).toBe(false);
    });

    it('keeps every Download off when the plan does not fit, and says why', () => {
      const m = mount({ fits: false });
      expect(goOf(m, 'MiniMax H3').disabled).toBe(true);
      expect(goOf(m, OUT).disabled).toBe(true);
      expect(m.q('install-item-why')?.textContent).toContain('sitio');
    });

    it('keeps a licence ticked that the new plan still asks for and forgets the one it no longer asks for, when the file is read again', async () => {
      const m = mount();
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
      expect(m.component['accepted']().size).toBe(1);
      m.fixture.componentRef.setInput('installId', 'plan-2');
      m.fixture.detectChanges();
      expect(m.component['accepted']().size).toBe(1);
      expect(goOf(m, 'MiniMax H3').disabled).toBe(false);
      m.fixture.componentRef.setInput('plan', { ...m.component['plan'](), licences: [] });
      m.fixture.componentRef.setInput('installId', 'plan-3');
      m.fixture.detectChanges();
      expect(m.component['accepted']().size).toBe(0);
    });
  });
});


describe('RecipeInstallComponent: an address for a model the file only names', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const CHECKPOINT = 'ltx-2.3-22b-distilled-fp8.safetensors';
  const LORA = 'ltx-2.3-22b-distilled-lora-384-1.1.safetensors';
  const unresolved: ImportInstallUnresolved[] = [CHECKPOINT, LORA].map((file) => ({ file, role: file === LORA ? 'lora' : 'checkpoint', reason: 'the file records no address', action: 'drop' }));
  const own: Partial<ImportInstallPlan> = { install: [], licences: [], tokens: [], unresolved, disk_bytes: 0 };
  const blob = (file: string) => `https://huggingface.co/Lightricks/LTX-2.3/blob/main/${file}`;
  const resolve = (file: string) => `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${file}`;
  const outside = (file: string): ImportInstallItem => ({
    kind: 'model', action: 'install', id: '', name: file, size: 600e6, outside: true, host: 'huggingface.co', hash_from_host: true, licence: 'hf:Lightricks/LTX-2.3', files: [{ name: file, url: resolve(file) }],
  });
  /** The plan the server answers when these files got an address. */
  const answered = (files: string[], skipped: { item: string; reason: string }[] = []) => ({
    install: {
      install: files.map(outside),
      licences: files.length ? [{ id: 'hf:Lightricks/LTX-2.3', items: files, terms: { id: 'hf:Lightricks/LTX-2.3', name: 'Other (custom terms)', commercial: 'unknown' } }] : [],
      tokens: [],
      unresolved: unresolved.filter((u) => !files.includes(u.file)),
      disk_bytes: 600e6 * files.length,
      free_bytes: 100e9,
      fits: true,
    },
    install_id: 'plan-1',
    skipped,
  });
  const ticks = async (m: ReturnType<typeof mount>) => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
    m.fixture.detectChanges();
  };
  /** Types the address in the field of the model and presses its button, the way the person does. */
  const give = async (m: ReturnType<typeof mount>, file: string, url: string) => {
    const form = m.q(`install-address-${file}`) as HTMLElement;
    const input = form.querySelector('input') as HTMLInputElement;
    input.value = url;
    input.dispatchEvent(new Event('input'));
    m.fixture.detectChanges();
    (form.querySelector('[data-testid="install-address-use"]') as HTMLButtonElement).click();
    await Promise.resolve();
  };

  it('asks for the plan again with the address and shows the model outside the catalog, unconfirmed, with its licence', async () => {
    const m = mount(own);
    expect(m.q('install-outside')).toBeNull();
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body).toEqual({ install_id: 'plan-1', urls: { [CHECKPOINT]: blob(CHECKPOINT) } });
    req.flush(answered([CHECKPOINT]));
    await ticks(m);
    expect(m.q(`install-outside-${CHECKPOINT}`)?.textContent).toContain('huggingface.co');
    expect(m.q(`install-outside-${CHECKPOINT}`)?.textContent).toContain(resolve(CHECKPOINT));
    expect(m.q('install-given')?.textContent).toContain(resolve(CHECKPOINT));
    expect(m.q(`install-outside-${CHECKPOINT}`)?.querySelector('[data-testid="install-licence-read"]')).not.toBeNull();
    expect(m.q(`install-address-${CHECKPOINT}`)).toBeNull();
    expect(m.q(`install-address-${LORA}`)).not.toBeNull();
  });

  it('sends only the new address with the next one: the server keeps the ones given before in the plan', async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    await give(m, LORA, blob(LORA));
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body).toEqual({ install_id: 'plan-1', urls: { [LORA]: blob(LORA) } });
    req.flush(answered([CHECKPOINT, LORA]));
    await ticks(m);
    expect(m.q('install-unresolved-count')?.textContent).toContain('2');
    expect(m.el.querySelectorAll('[data-testid="install-unresolved"] [data-testid="install-given"]')).toHaveLength(2);
  });

  it('keeps a model the server did not take unresolved, with its reason under it, and does not send that address again', async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, 'https://files.example.net/ltx.safetensors');
    m.http.expectOne('/api/import/plan').flush(answered([], [{ item: CHECKPOINT, reason: 'files.example.net is not a host files are downloaded from' }]));
    await ticks(m);
    expect(m.q(`install-unresolved-${CHECKPOINT}`)?.querySelector('[data-testid="install-address-problem"]')?.textContent).toContain('files.example.net');
    expect(m.q('install-outside')).toBeNull();
    await give(m, LORA, blob(LORA));
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body.urls).toEqual({ [LORA]: blob(LORA) });
    req.flush(answered([LORA]));
    await ticks(m);
    expect(m.q(`install-unresolved-${CHECKPOINT}`)?.querySelector('[data-testid="install-address-problem"]'), 'the reason stays until it is tried again').not.toBeNull();
  });

  it('says what a 400 says under the model, and that the plan expired on a 404 with the way to open the file again', async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush({ error: { message: 'urls: the plan is not waiting for it' } }, { status: 400, statusText: 'x' });
    await ticks(m);
    expect(m.q(`install-unresolved-${CHECKPOINT}`)?.querySelector('[data-testid="install-address-problem"]')?.textContent).toContain('the plan is not waiting for it');
    expect(m.q('install-outside')).toBeNull();
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush({}, { status: 404, statusText: 'x' });
    await ticks(m);
    expect(m.q('install-expired')).not.toBeNull();
  });

  it('downloads with the address of the plan, not the page typed, in confirm_urls, with the licence accepted and with no urls', async () => {
    const m = mount(own, 'hf:Lightricks/LTX-2.3');
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    m.fixture.detectChanges();
    expect((m.q('install-item-go') as HTMLButtonElement).disabled).toBe(true);
    (m.q('install-licence-read') as HTMLButtonElement).click();
    await ticks(m);
    (m.q('install-item-go') as HTMLButtonElement).click();
    await Promise.resolve();
    const req = m.http.expectOne('/api/import/install');
    expect(req.request.body).toEqual({ install_id: 'plan-1', accept_licences: ['hf:Lightricks/LTX-2.3'], confirm_urls: [resolve(CHECKPOINT)], client: 'dashboard-full' });
    req.flush({ downloads: [], skipped: [] }, { status: 202, statusText: 'x' });
    await ticks(m);
  });

  const take = async (m: ReturnType<typeof mount>, file: string) => {
    (m.el.querySelector(`[data-testid="install-outside-${file}"] [data-testid="install-given-takeback"]`) as HTMLButtonElement).click();
    await Promise.resolve();
  };
  /** Both models given an address, both ticked. */
  const both = async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    await give(m, LORA, blob(LORA));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT, LORA]));
    await ticks(m);
    m.fixture.detectChanges();
    return m;
  };

  it('takes an address back with an empty address: the model is unresolved again with its field, its tick and its line go, and the other address stays', async () => {
    const m = await both();
    await take(m, LORA);
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body).toEqual({ install_id: 'plan-1', urls: { [LORA]: '' } });
    req.flush(answered([CHECKPOINT]));
    await ticks(m);
    expect(m.q(`install-outside-${LORA}`)).toBeNull();
    expect(m.q(`install-address-${LORA}`)).not.toBeNull();
    expect(m.q(`install-outside-${CHECKPOINT}`)).not.toBeNull();
    expect(m.el.querySelectorAll('[data-testid="install-given"]')).toHaveLength(1);
    expect(m.component['given']()).toEqual({ [CHECKPOINT]: blob(CHECKPOINT) });
  });

  it('can give another address after taking one back (changing it)', async () => {
    const m = await both();
    await take(m, LORA);
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    await give(m, LORA, 'https://civitai.com/api/download/models/1');
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body.urls).toEqual({ [LORA]: 'https://civitai.com/api/download/models/1' });
    req.flush(answered([CHECKPOINT, LORA]));
    await ticks(m);
    expect(m.component['given']()[LORA]).toBe('https://civitai.com/api/download/models/1');
  });

  it('tells under the model what the server says when the address cannot be taken back (the file is already on the server), and leaves it as it was', async () => {
    const m = await both();
    await take(m, CHECKPOINT);
    m.http.expectOne('/api/import/plan').flush({ error: { message: `${CHECKPOINT} is already on this server (downloaded or given): delete it first to change its address` } }, { status: 400, statusText: 'x' });
    await ticks(m);
    expect(m.q(`install-outside-${CHECKPOINT}`)?.querySelector('[data-testid="install-given-problem"]')?.textContent).toContain('already on this server');
    expect(m.q(`install-outside-${CHECKPOINT}`)).not.toBeNull();
    expect(m.component['given']()[CHECKPOINT]).toBe(blob(CHECKPOINT));
  });

  it('says the plan expired when taking an address back finds no plan', async () => {
    const m = await both();
    await take(m, LORA);
    m.http.expectOne('/api/import/plan').flush({}, { status: 404, statusText: 'x' });
    await ticks(m);
    expect(m.q('install-expired')).not.toBeNull();
  });

  it('offers no way to take back an address the file itself recorded, only the ones the person gave', () => {
    const { q } = mount();
    expect(q('install-outside-detail.safetensors')).not.toBeNull();
    expect(q('install-given-takeback')).toBeNull();
  });

  it('forgets the addresses and the plan made again when the file is read again', async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    m.fixture.componentRef.setInput('installId', 'plan-2');
    m.fixture.detectChanges();
    await ticks(m);
    expect(m.q('install-outside')).toBeNull();
    expect(m.q(`install-address-${CHECKPOINT}`)).not.toBeNull();
    expect(m.component['given']()).toEqual({});
  });
});

describe('RecipeInstallComponent: Search for a missing file and the installed equivalent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const CHECKPOINT = 'ltx-2.3-22b-distilled-fp8.safetensors';
  const LORA = 'ltx-2.3-22b-distilled-lora-384-1.1.safetensors';
  const unresolved: ImportInstallUnresolved[] = [
    { file: CHECKPOINT, role: 'checkpoint', reason: 'the file records no address', action: 'drop', alternatives: [{ catalog_id: 'ltx-2.3-q4', name: 'LTX 2.3 22B (Q4)', file: '/m/q4.gguf', differs: true, note: 'a Q4 instead of the fp8' }] },
    { file: LORA, role: 'lora', reason: 'the file records no address', action: 'drop' },
  ];
  const own: Partial<ImportInstallPlan> = { install: [], licences: [], tokens: [], unresolved, disk_bytes: 0 };
  const official = `https://huggingface.co/Lightricks/LTX-2.3/resolve/main/${CHECKPOINT}`;
  const ticks = async (m: ReturnType<typeof mount>) => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
    m.fixture.detectChanges();
  };

  it('asks nothing when the plan is shown, asks Hugging Face through the server only when Search is pressed, and lists the answer', async () => {
    const m = mount(own);
    m.http.expectNone('/api/import/find');
    (m.q('install-find-all') as HTMLButtonElement).click();
    await Promise.resolve();
    const req = m.http.expectOne('/api/import/find');
    expect(req.request.body).toEqual({ install_id: 'plan-1' });
    m.fixture.detectChanges();
    expect((m.q('install-find-all') as HTMLButtonElement).disabled, 'off while it runs').toBe(true);
    req.flush({ install_id: 'plan-1', needs: [{ file: CHECKPOINT, role: 'checkpoint', suggestions: [{ url: official, repo: 'Lightricks/LTX-2.3', official: true }] }, { file: LORA, suggestions: [], note: 'nobody has it' }] });
    await ticks(m);
    expect(m.el.querySelectorAll('[data-testid="install-suggestion"]')).toHaveLength(1);
    expect(m.q(`install-unresolved-${LORA}`)?.querySelector('[data-testid="install-find-note"]')?.textContent).toContain('nobody has it');
    expect((m.q('install-find-all') as HTMLButtonElement).disabled).toBe(false);
  });

  it('sends no sources for Automatic and the sites named for the others, Hugging Face first for Both', async () => {
    const m = mount(own);
    const ask = async (site: string | null) => {
      if (site) m.q(`install-site-${site}`)?.querySelector('button')?.click();
      m.fixture.detectChanges();
      (m.q('install-find-all') as HTMLButtonElement).click();
      await Promise.resolve();
      const req = m.http.expectOne('/api/import/find');
      const body = req.request.body;
      req.flush({ install_id: 'plan-1', needs: [] });
      await ticks(m);
      return body;
    };
    expect(await ask(null)).toEqual({ install_id: 'plan-1' });
    expect(await ask('huggingface')).toEqual({ install_id: 'plan-1', sources: ['huggingface'] });
    expect(await ask('civitai')).toEqual({ install_id: 'plan-1', sources: ['civitai'] });
    expect(await ask('both')).toEqual({ install_id: 'plan-1', sources: ['huggingface', 'civitai'] });
    expect(await ask('auto')).toEqual({ install_id: 'plan-1' });
  });

  it('keeps the suggestions on screen when the site is changed and asks nothing', async () => {
    const m = mount(own);
    (m.q('install-find-all') as HTMLButtonElement).click();
    await Promise.resolve();
    m.http.expectOne('/api/import/find').flush({ install_id: 'plan-1', needs: [{ file: CHECKPOINT, suggestions: [{ url: official, repo: 'Lightricks/LTX-2.3', official: true }] }] });
    await ticks(m);
    m.q('install-site-civitai')?.querySelector('button')?.click();
    m.fixture.detectChanges();
    m.http.expectNone('/api/import/find');
    expect(m.el.querySelectorAll('[data-testid="install-suggestion"]')).toHaveLength(1);
  });

  it('does not offer Civitai nor Both in the public edition, and offers them when the edition is private', () => {
    const pub = mount(own, 'h3-lic', { edition: 'public' });
    expect(pub.q('install-site-auto')).not.toBeNull();
    expect(pub.q('install-site-huggingface')).not.toBeNull();
    expect(pub.q('install-site-civitai')).toBeNull();
    expect(pub.q('install-site-both')).toBeNull();
    const priv = mount(own, 'h3-lic', { edition: 'private' });
    expect(priv.q('install-site-civitai')).not.toBeNull();
    expect(priv.q('install-site-both')).not.toBeNull();
  });

  it('takes a chosen suggestion as an address of the plan: the same call, nothing downloaded, the model outside the catalog unconfirmed', async () => {
    const m = mount(own);
    (m.q(`install-unresolved-${CHECKPOINT}`)?.querySelector('[data-testid="install-find"]') as HTMLButtonElement).click();
    await Promise.resolve();
    m.http.expectOne('/api/import/find').flush({ install_id: 'plan-1', needs: [{ file: CHECKPOINT, suggestions: [{ url: official, repo: 'Lightricks/LTX-2.3', official: true }] }] });
    await ticks(m);
    (m.el.querySelector('[data-testid="install-suggestion-use"]') as HTMLButtonElement).click();
    await Promise.resolve();
    const plan = m.http.expectOne('/api/import/plan');
    expect(plan.request.body).toEqual({ install_id: 'plan-1', urls: { [CHECKPOINT]: official } });
    plan.flush({
      install: { install: [{ kind: 'model', action: 'install', id: '', name: CHECKPOINT, size: 1, outside: true, host: 'huggingface.co', hash_from_host: true, files: [{ name: CHECKPOINT, url: official }] }], unresolved: unresolved.filter((u) => u.file === LORA), disk_bytes: 1, fits: true },
      install_id: 'plan-1',
      skipped: [],
    });
    await ticks(m);
    expect(m.q(`install-outside-${CHECKPOINT}`)).not.toBeNull();
    expect(m.el.querySelector('[data-testid="install-suggestions"]'), 'the suggestions of that file are gone').toBeNull();
    m.http.expectNone('/api/import/install');
  });

  it('says the plan expired when the search answers 404', async () => {
    const m = mount(own);
    (m.q('install-find-all') as HTMLButtonElement).click();
    await Promise.resolve();
    m.http.expectOne('/api/import/find').flush({ error: { code: 'not_found', message: 'gone' } }, { status: 404, statusText: 'Not Found' });
    await ticks(m);
    expect(m.component['expired']()).toBe(true);
  });

  it('shows the failure of a search that did not get through', async () => {
    const m = mount(own);
    (m.q('install-find-all') as HTMLButtonElement).click();
    await Promise.resolve();
    m.http.expectOne('/api/import/find').flush({ error: { code: 'internal', message: 'no route' } }, { status: 500, statusText: 'Error' });
    await ticks(m);
    expect(m.q('install-find-problem')?.textContent).toContain('no route');
  });

  it('uses the installed equivalent only when asked: `use` alone, the plan answered replaces the one on screen and its scenes go to the dialog', async () => {
    const m = mount(own);
    const again = vi.fn();
    m.fixture.componentInstance.again.subscribe(again);
    expect(m.q('install-alt-note')?.textContent).toContain('a Q4 instead of the fp8');
    m.http.expectNone('/api/import/plan');
    (m.q('install-alt-use') as HTMLButtonElement).click();
    await Promise.resolve();
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body).toEqual({ install_id: 'plan-1', use: { [CHECKPOINT]: 'ltx-2.3-q4' } });
    req.flush({ install: { install: [], unresolved: unresolved.filter((u) => u.file === LORA), disk_bytes: 0, fits: true }, install_id: 'plan-1', again: 'scenes: []\n# q4', skipped: [] });
    await ticks(m);
    expect(m.q(`install-unresolved-${CHECKPOINT}`)).toBeNull();
    expect(m.q(`install-unresolved-${LORA}`)).not.toBeNull();
    expect(again).toHaveBeenCalledWith('scenes: []\n# q4');
  });

  it('shows the message of a 400 under the file and keeps the plan as it was', async () => {
    const m = mount(own);
    (m.q('install-alt-use') as HTMLButtonElement).click();
    await Promise.resolve();
    m.http.expectOne('/api/import/plan').flush({ error: { code: 'invalid_request', message: 'use: not offered for that file' } }, { status: 400, statusText: 'Bad Request' });
    await ticks(m);
    expect(m.q(`install-unresolved-${CHECKPOINT}`)?.textContent).toContain('use: not offered for that file');
    expect(m.q(`install-unresolved-${CHECKPOINT}`)).not.toBeNull();
  });
});

