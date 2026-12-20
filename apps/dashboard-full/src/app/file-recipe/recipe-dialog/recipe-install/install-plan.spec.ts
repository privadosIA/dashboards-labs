import { CatalogEntry, ImportInstallItem, ImportInstallPlan } from '../../../core/api.models';
import { downloadView, entryOfLicence, entryOfTerms, installRequest, isHttpAddress, itemKey, needsConfirm, sourcesOf, urlsOf, verdictView } from './install-plan';

const model = (over: Partial<ImportInstallItem> = {}): ImportInstallItem => ({ kind: 'model', action: 'install', id: 'wan5b', name: 'Wan 2.2 5B', size: 100, ...over });
const outside = model({ id: '', name: 'detail.safetensors', outside: true, host: 'models.example.org', files: [{ name: 'detail.safetensors', url: 'https://models.example.org/detail.safetensors' }] });
const h3 = model({ id: 'h3', name: 'H3', licence: 'h3-lic' });
const plan = (over: Partial<ImportInstallPlan> = {}): ImportInstallPlan => ({ install: [model(), h3, outside], licences: [{ id: 'h3-lic', items: ['H3'] }], disk_bytes: 300, fits: true, ...over });

describe('the install plan', () => {
  it('keys an item by its entry, or by its file name when it is outside the catalog', () => {
    expect(itemKey(model())).toBe('model:wan5b');
    expect(itemKey(outside)).toBe('model:detail.safetensors');
    expect(itemKey(model({ kind: 'component', id: 'ffmpeg' }))).toBe('component:ffmpeg');
  });

  it('knows the addresses and what needs a confirmation', () => {
    expect(urlsOf(outside)).toEqual(['https://models.example.org/detail.safetensors']);
    expect(urlsOf(model())).toEqual([]);
    expect(needsConfirm(outside)).toBe(true);
    expect(needsConfirm(model())).toBe(false);
  });

  it('sends nothing accepted and nothing confirmed when the person ticked nothing', () => {
    expect(installRequest('p1', plan(), new Set(), new Set())).toEqual({ install_id: 'p1', accept_licences: [], confirm_urls: [], client: 'dashboard-full' });
  });

  it('sends only the licences the plan asks for and the addresses of the confirmed items', () => {
    const body = installRequest('p1', plan(), new Set(['h3-lic', 'not-in-the-plan']), new Set([itemKey(outside), itemKey(model())]));
    expect(body.accept_licences).toEqual(['h3-lic']);
    expect(body.confirm_urls).toEqual(['https://models.example.org/detail.safetensors']);
  });

  it('confirms the address of the plan (the file, not the page the person typed) and sends no urls: the server keeps the addresses given', () => {
    const named = model({ id: '', name: 'ltx.safetensors', outside: true, host: 'huggingface.co', files: [{ name: 'ltx.safetensors', url: 'https://huggingface.co/acme/ltx/resolve/main/ltx.safetensors' }] });
    const body = installRequest('p1', plan({ install: [named] }), new Set(), new Set([itemKey(named)]));
    expect(body.confirm_urls).toEqual(['https://huggingface.co/acme/ltx/resolve/main/ltx.safetensors']);
    expect('urls' in body).toBe(false);
  });

  it('tells an address the server can follow from what is not one', () => {
    expect(isHttpAddress('https://huggingface.co/acme/ltx/blob/main/ltx.safetensors')).toBe(true);
    expect(isHttpAddress('  http://nas.lan/models/ltx.safetensors ')).toBe(true);
    for (const bad of ['', 'models/ltx.safetensors', 'huggingface.co/acme/ltx', 'ftp://nas.lan/ltx.safetensors', 'file:///home/me/ltx.safetensors', 'https://']) expect(isHttpAddress(bad)).toBe(false);
  });

  it('tells a download with an icon and a word, and one that has not begun as starting', () => {
    expect(downloadView('running')).toEqual({ icon: 'downloading', text: 'Descargando' });
    expect(downloadView('succeeded').icon).toBe('check_circle');
    expect(downloadView(undefined).icon).toBe('hourglass_empty');
  });

  it('finds the catalog entry of a licence, preferring the item that is installed', () => {
    const entry = (id: string, licence: string) => ({ id, licence_id: licence }) as unknown as CatalogEntry;
    const entries = [entry('a', 'h3-lic'), entry('h3', 'h3-lic'), entry('b', 'other')];
    expect(entryOfLicence(entries, plan(), 'h3-lic')?.id).toBe('h3');
    expect(entryOfLicence(entries, plan({ install: [] }), 'h3-lic')?.id).toBe('a');
    expect(entryOfLicence(entries, plan(), 'unknown')).toBeUndefined();
  });

  it('puts the terms of the plan in the shape the licence dialog takes, named after what needs them, and has none from a server that sends none', () => {
    const entry = entryOfTerms({ id: 'h3-lic', items: ['MiniMax H3', 'H3 Q8'], terms: { id: 'other', name: 'H3 licence', commercial: 'conditions', territory: 'not the EU' } });
    expect(entry?.name).toBe('MiniMax H3, H3 Q8');
    expect(entry?.licence_id).toBe('h3-lic');
    expect(entry?.licence).toEqual({ id: 'h3-lic', name: 'H3 licence', commercial: 'conditions', territory: 'not the EU' });
    expect(entryOfTerms({ id: 'h3-lic', items: ['MiniMax H3'] })).toBeNull();
  });

  it('tells the verdict with an icon and a word, nothing when empty, and the text of a newer one', () => {
    expect(verdictView('yes')?.icon).toBe('check_circle');
    expect(verdictView('tight')?.icon).toBe('warning');
    expect(verdictView('no')?.icon).toBe('block');
    expect(verdictView('')).toBeNull();
    expect(verdictView(undefined)).toBeNull();
    expect(verdictView('maybe')?.text).toBe('maybe');
  });
});

describe('where the search looks', () => {
  it('sends no `sources` for Automatic, one site for a site and both in order for Both', () => {
    expect(sourcesOf('auto')).toBeUndefined();
    expect(sourcesOf('huggingface')).toEqual(['huggingface']);
    expect(sourcesOf('civitai')).toEqual(['civitai']);
    expect(sourcesOf('both')).toEqual(['huggingface', 'civitai']);
  });
});
