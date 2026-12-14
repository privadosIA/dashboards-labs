import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MAX_SAVED_BYTES, SaveLinkDirective } from './save-link.directive';

@Component({
  imports: [SaveLinkDirective],
  template: `<a appSaveLink [href]="url()" [attr.download]="name()" data-testid="link">Download</a>`,
})
class HostComponent {
  readonly url = input.required<string>();
  readonly name = input<string | null>('');
}

function mount(url: string, name: string | null = '') {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentRef.setInput('url', url);
  fixture.componentRef.setInput('name', name);
  fixture.detectChanges();
  return fixture;
}

describe('SaveLinkDirective', () => {
  const OTHER = 'http://192.168.50.180:4666/api/projects/p/artifacts/out/a.png?ticket=t';
  let saved: { href: string; download: string }[];
  let opened: { href: string; target: string }[];
  const realFetch = globalThis.fetch;
  const realClick = HTMLAnchorElement.prototype.click;
  const urlApi = URL as unknown as { createObjectURL?: unknown; revokeObjectURL?: unknown };
  const realCreate = urlApi.createObjectURL;
  const realRevoke = urlApi.revokeObjectURL;

  beforeEach(() => {
    saved = [];
    opened = [];
    urlApi.createObjectURL = () => 'blob:saved';
    urlApi.revokeObjectURL = () => undefined;
    // An anchor click made by the directive does not navigate in the test: it is recorded as a save (it has `download`) or as an opening in a tab.
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.download) saved.push({ href: this.href, download: this.download });
      else opened.push({ href: this.href, target: this.target });
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    HTMLAnchorElement.prototype.click = realClick;
    urlApi.createObjectURL = realCreate;
    urlApi.revokeObjectURL = realRevoke;
  });

  const click = async (fixture: ReturnType<typeof mount>) => {
    const link = fixture.nativeElement.querySelector('[data-testid=link]') as HTMLAnchorElement;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    HTMLElement.prototype.dispatchEvent.call(link, event);
    await new Promise((r) => setTimeout(r));
    return event;
  };
  const answer = (init: { ok?: boolean; length?: number }) => {
    const body = { cancel: vi.fn(async () => undefined) };
    globalThis.fetch = vi.fn(async () => ({ ok: init.ok ?? true, headers: new Headers(init.length === undefined ? {} : { 'content-length': String(init.length) }), body, blob: async () => new Blob(['x']) })) as unknown as typeof fetch;
    return body;
  };

  it('fetches a file at another origin and saves it under its name, with the extension of the address, instead of opening it in the tab', async () => {
    answer({});
    const event = await click(mount(OTHER, 'scene-1'));
    expect(event.defaultPrevented).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(OTHER);
    expect(saved).toEqual([{ href: 'blob:saved', download: 'scene-1.png' }]);
    expect(opened).toEqual([]);
  });

  it('keeps a name that already has an extension, and takes the name from the address when none was asked for', async () => {
    answer({});
    await click(mount(OTHER, 'cover.jpg'));
    await click(mount(OTHER, ''));
    expect(saved.map((x) => x.download)).toEqual(['cover.jpg', 'a.png']);
  });

  it('opens it in a new tab when the server does not answer, refuses, or the file is too big to keep in memory', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await click(mount(OTHER));
    answer({ ok: false });
    await click(mount(OTHER));
    const big = answer({ length: MAX_SAVED_BYTES + 1 });
    await click(mount(OTHER));
    expect(big.cancel).toHaveBeenCalled();
    expect(saved).toEqual([]);
    expect(opened).toHaveLength(3);
    expect(opened[0]).toEqual({ href: OTHER, target: '_blank' });
  });

  it('leaves a link to the same origin, or one without `download`, to the browser: no fetch, no stopped click', async () => {
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    const same = await click(mount('/api/projects/p/artifacts/out/a.png?ticket=t', 'a'));
    const plain = await click(mount(OTHER, null));
    expect(same.defaultPrevented).toBe(false);
    expect(plain.defaultPrevented).toBe(false);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
