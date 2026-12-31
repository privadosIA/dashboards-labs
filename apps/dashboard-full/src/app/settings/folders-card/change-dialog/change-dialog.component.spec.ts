import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';

import { FolderAccept, FolderJob, FolderProblem, FolderVerdict } from '../../../core/api.models';
import { folder, job, refusal } from '../folders.fixtures';
import { FoldersStore } from '../folders.store';
import { ChangeDialogComponent } from './change-dialog.component';

const verdict = (over: Partial<FolderVerdict> = {}): FolderVerdict => ({ ok: true, dir: '/mnt/nas/models', problems: [], warnings: [], needed_bytes: 120_000_000_000, free_bytes: 1_800_000_000_000, same_disk: false, network: true, verify_seconds: 40, ...over });

describe('ChangeDialogComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ChangeDialogComponent>;
  let el: HTMLElement;
  let closed: FolderJob | undefined | 'never';
  let store: { change: ReturnType<typeof vi.fn>; refuse: ReturnType<typeof vi.fn> };

  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const go = () => q('folders-dialog-go') as HTMLButtonElement;
  /** Ticks the box of a warning. */
  const tick = (code: string) => {
    (q(`folders-dialog-accept-${code}`)?.querySelector('input') as HTMLInputElement).click();
    fixture.detectChanges();
  };
  const settle = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    fixture.detectChanges();
  };
  const open = (role: 'models' | 'media' = 'models') => {
    fixture = TestBed.createComponent(ChangeDialogComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  };
  /** Types a path and lets the server look at it, with what it answers. */
  const type = async (dir: string, answer: FolderVerdict, mode: 'copy' | 'use' = 'copy') => {
    const input = q('folders-dialog-dir') as HTMLInputElement;
    input.value = dir;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(500);
    const req = http.expectOne('/api/folders/check');
    expect(req.request.body).toEqual({ role: 'models', dir, mode });
    req.flush(answer);
    await settle();
  };

  beforeEach(() => {
    closed = 'never';
    store = { change: vi.fn(), refuse: vi.fn() };
    TestBed.configureTestingModule({
      imports: [ChangeDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TicketService, useValue: { withTicket: (url: string) => url } },
        { provide: MAT_DIALOG_DATA, useValue: { folder: folder(), store: store as unknown as FoldersStore } },
        { provide: MatDialogRef, useValue: { close: (v?: FolderJob) => (closed = v) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    vi.useFakeTimers();
  });
  afterEach(() => {
    fixture?.destroy();
    vi.useRealTimers();
    http.verify();
  });

  it('opens with copy chosen, no check made and Continue off, and says the folder in use now', async () => {
    open();
    expect(q('folders-dialog-current')?.textContent).toBe('/srv/veritmo/models');
    expect((q('folders-dialog-copy')?.querySelector('input') as HTMLInputElement).checked).toBe(true);
    expect((q('folders-dialog-use')?.querySelector('input') as HTMLInputElement).checked).toBe(false);
    expect(go().disabled).toBe(true);
    expect(q('folders-dialog-copy')).not.toBeNull();
    expect(q('folders-dialog-use')).not.toBeNull();
    http.expectNone('/api/folders/check');
  });

  it('leaving the field after the path was looked at asks nothing again, so that pressing Continue is not lost', async () => {
    open();
    await type('/mnt/nas/models', verdict({ dir: '/mnt/nas/models' }));
    (q('folders-dialog-dir') as HTMLInputElement).dispatchEvent(new Event('blur'));
    await settle();
    http.expectNone('/api/folders/check');
    expect(go().disabled).toBe(false);
  });

  it('names its group of options by the legend that is there', async () => {
    open();
    const group = el.querySelector('mat-radio-group')!;
    const label = group.getAttribute('aria-labelledby')!;
    expect(el.querySelector(`legend#${label}`)).not.toBeNull();
  });

  it('waits for the last key before the server looks at the path, once', async () => {
    open();
    const input = q('folders-dialog-dir') as HTMLInputElement;
    for (const text of ['/m', '/mn', '/mnt/nas/models']) {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await vi.advanceTimersByTimeAsync(200);
    }
    http.expectNone('/api/folders/check');
    await vi.advanceTimersByTimeAsync(400);
    const req = http.expectOne('/api/folders/check');
    expect(req.request.body).toEqual({ role: 'models', dir: '/mnt/nas/models', mode: 'copy' });
    req.flush(verdict());
    await settle();
  });

  it('an accepted path shows what the copy needs and what the new folder has, and lets Continue send the change as it was understood', async () => {
    open();
    await type('/mnt/nas/models', verdict({ dir: '/mnt/nas/models' }));
    expect(q('folders-dialog-space')?.textContent).toContain('GB');
    expect(go().disabled).toBe(false);
    store.change.mockResolvedValue(job({ state: 'checking' }));
    go().click();
    await settle();
    expect(store.change).toHaveBeenCalledWith({ role: 'models', dir: '/mnt/nas/models', mode: 'copy', accept: [] });
    expect((closed as FolderJob).state).toBe('checking');
  });

  it('with some of it there already says what is left to write and what is there', async () => {
    open();
    await type('/mnt/nas/models', verdict({ needed_bytes: 40_000_000_000, total_bytes: 120_000_000_000, already_bytes: 80_000_000_000 }));
    expect(q('folders-dialog-needed')?.textContent).toContain('37');
    expect(q('folders-dialog-already')?.textContent).toContain('74');
    expect(q('folders-dialog-space')?.textContent).toContain('Aún necesita');
  });

  it('files that cannot be read stop the change, with their names, and nothing can be accepted', async () => {
    open();
    await type('/mnt/nas/models', verdict({ ok: false, problems: [{ code: 'unreadable', message: 'x', detail: { count: 12, examples: ['sd/a.safetensors', 'sd/b.safetensors'] } }] }));
    expect(q('folders-dialog-problems')?.querySelector('[data-code="unreadable"]')).not.toBeNull();
    expect(q('folders-dialog-examples-unreadable')?.textContent).toContain('sd/a.safetensors');
    expect(q('folders-dialog-examples-unreadable')?.textContent).toContain('10 más');
    expect(q('folders-dialog-accept-unreadable')).toBeNull();
    expect(go().disabled).toBe(true);
  });

  it('links that lead nowhere are a warning to accept, and the change is sent with it accepted', async () => {
    open();
    await type('/mnt/nas/models', verdict({ warnings: [{ code: 'not_copied', message: 'x', detail: { count: 2, examples: ['sd/broken-link.safetensors', 'lora/old'] } }] }));
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-not_copied')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    expect(go().disabled).toBe(false);
    store.change.mockResolvedValue(job({ state: 'checking' }));
    go().click();
    await settle();
    expect(store.change).toHaveBeenCalledWith({ role: 'models', dir: '/mnt/nas/models', mode: 'copy', accept: ['not_copied'] });
  });

  it('a problem stops the change with its words and keeps Continue off', async () => {
    open();
    await type('/mnt/nas-off/models', verdict({ ok: false, problems: [{ code: 'not_mounted', message: 'The disk is not mounted.' }, { code: 'no_room', message: 'x', detail: { needed_bytes: 5, free_bytes: 2 } }] }));
    const problems = q('folders-dialog-problems')!;
    expect(problems.querySelectorAll('li').length).toBe(2);
    expect(problems.querySelector('[data-code="not_mounted"]')).not.toBeNull();
    expect(go().disabled).toBe(true);
    go().click();
    await settle();
    expect(store.change).not.toHaveBeenCalled();
  });

  it('a code it does not know shows the server\'s sentence', async () => {
    open();
    await type('/x/y', verdict({ ok: false, problems: [{ code: 'something_new', message: 'Brand new refusal.' }] }));
    expect(q('folders-dialog-problems')?.textContent).toContain('Brand new refusal.');
  });

  it('a path of another folder, relative, does not count for the one typed after it', async () => {
    open();
    await type('/mnt/nas/models', verdict({ dir: '/mnt/nas/models' }));
    expect(go().disabled).toBe(false);
    const input = q('folders-dialog-dir') as HTMLInputElement;
    input.value = '/mnt/other';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    // what was said of the other path is not the answer for this one
    expect(go().disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    http.expectOne('/api/folders/check').flush(verdict({ dir: '/mnt/other' }));
    await settle();
    expect(go().disabled).toBe(false);
  });

  it('with the choice the check is made again, and use says it starts from zero', async () => {
    open();
    await type('/mnt/nas/models', verdict());
    (q('folders-dialog-use')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    const req = http.expectOne('/api/folders/check');
    expect(req.request.body).toEqual({ role: 'models', dir: '/mnt/nas/models', mode: 'use' });
    req.flush(verdict({ needed_bytes: 0 }));
    await settle();
    expect(q('folders-dialog-zero')).not.toBeNull();
    expect(q('folders-dialog-space')).toBeNull();
    store.change.mockResolvedValue(job({ mode: 'use' }));
    go().click();
    await settle();
    expect(store.change).toHaveBeenCalledWith({ role: 'models', dir: '/mnt/nas/models', mode: 'use', accept: [] });
  });

  it('a warning has to be accepted by ticking it, and what was ticked goes in the change', async () => {
    open();
    await type('/mnt/nas/models', verdict({ warnings: [{ code: 'foreign_files', message: 'x', detail: { count: 4, examples: ['notes.txt', 'thesis.docx'] } }, { code: 'in_use_by_other', message: 'y' }] }));
    expect(q('folders-dialog-warnings')?.querySelectorAll('li[data-code]').length).toBe(2);
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-foreign_files')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-in_use_by_other')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    expect(go().disabled).toBe(false);
    store.change.mockResolvedValue(job());
    go().click();
    await settle();
    expect(store.change.mock.calls[0][0].accept.sort()).toEqual(['foreign_files', 'in_use_by_other']);
  });

  it('the old folder of the other one that stays is said with its path and size, needs its acceptance and goes in the change', async () => {
    open();
    await type('/mnt/nas/models', verdict({ warnings: [{ code: 'old_stays', message: 'x', detail: { other: '/srv/demo/projects.before-1e0c0abf', role: 'media', bytes: 3_775_873_903, files: 154 } }] }));
    const text = q('folders-dialog-warnings')?.textContent ?? '';
    expect(text).toContain('La carpeta vieja de los proyectos');
    expect(text).toContain('/srv/demo/projects.before-1e0c0abf');
    expect(text).toContain('3,5 GB');
    expect(text).toContain('154 ficheros');
    expect(text).toContain('a mano');
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-old_stays')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    expect(go().disabled).toBe(false);
    store.change.mockResolvedValue(job());
    go().click();
    await settle();
    expect(store.change.mock.calls[0][0].accept).toEqual(['old_stays']);
  });

  it('the models of the folder are counted in one closed line, and what is not ready is listed with its reason, an icon and a word', async () => {
    const items = [
      { id: 'a', name: 'Base SDXL', fit: { status: 'ready' as const, reasons: [] } },
      { id: 'b', name: 'Wan 2.2 14B', fit: { status: 'tight' as const, reasons: [{ code: 'tight_vram', severity: 'warn' as const, text: { es: 'Cabe justo en la tarjeta.', en: 'It just fits on the card.' } }] } },
      { id: 'c', name: 'Ideogram 4.6', fit: { status: 'unfit' as const, reasons: [{ code: 'missing_program', severity: 'blocks' as const, text: { es: 'Falta Ideogram.', en: 'Ideogram is missing.' }, detail: { program: 'sd-ideogram', setup_feature: 'image.ideogram' } }] } },
    ];
    open();
    await type('/mnt/nas/models', verdict({ models_summary: { total: 3, ready: 1, tight: 1, need_program: 1, incomplete: 0, unfit: 0, unknown: 0, others: 12, text: { es: '3 modelos: 1 listo, 1 justo, 1 necesita otro programa', en: '3 models: 1 ready, 1 tight, 1 needs another program' }, items } }));
    expect(q('folders-dialog-summary-text')?.textContent).toContain('3 modelos: 1 listo, 1 justo, 1 necesita otro programa');
    expect((q('folders-dialog-summary') as HTMLDetailsElement).open).toBe(false);
    const rows = [...(q('folders-dialog-summary-items')?.querySelectorAll('li') ?? [])];
    expect(rows.map((r) => r.getAttribute('data-status'))).toEqual(['tight', 'unfit']);
    expect(rows[0].textContent).toContain('Justo');
    expect(rows[0].querySelector('mat-icon')?.textContent).toBe('warning');
    expect(rows[0].textContent).toContain('Wan 2.2 14B');
    expect(rows[0].textContent).toContain('Cabe justo en la tarjeta.');
    expect(rows[1].querySelector('mat-icon')?.textContent).toBe('block');
    expect(q('folders-dialog-summary-others')?.textContent).toContain('12');
    // it is a warning: Continue is on
    expect(go().disabled).toBe(false);
  });

  it('a folder with no models has no summary', async () => {
    open();
    await type('/mnt/nas/models', verdict());
    expect(q('folders-dialog-summary')).toBeNull();
  });

  it('files with the same name and other content are named, counted and need their own acceptance, and the originals are said to stay beside', async () => {
    open();
    await type('/mnt/conflict/models', verdict({ dir: '/mnt/conflict/models', warnings: [{ code: 'conflicting_files', message: 'x', detail: { count: 12, examples: ['sd/base.safetensors', 'lora/anime.safetensors', 'config.json'] } }] }));
    const examples = q('folders-dialog-examples-conflicting_files')!;
    expect(examples.textContent).toContain('sd/base.safetensors');
    expect(examples.textContent).toContain('lora/anime.safetensors');
    expect(examples.textContent).toContain('+ 9');
    expect(q('folders-dialog-warnings')?.textContent).toContain('12');
    expect(q('folders-dialog-warnings')?.textContent).toContain('replaced-by-veritmo');
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-conflicting_files')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    store.change.mockResolvedValue(job());
    go().click();
    await settle();
    expect(store.change).toHaveBeenCalledWith({ role: 'models', dir: '/mnt/conflict/models', mode: 'copy', accept: ['conflicting_files'] });
  });

  it('what was ticked for one path is not ticked for another, even for the same kind of warning', async () => {
    open();
    await type('/a', verdict({ dir: '/a', warnings: [{ code: 'foreign_files', message: 'x', detail: { count: 1 } }] }));
    (q('folders-dialog-accept-foreign_files')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    const input = q('folders-dialog-dir') as HTMLInputElement;
    input.value = '/b';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(500);
    http.expectOne('/api/folders/check').flush(verdict({ dir: '/b', warnings: [{ code: 'foreign_files', message: 'x', detail: { count: 2 } }] }));
    await settle();
    expect(go().disabled).toBe(true);
  });

  it('in a container says what to do in its own words, apart from the command, which is the only thing the box holds and copies', async () => {
    open();
    const detail = { command: 'pct set <CTID> -mp<N> <host-path>,mp=/data/models', container: 'lxc', run_on: 'host' as const, mount_at: '/data/models', change: 'mount_point' as const, fill_in: ['CTID', 'N', 'host-path'] };
    await type('/data/models', verdict({ ok: false, dir: '/data/models', container: 'lxc', problems: [{ code: 'not_visible_in_container', message: 'On the Proxmox host: pct set …', detail }] }));
    expect(q('folders-command')?.textContent).toBe('pct set <CTID> -mp<N> <host-path>,mp=/data/models');
    expect(q('folders-dialog-help')?.textContent).toContain('punto de montaje');
    expect(q('folders-dialog-help')?.textContent).toContain('/data/models');
    expect(q('folders-dialog-help')?.textContent).not.toContain('Proxmox host');
    expect(q('folders-dialog-markers')?.textContent).toContain('CTID: el número del contenedor');
    expect(q('folders-dialog-markers')?.querySelectorAll('li').length).toBe(3);
    expect(go().disabled).toBe(true);
    (q('folders-dialog-recheck') as HTMLButtonElement).click();
    const req = http.expectOne('/api/folders/check');
    req.flush(verdict({ dir: '/data/models' }));
    await settle();
    expect(q('folders-command')).toBeNull();
    expect(q('folders-dialog-help')).toBeNull();
    expect(go().disabled).toBe(false);
  });

  it('a folder on the disk of the container is a warning: it recommends mounting, and ticking its box lets the person go on', async () => {
    open();
    const detail = { command: 'pct set <CTID> -mp<N> <host-path>,mp=/srv/models', container: 'lxc', run_on: 'host' as const, mount_at: '/srv/models', change: 'mount_point' as const, fill_in: ['CTID', 'N', 'host-path'] };
    await type('/srv/models', verdict({ ok: true, dir: '/srv/models', container: 'lxc', warnings: [{ code: 'container_disk', message: 'x', detail }] }));
    expect(q('folders-dialog-warnings')?.textContent).toContain('disco propio del contenedor');
    expect(q('folders-dialog-warnings')?.textContent).toContain('Para dejarlo a salvo');
    expect(q('folders-dialog-warnings')?.querySelector('[data-testid="folders-command"]')?.textContent).toBe('pct set <CTID> -mp<N> <host-path>,mp=/srv/models');
    expect(q('folders-dialog-command')).toBeNull(); // not a problem: nothing is asked before going on
    expect(go().disabled).toBe(true); // until it is ticked
    tick('container_disk');
    expect(go().disabled).toBe(false);
  });

  it('the warning of an older server (not_visible_in_container as a warning) is said as the disk of the container and also lets go on once ticked', async () => {
    open();
    await type('/srv/models', verdict({ ok: true, dir: '/srv/models', warnings: [{ code: 'not_visible_in_container', message: 'x', detail: { command: 'pct set <CTID> -mp<N> <host-path>,mp=/srv/models', change: 'mount_point', mount_at: '/srv/models' } }] }));
    expect(q('folders-dialog-warnings')?.textContent).toContain('disco propio del contenedor');
    tick('not_visible_in_container');
    expect(go().disabled).toBe(false);
  });

  it('no warning that exists keeps the button off once it is ticked (only problems do)', async () => {
    const every: Record<FolderAccept | 'not_visible_in_container', FolderProblem> = {
      foreign_files: { code: 'foreign_files', message: 'x', detail: { count: 2, examples: ['a'] } },
      missing_projects: { code: 'missing_projects', message: 'x', detail: { count: 3 } },
      created_since: { code: 'created_since', message: 'x', detail: { count: 3 } },
      references: { code: 'references', message: 'x', detail: { count: 3 } },
      in_use_by_other: { code: 'in_use_by_other', message: 'x' },
      conflicting_files: { code: 'conflicting_files', message: 'x', detail: { count: 3, examples: ['a'] } },
      not_copied: { code: 'not_copied', message: 'x', detail: { count: 3, examples: ['a'] } },
      container_disk: { code: 'container_disk', message: 'x', detail: { command: 'pct set <CTID> -mp<N> <host-path>,mp=/srv/m', change: 'mount_point', mount_at: '/srv/m', fill_in: ['CTID'] } },
      not_visible_in_container: { code: 'not_visible_in_container', message: 'x', detail: { command: '<host-path>:/srv/m', change: 'bind_mount', mount_at: '/srv/m' } },
    };
    for (const [code, warning] of Object.entries(every)) {
      open();
      await type('/mnt/nas/models', verdict({ ok: true, warnings: [warning] }));
      expect(go().disabled, `${code} before ticking`).toBe(true);
      tick(code);
      expect(go().disabled, `${code} ticked`).toBe(false);
      fixture.destroy();
    }
  });

  it('copying into a folder that holds everything says so, with no figures of room, even when the server leaves needed_bytes out', async () => {
    open();
    const there = verdict({ already_bytes: 120_000_000_000, total_bytes: 120_000_000_000 });
    delete (there as { needed_bytes?: number }).needed_bytes;
    await type('/mnt/nas/models', there);
    expect(q('folders-dialog-all-there')?.textContent).toContain('Ya está todo ahí: solo se comprueba');
    expect(q('folders-dialog-needed')).toBeNull();
    expect(q('folders-dialog-space')?.textContent).toContain('Disco de red');
    expect(go().disabled).toBe(false);
  });

  it('with Docker says it is a volume and names only the marker the server names', async () => {
    open();
    await type('/data/models', verdict({ ok: false, dir: '/data/models', container: 'docker', problems: [{ code: 'not_visible_in_container', message: 'x', detail: { command: '<host-path>:/data/models', container: 'docker', run_on: 'host', mount_at: '/data/models', change: 'bind_mount', fill_in: ['host-path'] } }] }));
    expect(q('folders-dialog-help')?.textContent).toContain('volumen');
    expect(q('folders-dialog-markers')?.querySelectorAll('li').length).toBe(1);
    expect(q('folders-command')?.textContent).toBe('<host-path>:/data/models');
  });

  it('a disk that is not mounted has no command to copy: it says where to mount it and does not go on', async () => {
    open();
    await type('/mnt/nas/models', verdict({ ok: false, dir: '/mnt/nas/models', container: 'lxc', problems: [{ code: 'not_mounted', message: 'x', detail: { container: 'lxc', run_on: 'host', mount_at: '/mnt/nas/models', change: 'mount_disk', path: '/mnt/nas' } }] }));
    expect(q('folders-dialog-help')?.textContent).toContain('/mnt/nas');
    expect(q('folders-command')).toBeNull();
    expect(q('folders-dialog-markers')).toBeNull();
    expect(go().disabled).toBe(true);
  });

  it('the copy does not go on when it does not fit, even if the server did not say it', async () => {
    open();
    await type('/mnt/small', verdict({ dir: '/mnt/small', needed_bytes: 200, free_bytes: 100 }));
    expect(go().disabled).toBe(true);
    expect(q('folders-dialog-space')).not.toBeNull();
  });

  it('says what is running when the server refuses the change, with a link to each, and the row says it too', async () => {
    open();
    await type('/mnt/nas/models', verdict());
    const error = new HttpErrorResponse({ status: 409, error: refusal('busy', { busy: [{ kind: 'download', id: 'dl-2' }] }) });
    store.change.mockRejectedValue(error);
    go().click();
    await settle();
    expect(q('folders-dialog-refusal')).not.toBeNull();
    expect(q('folders-dialog-busy')?.querySelector('a')?.getAttribute('href')).toBe('/models');
    expect(store.refuse).toHaveBeenCalledWith('models', error);
    expect(closed).toBe('never');
  });

  it('a warning that comes up only when the change is sent is shown like a check, and has to be accepted', async () => {
    open();
    await type('/mnt/nas/models', verdict());
    store.change.mockRejectedValueOnce(new HttpErrorResponse({ status: 422, error: refusal('x', { problems: [], warnings: [{ code: 'created_since', message: 'z', detail: { count: 3 } }] }) }));
    go().click();
    await settle();
    expect(q('folders-dialog-warnings')?.querySelector('[data-code="created_since"]')).not.toBeNull();
    expect(go().disabled).toBe(true);
    (q('folders-dialog-accept-created_since')?.querySelector('input') as HTMLInputElement).click();
    await settle();
    store.change.mockResolvedValue(job());
    go().click();
    await settle();
    expect(store.change).toHaveBeenLastCalledWith({ role: 'models', dir: '/mnt/nas/models', mode: 'copy', accept: ['created_since'] });
  });

  it('Cancel is the bordered button at the far left and closes with nothing', async () => {
    open();
    const cancel = q('folders-dialog-cancel')!;
    expect(cancel.className).toContain('mat-mdc-outlined-button');
    expect(q('folders-dialog-go')!.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });
});
