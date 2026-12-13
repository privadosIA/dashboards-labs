import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LabWindowService } from '@lab/window-ui';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { DownloadRecord, ImportInstallItem, ImportInstallPlan, ImportInstallUnresolved } from '../../../core/api.models';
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

export function mount(over: Partial<ImportInstallPlan> = {}, agreed: string | null = 'h3-lic') {
  TestBed.resetTestingModule();
  const open = vi.fn(() => ({ afterClosed: () => of(agreed) }));
  const downloads = signal<DownloadRecord[]>([]);
  const refresh = vi.fn(async () => undefined);
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: TicketService, useValue: { withTicket: (u: string) => u } }, { provide: ModelsStore, useValue: { downloads, refresh } }],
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
  return { fixture, http, el, q, open, downloads, refresh, reread, component: fixture.componentInstance as unknown as Record<string, any> };
}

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
    expect(q('install-licence-hf:acme/styles')?.textContent).toContain('style.safetensors');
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
      (m.q('install-go') as HTMLButtonElement).click();
      await Promise.resolve();
      return m.http.expectOne('/api/import/install');
    };

    it('sends no licence nobody ticked', async () => {
      const m = mount(outsidePlan, 'hf:acme/styles');
      (m.q('install-confirm')?.querySelector('input') as HTMLInputElement).click();
      m.fixture.detectChanges();
      const req = await send(m);
      expect(req.request.body.accept_licences).toEqual([]);
      req.flush({ downloads: [], skipped: [{ item: 'style.safetensors', reason: 'its licence (hf:acme/styles) was not accepted' }] }, { status: 202, statusText: 'x' });
      expect(m.open).not.toHaveBeenCalled();
    });

    it('sends exactly the licence the person read and ticked in its dialog', async () => {
      const m = mount(outsidePlan, 'hf:acme/styles');
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
      expect(m.open).toHaveBeenCalledOnce();
      (m.q('install-confirm')?.querySelector('input') as HTMLInputElement).click();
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

  it('confirms an outside address one item at a time, never by itself', () => {
    const { fixture, q, component } = mount();
    expect(component['confirmed']().size).toBe(0);
    const box = q('install-confirm')?.querySelector('input') as HTMLInputElement;
    box.click();
    fixture.detectChanges();
    expect([...component['confirmed']()]).toEqual(['model:detail.safetensors']);
    box.click();
    fixture.detectChanges();
    expect(component['confirmed']().size).toBe(0);
  });

  it('shows no decision block for what the plan does not ask', () => {
    const { q } = mount({ licences: [], tokens: [], install: [plan.install[0]] });
    expect(q('install-licences')).toBeNull();
    expect(q('install-outside')).toBeNull();
    expect(q('install-tokens')).toBeNull();
  });

  describe('installing', () => {
    const go = async (m: ReturnType<typeof mount>) => {
      (m.q('install-go') as HTMLButtonElement).click();
      await Promise.resolve();
    };
    const finish = async (m: ReturnType<typeof mount>, body: object, status = 202) => {
      m.http.expectOne('/api/import/install').flush(body, { status, statusText: 'x' });
      for (let i = 0; i < 6; i++) await Promise.resolve();
      m.fixture.detectChanges();
    };

    it('sends nothing accepted and nothing confirmed when nothing was ticked, with the client', async () => {
      const m = mount();
      await go(m);
      const req = m.http.expectOne('/api/import/install');
      expect(req.request.body).toEqual({ install_id: 'plan-1', accept_licences: [], confirm_urls: [], client: 'dashboard-full' });
      req.flush({ downloads: [], skipped: [{ item: 'MiniMax H3', reason: 'its licence was not accepted' }] }, { status: 202, statusText: 'x' });
      for (let i = 0; i < 6; i++) await Promise.resolve();
      m.fixture.detectChanges();
      expect(m.q('install-skipped-MiniMax H3')?.textContent).toContain('its licence was not accepted');
    });

    it('sends the licence the person accepted and the address they confirmed', async () => {
      const m = mount();
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
      (m.q('install-confirm')?.querySelector('input') as HTMLInputElement).click();
      m.fixture.detectChanges();
      await go(m);
      expect(m.http.expectOne('/api/import/install').request.body).toEqual({
        install_id: 'plan-1', accept_licences: ['h3-lic'], confirm_urls: ['https://models.example.org/detail.safetensors'], client: 'dashboard-full',
      });
    });

    it('follows the downloads and asks to read the file again when they all ended well', async () => {
      const m = mount();
      await go(m);
      m.downloads.set([{ id: 'dl-1', state: 'running', kind: 'model', name: 'x', files: [], source: 'catalog:x', bytes: 1, total: 2, created_at: '' }]);
      await finish(m, { downloads: [{ id: 'dl-1', item: 'MiniMax H3' }], skipped: [] });
      expect(m.refresh).toHaveBeenCalled();
      expect(m.q('install-line-MiniMax H3')).not.toBeNull();
      expect(m.reread).not.toHaveBeenCalled();
      m.downloads.set([{ id: 'dl-1', state: 'succeeded', kind: 'model', name: 'x', files: [], source: 'catalog:x', bytes: 2, total: 2, created_at: '' }]);
      m.fixture.detectChanges();
      expect(m.reread).toHaveBeenCalledTimes(1);
    });

    it('does not read the file again when a download failed, and says so', async () => {
      const m = mount();
      await go(m);
      m.downloads.set([{ id: 'dl-1', state: 'failed', kind: 'model', name: 'x', files: [], source: 'u', bytes: 1, total: 2, error: 'hash mismatch', created_at: '' }]);
      await finish(m, { downloads: [{ id: 'dl-1', item: 'detail.safetensors' }], skipped: [] });
      m.fixture.detectChanges();
      expect(m.reread).not.toHaveBeenCalled();
      expect(m.q('install-some-failed')).not.toBeNull();
      expect(m.q('install-line-detail.safetensors')?.textContent).toContain('hash mismatch');
    });

    it('says the plan expired on a 404 and offers to open the file again', async () => {
      const m = mount();
      await go(m);
      await finish(m, { error: { message: 'gone' } }, 404);
      expect(m.q('install-expired')).not.toBeNull();
      expect(m.q('install-go')).toBeNull();
      (m.q('install-reopen') as HTMLButtonElement).click();
      expect(m.reread).toHaveBeenCalledTimes(1);
    });

    it('shows the server reason for any other refusal and keeps the button', async () => {
      const m = mount();
      await go(m);
      await finish(m, { error: { message: 'accept_licences: not a list' } }, 400);
      expect(m.q('install-error')?.textContent).toContain('accept_licences');
      expect((m.q('install-go') as HTMLButtonElement).disabled).toBe(false);
    });

    it('disables Install when the plan does not fit, and says why', () => {
      const m = mount({ fits: false });
      expect((m.q('install-go') as HTMLButtonElement).disabled).toBe(true);
      expect(m.q('install-go-why')).not.toBeNull();
    });

    it('forgets what was ticked and started when the file is read again with another plan', async () => {
      const m = mount();
      (m.q('install-licence-read') as HTMLButtonElement).click();
      await settle(m.http);
      m.fixture.detectChanges();
      expect(m.component['accepted']().size).toBe(1);
      m.fixture.componentRef.setInput('installId', 'plan-2');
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
    expect(m.q('install-given')?.textContent).toContain(blob(CHECKPOINT));
    expect(m.component['confirmed']().size).toBe(0);
    expect(m.q('install-licence-hf:Lightricks/LTX-2.3')?.textContent).toContain(CHECKPOINT);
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
    expect(m.q('install-unresolved-block')).toBeNull();
    expect(m.el.querySelectorAll('[data-testid="install-given"]')).toHaveLength(2);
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

  it('installs with the address of the plan, not the page typed, in confirm_urls, and with no urls', async () => {
    const m = mount(own);
    await give(m, CHECKPOINT, blob(CHECKPOINT));
    m.http.expectOne('/api/import/plan').flush(answered([CHECKPOINT]));
    await ticks(m);
    (m.q('install-confirm')?.querySelector('input') as HTMLInputElement).click();
    m.fixture.detectChanges();
    (m.q('install-go') as HTMLButtonElement).click();
    await Promise.resolve();
    const req = m.http.expectOne('/api/import/install');
    expect(req.request.body).toEqual({ install_id: 'plan-1', accept_licences: [], confirm_urls: [resolve(CHECKPOINT)], client: 'dashboard-full' });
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
    for (const box of Array.from(m.el.querySelectorAll('[data-testid="install-confirm"] input')) as HTMLInputElement[]) box.click();
    m.fixture.detectChanges();
    return m;
  };

  it('takes an address back with an empty address: the model is unresolved again with its field, its tick and its line go, and the other address stays', async () => {
    const m = await both();
    expect(m.component['confirmed']().size).toBe(2);
    await take(m, LORA);
    const req = m.http.expectOne('/api/import/plan');
    expect(req.request.body).toEqual({ install_id: 'plan-1', urls: { [LORA]: '' } });
    req.flush(answered([CHECKPOINT]));
    await ticks(m);
    expect(m.q(`install-outside-${LORA}`)).toBeNull();
    expect(m.q(`install-address-${LORA}`)).not.toBeNull();
    expect(m.q(`install-outside-${CHECKPOINT}`)).not.toBeNull();
    expect(m.el.querySelectorAll('[data-testid="install-given"]')).toHaveLength(1);
    expect([...m.component['confirmed']()]).toEqual([`model:${CHECKPOINT}`]);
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
    expect(m.component['confirmed']().size).toBe(2);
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
