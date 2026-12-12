import { TestBed } from '@angular/core/testing';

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
});
