import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ImportInstallPlan } from '../../../../core/api.models';
import { InstallItemsComponent } from './install-items.component';

const GB = 1_000_000_000;
const base: ImportInstallPlan = {
  install: [
    { kind: 'model', action: 'install', id: 'wan5b', name: 'Wan 2.2 5B', size: 5 * GB, for: ['wan2.2_5b.gguf'] },
    { kind: 'component', action: 'upgrade', id: 'ffmpeg', name: 'FFmpeg', size: 90_000_000 },
  ],
  present: ['Stable Diffusion 1.5'],
  notes: ['A quantised file: not byte for byte the same'],
  disk_bytes: 5 * GB,
  free_bytes: 100 * GB,
  fits: true,
  verdict: 'tight',
};

function mount(plan: ImportInstallPlan) {
  const fixture = TestBed.createComponent(InstallItemsComponent);
  fixture.componentRef.setInput('plan', plan);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

describe('InstallItemsComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('lists each item with its size, kind, action and what of the file it is for', () => {
    const { q } = mount(base);
    expect(q('install-item-Wan 2.2 5B')?.textContent).toContain('Modelo');
    expect(q('install-item-Wan 2.2 5B')?.textContent).toContain('wan2.2_5b.gguf');
    expect(q('install-item-FFmpeg')?.textContent).toContain('Programa');
    expect(q('install-item-FFmpeg')?.textContent).toContain('actualizar');
  });

  it('says what is already here, the disk and the verdict as an icon and a word, and the notes as written', () => {
    const { q } = mount(base);
    expect(q('install-present')?.textContent).toContain('Stable Diffusion 1.5');
    expect(q('install-disk')?.textContent).toContain('libres');
    expect(q('install-verdict')?.querySelector('mat-icon')?.textContent).toContain('warning');
    expect(q('install-verdict')?.textContent?.trim().length).toBeGreaterThan('warning'.length);
    expect(q('install-note')?.textContent).toContain('A quantised file');
  });

  it('gives a model with a row its own Download button, off with its reason, and a program the link to the Environment page instead', () => {
    const fixture = TestBed.createComponent(InstallItemsComponent);
    fixture.componentRef.setInput('plan', base);
    fixture.componentRef.setInput('rows', { 'model:wan5b': { blocked: 'Read its licence first', busy: false, percent: null } });
    const asked: string[] = [];
    fixture.componentInstance.download.subscribe((item) => asked.push(item.name));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const row = el.querySelector('[data-testid="install-item-Wan 2.2 5B"]');
    const button = row?.querySelector('[data-testid="install-item-go"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(row?.textContent).toContain('Read its licence first');
    const program = el.querySelector('[data-testid="install-item-FFmpeg"]');
    expect(program?.querySelector('[data-testid="install-item-go"]')).toBeNull();
    expect(program?.querySelector('[data-testid="install-environment-link"]')).not.toBeNull();
    fixture.componentRef.setInput('rows', { 'model:wan5b': { blocked: null, busy: false, percent: null } });
    fixture.detectChanges();
    (el.querySelector('[data-testid="install-item-go"]') as HTMLButtonElement).click();
    expect(asked).toEqual(['Wan 2.2 5B']);
  });

  it('warns that there is no room when the plan does not fit', () => {
    const { q } = mount({ ...base, fits: false, free_bytes: 2 * GB, verdict: 'no' });
    expect(q('install-disk')?.textContent).toContain('no hay sitio');
    expect(q('install-disk')?.classList.contains('disk--short')).toBe(true);
  });

  it('shows nothing of what the server did not say', () => {
    const { q } = mount({ install: base.install, disk_bytes: GB, fits: true });
    expect(q('install-present')).toBeNull();
    expect(q('install-verdict')).toBeNull();
    expect(q('install-note')).toBeNull();
    expect(q('install-disk')?.textContent).toContain('Necesita');
  });

  it('says what a file is for in the workflow and the licence it is published under, linked to its page, also when nothing has to be accepted', () => {
    const { q, el } = mount({
      ...base,
      install: [
        { kind: 'model', action: 'install', name: 'open.safetensors', size: 1, outside: true, host: 'huggingface.co', role: 'checkpoint', licence_name: 'Apache-2.0', licence_url: 'https://huggingface.co/acme/open' },
        { kind: 'model', action: 'install', name: 'style.safetensors', size: 1, role: 'lora', licence_name: 'Other (custom terms)', licence: 'hf:acme/styles' },
        { kind: 'model', action: 'install', name: 'weird.safetensors', size: 1, role: 'upscaler', licence_name: 'MIT', licence_url: 'javascript:alert(1)' },
        { kind: 'model', action: 'install', name: 'plain.safetensors', size: 1 },
      ],
    });
    expect(q('install-item-open.safetensors')?.querySelector('[data-testid="install-role"]')?.textContent).toContain('checkpoint');
    const link = q('install-item-open.safetensors')?.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://huggingface.co/acme/open');
    expect(link?.textContent).toContain('Apache-2.0');
    expect(link?.getAttribute('rel')).toContain('noopener');
    expect(q('install-item-style.safetensors')?.querySelector('[data-testid="install-role"]')?.textContent).toContain('LoRA');
    expect(q('install-item-style.safetensors')?.querySelector('[data-testid="install-licence-name"]')?.textContent).toContain('Other (custom terms)');
    expect(q('install-item-style.safetensors')?.querySelector('a')).toBeNull();
    // a role the page does not know is shown as the server wrote it, and a licence page that is not a web address is not a link
    expect(q('install-item-weird.safetensors')?.querySelector('[data-testid="install-role"]')?.textContent).toContain('upscaler');
    expect(q('install-item-weird.safetensors')?.querySelector('a')).toBeNull();
    expect(q('install-item-weird.safetensors')?.textContent).toContain('MIT');
    expect(q('install-item-plain.safetensors')?.querySelector('[data-testid="install-role"]')).toBeNull();
    expect(q('install-item-plain.safetensors')?.querySelector('[data-testid="install-licence-name"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="install-licence-name"]').length).toBe(3);
  });
});
