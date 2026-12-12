import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { DownloadRecord, ImportInstallResponse } from '../../../../core/api.models';
import { ModelsStore } from '../../../../core/models.store';
import { InstallProgressComponent } from './install-progress.component';

const record = (id: string, state: DownloadRecord['state'], over: Partial<DownloadRecord> = {}): DownloadRecord => ({
  id, state, kind: 'model', name: id, files: [], source: 'catalog:x', bytes: 0, created_at: '', ...over,
});

function mount(answer: ImportInstallResponse, records: DownloadRecord[], programs: string[] = []) {
  const downloads = signal(records);
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ModelsStore, useValue: { downloads } }] });
  const fixture = TestBed.createComponent(InstallProgressComponent);
  fixture.componentRef.setInput('started', answer);
  fixture.componentRef.setInput('programs', programs);
  const ended = vi.fn();
  fixture.componentInstance.ended.subscribe(ended);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, downloads, ended, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

describe('InstallProgressComponent', () => {
  it('draws a line per download and follows it to its end, saying so once and well', () => {
    const { fixture, downloads, ended, q } = mount({ downloads: [{ id: 'dl-1', item: 'Wan' }], skipped: [] }, [record('dl-1', 'running', { bytes: 50, total: 100 })]);
    expect(q('install-line-Wan')?.getAttribute('data-state')).toBe('running');
    expect(q('install-line-Wan')?.querySelector('mat-progress-bar')?.getAttribute('aria-valuenow')).toBe('50');
    expect(ended).not.toHaveBeenCalled();
    downloads.set([record('dl-1', 'succeeded', { bytes: 100, total: 100 })]);
    fixture.detectChanges();
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith(true);
    fixture.detectChanges();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('says a failed download failed with the server reason, and that not everything went well', () => {
    const { q, ended } = mount(
      { downloads: [{ id: 'dl-1', item: 'Wan' }, { id: 'dl-2', item: 'Style' }], skipped: [] },
      [record('dl-1', 'succeeded'), record('dl-2', 'failed', { error: 'the SHA-256 does not match' })],
    );
    expect(q('install-line-Style')?.textContent).toContain('the SHA-256 does not match');
    expect(q('install-line-Style')?.textContent).toContain('Falló');
    expect(ended).toHaveBeenCalledWith(false);
  });

  it('lists what was skipped with its reason, and sends a program to the Environment page', () => {
    const { q, ended } = mount({ downloads: [], skipped: [{ item: 'FFmpeg', reason: 'a program is not installed here' }, { item: 'H3', reason: 'its licence was not accepted' }] }, [], ['FFmpeg']);
    expect(q('install-skipped-FFmpeg')?.textContent).toContain('a program is not installed here');
    expect(q('install-skipped-FFmpeg')?.querySelector('a')?.getAttribute('href')).toBe('/environment');
    expect(q('install-skipped-H3')?.querySelector('a')).toBeNull();
    expect(ended).not.toHaveBeenCalled();
  });

  it('waits while the store does not know the download yet', () => {
    const { q, ended } = mount({ downloads: [{ id: 'dl-9', item: 'Late' }], skipped: [] }, []);
    expect(q('install-line-Late')?.getAttribute('data-state')).toBe('starting');
    expect(ended).not.toHaveBeenCalled();
  });
});
