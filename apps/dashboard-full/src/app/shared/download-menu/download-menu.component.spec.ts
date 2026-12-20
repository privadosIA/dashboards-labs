import { TestBed } from '@angular/core/testing';

import { DownloadMenuComponent } from './download-menu.component';

function mount(url: string, over: { name?: string; appearance?: 'icon' | 'stroked'; label?: string } = {}) {
  const fixture = TestBed.createComponent(DownloadMenuComponent);
  fixture.componentRef.setInput('url', url);
  for (const [key, value] of Object.entries(over)) fixture.componentRef.setInput(key, value);
  fixture.componentRef.setInput('testid', 'dl');
  fixture.detectChanges();
  return fixture;
}

/** The items live in an overlay: open the menu and read them there. */
async function items(fixture: ReturnType<typeof mount>): Promise<{ plain: HTMLAnchorElement; strip: HTMLAnchorElement }> {
  (fixture.nativeElement.querySelector('[data-testid=dl]') as HTMLElement).click();
  fixture.detectChanges();
  await fixture.whenStable();
  const plain = document.querySelector('[data-testid=dl-plain]') as HTMLAnchorElement;
  const strip = document.querySelector('[data-testid=dl-strip]') as HTMLAnchorElement;
  return { plain, strip };
}

describe('DownloadMenuComponent', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')));

  it('offers the file as it is and a copy without metadata, under the same name', async () => {
    const { plain, strip } = await items(mount('/api/projects/p/artifacts/out/a.png?ticket=t', { name: 'a' }));
    expect(plain.getAttribute('href')).toBe('/api/projects/p/artifacts/out/a.png?ticket=t');
    expect(strip.getAttribute('href')).toBe('/api/projects/p/artifacts/out/a.png?ticket=t&strip=true');
    expect(plain.getAttribute('download')).toBe('a');
    expect(strip.getAttribute('download')).toBe('a');
    expect(plain.getAttribute('href')).not.toContain('strip');
  });

  it('starts the query when the address has none', async () => {
    const { strip } = await items(mount('/x/y.mp4'));
    expect(strip.getAttribute('href')).toBe('/x/y.mp4?strip=true');
  });

  it('is an icon button with a name for a screen reader, or a labelled one', () => {
    const icon = mount('/a.png', { appearance: 'icon' });
    expect(icon.nativeElement.querySelector('[data-testid=dl]').getAttribute('aria-label')).toBeTruthy();
    const text = mount('/a.png', { label: 'final.mp4' });
    expect(text.nativeElement.querySelector('[data-testid=dl]').textContent).toContain('final.mp4');
  });
  it('saves a file at another origin from memory: its two links carry the save-link directive', async () => {
    const { plain, strip } = await items(mount('http://192.168.50.180:4666/api/projects/p/artifacts/out/a.png?ticket=t', { name: 'a' }));
    expect(plain.hasAttribute('appsavelink')).toBe(true);
    expect(strip.hasAttribute('appsavelink')).toBe(true);
  });
});
