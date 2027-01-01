import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { TicketService } from '@lab/server-connection';

import { environment } from '../../../environments/environment';
import { FoldersCardComponent } from './folders-card.component';
import { FoldersStore } from './folders.store';
import { FolderRemoval } from '../../core/api.models';
import { answer, folder, job, media, refusal } from './folders.fixtures';

describe('FoldersCardComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<FoldersCardComponent>;
  let el: HTMLElement;
  let asked: { question?: string; typed?: string }[] = [];
  let confirmed = true;

  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const button = (id: string) => q(id) as HTMLButtonElement;
  const store = () => fixture.debugElement.injector.get(FoldersStore);
  const settle = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    fixture.detectChanges();
  };
  const open = async (res: ReturnType<typeof answer>) => {
    fixture = TestBed.createComponent(FoldersCardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/folders').flush(res);
    await settle();
  };

  beforeEach(() => {
    asked = [];
    confirmed = true;
    TestBed.configureTestingModule({
      imports: [FoldersCardComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TicketService, useValue: { withTicket: (url: string) => url } },
        {
          provide: ConfirmService,
          useValue: {
            ask: (r: { question?: string; typed?: string }) => {
              asked.push(r);
              return Promise.resolve({ confirmed, option: false });
            },
          },
        },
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

  describe('where a folder comes from', () => {
    it('says «fijada» only for a folder that is locked: one set by the environment or a start option, and not locked, says when it was set', async () => {
      await open(answer({ folders: [folder({ source: 'env', locked: false }), media({ source: 'flag', locked: false })] }));
      expect(q('folder-source-models')?.textContent).toContain('puesta al instalar o al arrancar');
      expect(q('folder-source-media')?.textContent).toContain('puesta al instalar o al arrancar');
      expect(q('folder-source-models')?.textContent).not.toContain('fijada');
      await open(answer({ folders: [folder({ source: 'env', locked: true }), media({ source: 'flag', locked: true })], locked: true }));
      expect(q('folder-source-models')?.textContent).toContain('fijada por el entorno del servidor');
      expect(q('folder-source-media')?.textContent).toContain('fijada por una opción de arranque del servidor');
    });
  });

  describe('the folders', () => {
    it('draws the two folders with their path, where it comes from, the free space and Change', async () => {
      await open(answer());
      expect(q('folder-dir-models')?.textContent).toBe('/srv/veritmo/models');
      expect(q('folder-dir-media')?.textContent).toBe('/srv/demo/media');
      expect(q('folder-source-models')?.textContent?.trim()).not.toBe('');
      expect(q('folder-space-models')?.textContent).toContain('GB');
      expect(q('folder-network-media')).toBeNull();
      expect(button('folder-change-models').disabled).toBe(false);
      expect(button('folder-change-media').disabled).toBe(false);
      expect(q('folders-locked')).toBeNull();
      expect(el.id || fixture.nativeElement.getAttribute('id')).toBe('folders');
    });

    it('says a folder is on a network disk and that one is running out of room', async () => {
      await open(answer({ folders: [folder(), media({ network: true, free_bytes: 20_000_000_000, total_bytes: 500_000_000_000 })] }));
      expect(q('folder-network-media')).not.toBeNull();
      expect(q('folder-network-models')).toBeNull();
      expect(q('folder-low-media')).not.toBeNull();
      expect(q('folder-low-models')).toBeNull();
    });

    it('says a folder that is not there is not available, by the kind of fault, and the other still works', async () => {
      await open(answer({ folders: [folder(), media({ available: false, problem: 'The disk is not mounted.', problem_code: 'not_mounted', free_bytes: undefined, total_bytes: undefined, network: true })] }));
      const off = q('folder-off-media')!;
      expect(off).not.toBeNull();
      expect(off.textContent).toContain('The disk is not mounted.');
      expect(q('folder-space-media')).toBeNull();
      expect(q('folder-off-models')).toBeNull();
      expect(button('folder-change-models').disabled).toBe(false);
      // another kind of fault has another sentence
      const first = off.textContent;
      store().folders.set([folder(), media({ available: false, problem: 'It did not answer.', problem_code: 'no_answer' })]);
      fixture.detectChanges();
      expect(q('folder-off-media')?.textContent).not.toBe(first);
    });

    it('a locked folder has no Change and says who fixes it', async () => {
      await open(answer({ folders: [folder({ locked: true, locked_by: 'VERITMO_FOLDERS_LOCK=1', source: 'env' }), media({ locked: true, locked_by: 'VERITMO_FOLDERS_LOCK=1' })], locked: true, locked_by: 'VERITMO_FOLDERS_LOCK=1' }));
      expect(button('folder-change-models').disabled).toBe(true);
      expect(button('folder-change-media').disabled).toBe(true);
      expect(q('folders-locked')?.textContent).toContain('VERITMO_FOLDERS_LOCK=1');
      expect(q('folder-locked-why-models')?.textContent).toContain('VERITMO_FOLDERS_LOCK=1');
      expect(q('folder-locked-models')).not.toBeNull();
    });

    it('in the public demo both folders are fixed by whoever runs it, with no Change button and no setting named', async () => {
      const before = environment.demoNotice;
      environment.demoNotice = true;
      try {
        await open(answer({ folders: [folder({ locked: true }), media({ locked: true })], locked: true }));
        expect(q('folder-change-models')).toBeNull();
        expect(q('folder-change-media')).toBeNull();
        expect(q('folders-locked')?.textContent).toContain('demo');
        expect(q('folder-locked-why-models')?.textContent).toContain('demo');
        expect(q('folders-locked')?.textContent).not.toContain('servidor fijó');
        // not a class the Tailwind bridge has a utility for (`fixed` is `position: fixed`: it took the notice out of the flow and a card covered it)
        expect(q('folders-locked')?.classList.contains('fixed')).toBe(false);
      } finally {
        environment.demoNotice = before;
      }
    });

    it('what the last start did not link is said in words, each by its reason, with the folder and where it would lead', async () => {
      await open(
        answer({
          notes: [
            { code: 'link_note', message: 'x', detail: { reason: 'not_whole', folder: '/opt/veritmo/library', target: '/mnt/nas/_library', first_missing: 'voices/ana.onnx' } },
            { code: 'link_note', message: 'x', detail: { reason: 'real_folder', folder: '/opt/veritmo/voices', target: '/mnt/nas/voices' } },
            { code: 'link_note', message: 'x', detail: { reason: 'leads_elsewhere', folder: '/opt/veritmo/hyperframes', target: '/mnt/nas/hyperframes', current: '/home/ana/hyperframes' } },
            { code: 'link_note', message: 'music-kits could not be linked: permission denied.', detail: { reason: 'error', folder: '/opt/veritmo/music-kits' } },
          ],
        }),
      );
      const rows = [...(q('folders-notes')?.querySelectorAll('li') ?? [])];
      expect(rows.map((r) => r.getAttribute('data-reason'))).toEqual(['not_whole', 'real_folder', 'leads_elsewhere', 'error']);
      expect(rows[0].textContent).toContain('/opt/veritmo/library se queda en la instalación');
      expect(rows[0].textContent).toContain('voices/ana.onnx');
      expect(rows[1].textContent).toContain('carpeta de verdad');
      expect(rows[2].textContent).toContain('/home/ana/hyperframes');
      expect(rows[3].textContent).toBe('music-kits could not be linked: permission denied.');
    });

    it('says nothing of the start when there are no notes', async () => {
      await open(answer());
      expect(q('folders-notes')).toBeNull();
    });

    it('is not drawn on a server without the routes', async () => {
      fixture = TestBed.createComponent(FoldersCardComponent);
      el = fixture.nativeElement;
      fixture.detectChanges();
      http.expectOne('/api/folders').flush({}, { status: 404, statusText: 'Not Found' });
      await settle();
      expect(el.querySelector('mo-panel')).toBeNull();
    });

    it('says the folders could not be read, with a button to try again', async () => {
      fixture = TestBed.createComponent(FoldersCardComponent);
      el = fixture.nativeElement;
      fixture.detectChanges();
      http.expectOne('/api/folders').flush({}, { status: 500, statusText: 'Server Error' });
      await settle();
      expect(q('folders-load-error')).not.toBeNull();
      button('folders-retry').click();
      http.expectOne('/api/folders').flush(answer());
      await settle();
      expect(q('folders-load-error')).toBeNull();
      expect(q('folder-dir-models')).not.toBeNull();
    });
  });

  describe('what prevents a change', () => {
    it('disables Change and lists what is running, each one with a link, when the server refused for that', async () => {
      await open(answer());
      store().refuse(null, new (await import('@angular/common/http')).HttpErrorResponse({ status: 409, error: refusal('busy', { busy: [{ kind: 'run', id: 'r1', project: 'demo' }, { kind: 'download', id: 'dl-2' }] }) }));
      fixture.detectChanges();
      expect(q('folder-refusal-models')).not.toBeNull();
      const run = q('folders-busy-run') as HTMLAnchorElement;
      const download = q('folders-busy-download') as HTMLAnchorElement;
      expect(run.getAttribute('href')).toBe('/runs');
      expect(download.getAttribute('href')).toBe('/models');
      expect(el.querySelectorAll('[data-testid="folders-busy"]').length).toBe(2);
      expect(button('folder-change-models').disabled).toBe(true);
      expect(button('folder-change-media').disabled).toBe(true);
    });

    it('says the reason the server gave when something else stops it, and leaves Change on', async () => {
      await open(answer());
      store().refuse('media', new (await import('@angular/common/http')).HttpErrorResponse({ status: 409, error: refusal('job_running') }));
      fixture.detectChanges();
      expect(q('folder-refusal-media')).not.toBeNull();
      expect(q('folder-refusal-models')).toBeNull();
    });

    it('while a copy goes on or waits for the restart, no other change can start', async () => {
      await open(answer({ job: job({ state: 'copying' }) }));
      expect(button('folder-change-models').disabled).toBe(true);
      expect(button('folder-change-media').disabled).toBe(true);
    });
  });

  describe('the change in progress', () => {
    it('shows the stage, the bar, the numbers, the rate, the time left and the file, and cancels the copy', async () => {
      await open(answer({ job: job({ state: 'copying' }) }));
      expect(q('folders-job')?.getAttribute('data-state')).toBe('copying');
      expect(q('folders-job-bar')?.getAttribute('mode')).toBe('determinate');
      expect(q('folders-job-bar')?.getAttribute('aria-valuenow')).toBe('25');
      expect(q('folders-job-numbers')?.textContent).toContain('345');
      expect(q('folders-job-numbers')?.textContent).toContain('1380');
      expect(q('folders-job-rate')).not.toBeNull();
      expect(q('folders-job-eta')?.textContent).toContain('0:09');
      expect(q('folders-job-file')?.textContent).toContain('sd/model-345.bin');
      button('folders-job-cancel').click();
      http.expectOne('/api/folders/job/cancel').flush(job({ state: 'cancelled', can_resume: true }));
      await settle();
      http.expectOne('/api/folders').flush(answer({ job: job({ state: 'cancelled', can_resume: true }) }));
      await settle();
      expect(q('folders-job-cancelled')).not.toBeNull();
      expect(q('folders-job-cancel')).toBeNull();
      expect(button('folders-job-resume')).not.toBeNull();
    });

    it('the stages that cannot be counted have a bar with no value', async () => {
      await open(answer({ job: job({ state: 'checking', bytes_total: 0, bytes_done: 0, files_total: 0, files_done: 0, rate_bytes_per_second: undefined, eta_seconds: undefined, current_file: undefined }) }));
      expect(q('folders-job-bar')?.getAttribute('mode')).toBe('indeterminate');
      expect(q('folders-job-numbers')).toBeNull();
    });

    it('a stopped copy that comes without counts does not say "0 of N" (what was copied stays in the new folder)', async () => {
      await open(answer({ job: job({ state: 'cancelled', can_resume: true, bytes_done: undefined, files_done: undefined }) }));
      expect(q('folders-job-numbers')).toBeNull();
      await open(answer({ job: job({ state: 'cancelled', can_resume: true }) }));
      expect(q('folders-job-numbers')).not.toBeNull();
    });

    it('says the links that lead nowhere that were left out of the copy', async () => {
      await open(answer({ job: job({ state: 'cancelled', can_resume: true, not_copied: ['sd/broken-link.safetensors', 'lora/old'] }) }));
      expect(q('folders-job-not-copied')?.textContent).toContain('sd/broken-link.safetensors');
      expect(q('folders-job-not-copied')?.textContent).toContain('lora/old');
      await open(answer({ job: job({ state: 'restart-pending', verified: true, writes_blocked: true, not_copied: ['sd/broken-link.safetensors'] }), restart: { pending: true, how: 'automatic' } }));
      expect(q('folders-restart-not-copied')?.textContent).toContain('sd/broken-link.safetensors');
      await open(answer({ job: job({ state: 'cancelled', can_resume: true }) }));
      expect(q('folders-job-not-copied')).toBeNull();
    });

    it('a copy that was cut can go on, and the interrupted one too', async () => {
      await open(answer({ job: job({ state: 'interrupted', can_resume: true }) }));
      expect(q('folders-job-interrupted')).not.toBeNull();
      button('folders-job-resume').click();
      http.expectOne('/api/folders/job/resume').flush(job({ state: 'copying' }), { status: 202, statusText: 'Accepted' });
      await settle();
      http.expectOne('/api/folders').flush(answer({ job: job({ state: 'copying' }) }));
      await settle();
      expect(q('folders-job')?.getAttribute('data-state')).toBe('copying');
    });

    it('a failed one says what happened, and one that stopped on conflicts names the files and cannot go on', async () => {
      await open(answer({ job: job({ state: 'failed', can_resume: false, error: { code: 'conflicting_files', message: 'x' }, conflicts: ['sd/base.safetensors', 'config.json'] }) }));
      expect(q('folders-job-error')).not.toBeNull();
      expect(q('folders-job-conflicts')?.textContent).toContain('sd/base.safetensors');
      expect(q('folders-job-conflicts')?.textContent).toContain('config.json');
      expect(q('folders-job-resume')).toBeNull();
      expect(button('folder-change-models').disabled).toBe(false);
    });

    it('a failed one with another reason shows the server\'s words and can go on when the server says so', async () => {
      await open(answer({ job: job({ state: 'failed', can_resume: true, error: { code: 'copy_failed', message: 'input/output error' } }) }));
      expect(q('folders-job-error')?.textContent).toContain('input/output error');
      expect(q('folders-job-resume')).not.toBeNull();
    });

    it('the job of the models is under the models folder only', async () => {
      await open(answer({ job: job({ state: 'copying', role: 'models' }) }));
      expect(q('folder-models')?.querySelector('[data-testid="folders-job"]')).not.toBeNull();
      expect(q('folder-media')?.querySelector('[data-testid="folders-job"]')).toBeNull();
    });
  });

  describe('the restart', () => {
    const pending = (how: 'automatic' | 'manual', over = {}) =>
      answer({ job: job({ state: 'restart-pending', verified: true, writes_blocked: true }), restart: { pending: true, how, text: { es: 'El servidor se reinicia solo.', en: 'The server restarts by itself.' }, ...(how === 'manual' ? { command: 'sudo systemctl restart veritmo' } : {}), ...over } });

    it('after the copy says the new folder is not in use yet and that nothing is written in the projects, and offers to restart now or cancel the change', async () => {
      await open(pending('automatic'));
      expect(q('folders-restart')).not.toBeNull();
      expect(q('folders-restart-pending')?.textContent).toContain('/mnt/nas/models');
      expect(q('folders-restart-blocked')).not.toBeNull();
      // the server's «restarts by itself» is not shown before the button: it reads as if nothing had to be done
      expect(q('folders-restart-text')).toBeNull();
      expect(q('folders-restart-auto')?.textContent).toContain('Al pulsar el botón, el servidor se reinicia solo y vuelve en unos segundos');
      expect(button('folders-restart-now')).not.toBeNull();
      expect(button('folders-revert')).not.toBeNull();
      // while the restart waits nothing else can be changed and the job is not drawn twice
      expect(button('folder-change-models').disabled).toBe(true);
      expect(q('folder-models')?.querySelector('[data-testid="folders-job"]')).toBeNull();
    });

    it('cancelling the change puts the folder back with the way back', async () => {
      await open(pending('automatic'));
      button('folders-revert').click();
      const req = http.expectOne('/api/folders/revert');
      expect(req.request.body).toEqual({ role: 'models' });
      req.flush(answer({ job: job({ state: 'cancelled' }) }));
      await settle();
      expect(q('folders-restart')).toBeNull();
      expect(button('folder-change-models').disabled).toBe(false);
    });

    it('says the refusal of the way back when nothing waits any more', async () => {
      await open(pending('automatic'));
      button('folders-revert').click();
      http.expectOne('/api/folders/revert').flush(refusal('nothing_to_revert'), { status: 409, statusText: 'Conflict' });
      await settle();
      expect(q('folders-restart-refused')).not.toBeNull();
    });

    it('restarts by itself, waits, and says the new folder is in use when the server is back', async () => {
      await open(pending('automatic'));
      button('folders-restart-now').click();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'automatic' }, { status: 202, statusText: 'Accepted' });
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('waiting');
      expect(q('folders-restart-bar')).not.toBeNull();
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').error(new ProgressEvent('error'));
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('waiting');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(answer({ folders: [folder({ dir: '/mnt/nas/models', source: 'choice' }), media()], job: job({ state: 'done', verified: true }) }));
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('back');
      expect(q('folders-restart-back')?.textContent).toContain('/mnt/nas/models');
      expect(q('folder-dir-models')?.textContent).toBe('/mnt/nas/models');
      button('folders-restart-ok').click();
      await settle();
      expect(q('folders-restart')).toBeNull();
    });

    it('says what to look at when the server does not come back, and tries again', async () => {
      await open(pending('automatic'));
      store().restartTimeoutMs = 2000;
      button('folders-restart-now').click();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'automatic' }, { status: 202, statusText: 'Accepted' });
      await settle();
      for (let i = 0; i < 2; i++) {
        await vi.advanceTimersByTimeAsync(1000);
        http.expectOne('/api/folders').error(new ProgressEvent('error'));
        await settle();
      }
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('late');
      expect(q('folders-restart-late')).not.toBeNull();
      button('folders-restart-again').click();
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(answer({ job: job({ state: 'done' }) }));
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('back');
    });

    it('with a manual restart shows the server\'s command to copy and notices when the server is back', async () => {
      await open(pending('manual'));
      expect(q('folders-command')?.textContent).toContain('sudo systemctl restart veritmo');
      expect(q('folders-restart-now')).toBeNull();
      button('folders-restart-manual').click();
      http.expectOne('/api/folders/restart').flush({ pending: true, how: 'manual', command: 'sudo systemctl restart veritmo' });
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('manual');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(answer({ folders: [folder({ dir: '/mnt/nas/models' }), media()], job: job({ state: 'done' }) }));
      await settle();
      expect(q('folders-restart')?.getAttribute('data-phase')).toBe('back');
    });
  });

  describe('the file of the chosen folders', () => {
    it('keeps a banner in view while it cannot be read, with the file and what to do', async () => {
      await open(answer({ choice_problem: { code: 'choice_unreadable', message: 'x', detail: { path: '/var/lib/veritmo/folders-choice.json' } } }));
      expect(q('folders-choice-problem')?.getAttribute('role')).toBe('alert');
      expect(q('folders-choice-file')?.textContent).toBe('/var/lib/veritmo/folders-choice.json');
      expect(q('folders-choice-problem')?.textContent).toContain('Cambiar');
      await open(answer());
      expect(q('folders-choice-problem')).toBeNull();
    });
  });

  describe('the old folder', () => {
    const old = (over = {}) => ({ dir: '/srv/veritmo/models', bytes: 120_000_000_000, files: 1380, verified: true, can_delete: true, blockers: [] as never[], ...over });
    const afterChange = (oldOver = {}) => answer({ folders: [folder({ dir: '/mnt/nas/models', source: 'choice', previous: '/srv/veritmo/models', old_folder: old(oldOver) }), media()], job: job({ state: 'done', verified: true }) });

    it('shows it apart, with what it holds, only when a change left one, and does not delete it by itself', async () => {
      await open(answer());
      expect(q('folders-old-models')).toBeNull();
      await open(afterChange());
      expect(q('folders-old-dir-models')?.textContent).toBe('/srv/veritmo/models');
      expect(q('folders-old-models')?.textContent).toContain('GB');
      expect(button('folders-old-delete-models').disabled).toBe(false);
      expect(asked).toEqual([]);
    });

    const removal = (over: Partial<FolderRemoval> = {}): FolderRemoval => ({ role: 'models', state: 'running', phase: 'checking', files_total: 1380, files_done: 300, bytes_total: 120_000_000_000, bytes_done: 24_000_000_000, current_file: 'sd/model-300.bin', removed_files: 0, removed_bytes: 0, left: [], can_resume: false, ...over });
    /** What the server says while a deletion runs, or after it was cut: the folder is still there, with the job. */
    const deleting = (r: FolderRemoval) => ({ ...afterChange({ blockers: r.state === 'running' ? ['removing'] : [], can_delete: r.state !== 'running', removal: r.state === 'running' ? r : undefined }), removal: r });

    it('while it is deleted shows how far it is, keeps looking every second and cannot be deleted again', async () => {
      await open(deleting(removal()));
      expect(q('folders-old-removal')?.textContent).toContain('300');
      expect(q('folders-old-removal')?.textContent).toContain('página');
      expect(q('folders-old-removal-bar')?.getAttribute('mode')).toBe('determinate');
      expect(q('folders-old-removal-file')?.textContent).toContain('sd/model-300.bin');
      expect(button('folders-old-delete-models').disabled).toBe(true);
      expect(q('folders-old-blockers-models')).toBeNull();
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(deleting(removal({ phase: 'deleting', files_done: 900, removed_files: 400 })));
      await settle();
      expect(q('folders-old-removal')?.textContent).toContain('900');
      expect(q('folders-old-removed')?.textContent).toBe('400');
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush({ ...answer(), removal: removal({ state: 'done', phase: undefined, files_done: 1380, removed_files: 1380, left: ['notes.txt'] }) });
      await settle();
      expect(q('folders-old-removal')).toBeNull();
      expect(q('folders-deleted')?.textContent).toContain('notes.txt');
    });

    it('can be stopped while it runs, and goes on after a cut without losing what was deleted', async () => {
      await open(deleting(removal({ phase: 'deleting', removed_files: 400 })));
      button('folders-old-removal-cancel-models').click();
      await settle();
      http.expectOne('/api/folders/old/job/cancel').flush(removal({ state: 'cancelled', phase: undefined, removed_files: 450, can_resume: true }));
      await settle();
      http.expectOne('/api/folders').flush(deleting(removal({ state: 'cancelled', phase: undefined, removed_files: 450, can_resume: true })));
      await settle();
      expect(q('folders-old-removal-cut')?.textContent).toContain('450');
      expect(q('folders-old-removal-bar')).toBeNull();
      expect(button('folders-old-delete-models').disabled).toBe(false);
      expect(button('folders-old-delete-models').textContent).toContain('Seguir borrando');
      confirmed = true;
      button('folders-old-delete-models').click();
      await settle();
      const req = http.expectOne('/api/folders/old');
      expect(req.request.body).toEqual({ role: 'models', confirm: '/srv/veritmo/models' });
      req.flush(removal({ removed_files: 450 }), { status: 202, statusText: 'Accepted' });
      await settle();
      expect(q('folders-old-removal-bar')).not.toBeNull();
    });

    it('a deletion the server lost (it stopped) says so and can go on', async () => {
      await open(deleting(removal({ state: 'interrupted', phase: undefined, removed_files: 700, can_resume: true })));
      expect(q('folders-old-removal-cut')?.textContent).toContain('servidor');
      expect(button('folders-old-delete-models').disabled).toBe(false);
    });

    it('asks to type the path before anything is sent, and sends the typed path', async () => {
      await open(afterChange());
      confirmed = false;
      button('folders-old-delete-models').click();
      await settle();
      expect(asked.length).toBe(1);
      expect(asked[0].typed).toBe('/srv/veritmo/models');
      http.expectNone('/api/folders/old');

      confirmed = true;
      button('folders-old-delete-models').click();
      await settle();
      const req = http.expectOne('/api/folders/old');
      expect(req.request.method).toBe('DELETE');
      expect(req.request.body).toEqual({ role: 'models', confirm: '/srv/veritmo/models' });
      // the server answers at once with the job and goes on by itself
      req.flush(removal({ phase: 'checking', files_done: 0 }), { status: 202, statusText: 'Accepted' });
      await settle();
      expect(q('folders-old-removal-bar')).not.toBeNull();
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush({ ...answer({ folders: [folder({ dir: '/mnt/nas/models', source: 'choice' }), media()] }), removal: removal({ state: 'done', phase: undefined, removed_files: 1380, files_done: 1380, left: ['notes.txt'] }) });
      await settle();
      expect(q('folders-old-models')).toBeNull();
      expect(q('folders-deleted')?.textContent).toContain('notes.txt');
    });

    it('does not offer to delete what the server says cannot be deleted yet, and says why', async () => {
      await open(afterChange({ can_delete: false, verified: false, blockers: ['not_verified', 'references'] }));
      expect(button('folders-old-delete-models').disabled).toBe(true);
      expect(q('folders-old-blockers-models')).not.toBeNull();
      expect(q('folders-old-shared-models')).toBeNull();
    });

    it('when only another installation stands in the way it asks for the acceptance first and sends it', async () => {
      await open(afterChange({ can_delete: false, blockers: ['shared'], shared_by: [{ host: 'nas-backup', install_dir: '/opt/veritmo', last_seen: '2026-12-30T00:00:00Z' }] }));
      expect(button('folders-old-delete-models').disabled).toBe(true);
      const box = q('folders-old-shared-models')!;
      expect(box.textContent).toContain('nas-backup');
      (box.querySelector('input') as HTMLInputElement).click();
      await settle();
      expect(button('folders-old-delete-models').disabled).toBe(false);
      button('folders-old-delete-models').click();
      await settle();
      const req = http.expectOne('/api/folders/old');
      expect(req.request.body).toEqual({ role: 'models', confirm: '/srv/veritmo/models', accept: ['shared'] });
      req.flush(refusal('references'), { status: 409, statusText: 'Conflict' });
      await settle();
      expect(q('folders-old-refused-models')).not.toBeNull();
      expect(q('folders-old-models')).not.toBeNull();
    });

    it('nothing is deleted by itself when a change ends', async () => {
      await open(answer({ job: job({ state: 'copying' }) }));
      await vi.advanceTimersByTimeAsync(1000);
      http.expectOne('/api/folders').flush(afterChange());
      await settle();
      expect(q('folders-old-models')).not.toBeNull();
      http.expectNone('/api/folders/old');
    });
  });
});
