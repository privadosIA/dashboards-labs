import { provideHttpClient } from '@angular/common/http';
import { HttpContext } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';

describe('ApiService: the folders of the server', () => {
  let http: HttpTestingController;
  let api: ApiService;
  const skipsToast = (context: HttpContext) => context.get(SKIP_ERROR_TOAST) === true;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (url: string) => url } }],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });
  afterEach(() => http.verify());

  it('reads the folders and leaves the failure to the card', () => {
    api.getFolders().subscribe();
    const req = http.expectOne('/api/folders');
    expect(req.request.method).toBe('GET');
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush({ folders: [], locked: false, restart: { pending: false, how: 'none' } });
  });

  it('checks a path with the role, the path and the mode, and a refusal is an answer', () => {
    let verdict: unknown;
    api.checkFolder({ role: 'media', dir: '/mnt/nas/projects', mode: 'copy' }).subscribe((v) => (verdict = v));
    const req = http.expectOne('/api/folders/check');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ role: 'media', dir: '/mnt/nas/projects', mode: 'copy' });
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush({ ok: false, dir: '/mnt/nas/projects', problems: [{ code: 'not_mounted', message: 'x' }], warnings: [] });
    expect(verdict).toMatchObject({ ok: false });
  });

  it('starts a change with the warnings the person accepted', () => {
    api.changeFolder({ role: 'models', dir: '/data/models', mode: 'copy', accept: ['conflicting_files'] }).subscribe();
    const req = http.expectOne('/api/folders/change');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ role: 'models', dir: '/data/models', mode: 'copy', accept: ['conflicting_files'] });
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush({ id: 'j1', state: 'checking' }, { status: 202, statusText: 'Accepted' });
  });

  it('gives the refusal body of a 409 to the caller instead of a toast', () => {
    let body: unknown;
    api.changeFolder({ role: 'media', dir: '/x', mode: 'use' }).subscribe({ error: (e) => (body = e.error) });
    const req = http.expectOne('/api/folders/change');
    req.flush({ error: { code: 'conflict', message: 'busy', reason: 'busy' }, busy: [{ kind: 'run', id: 'r1' }] }, { status: 409, statusText: 'Conflict' });
    expect(body).toMatchObject({ error: { reason: 'busy' }, busy: [{ kind: 'run' }] });
  });

  it('reads, cancels and resumes the job', () => {
    api.getFolderJob().subscribe();
    expect(http.expectOne('/api/folders/job').request.method).toBe('GET');
    api.cancelFolderJob().subscribe();
    expect(http.expectOne('/api/folders/job/cancel').request.method).toBe('POST');
    api.resumeFolderJob().subscribe();
    expect(http.expectOne('/api/folders/job/resume').request.method).toBe('POST');
  });

  it('reverts with no body, or with the role', () => {
    api.revertFolder().subscribe();
    const a = http.expectOne('/api/folders/revert');
    expect(a.request.body).toEqual({});
    a.flush({ folders: [], locked: false, restart: { pending: false, how: 'none' } });
    api.revertFolder('media').subscribe();
    const b = http.expectOne('/api/folders/revert');
    expect(b.request.body).toEqual({ role: 'media' });
    b.flush({ folders: [], locked: false, restart: { pending: false, how: 'none' } });
  });

  it('tells a restart that runs by itself (202) from one that says what to do (200)', () => {
    const answers: { status: number; pending: boolean }[] = [];
    api.restartForFolders().subscribe((a) => answers.push({ status: a.status, pending: a.restart.pending }));
    http.expectOne('/api/folders/restart').flush({ pending: true, how: 'automatic' }, { status: 202, statusText: 'Accepted' });
    api.restartForFolders().subscribe((a) => answers.push({ status: a.status, pending: a.restart.pending }));
    http.expectOne('/api/folders/restart').flush({ pending: true, how: 'manual', command: 'systemctl restart veritmo' });
    expect(answers).toEqual([
      { status: 202, pending: true },
      { status: 200, pending: true },
    ]);
  });

  it('deletes the old folder with the typed path in the body', () => {
    api.deleteOldFolder({ role: 'models', confirm: '/old/models', accept: ['shared'] }).subscribe();
    const req = http.expectOne('/api/folders/old');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ role: 'models', confirm: '/old/models', accept: ['shared'] });
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush({ role: 'models', state: 'running', files_total: 3, files_done: 0, bytes_total: 10, bytes_done: 0, removed_files: 0, removed_bytes: 0, left: [], can_resume: false }, { status: 202, statusText: 'Accepted' });
  });

  it('cuts the deletion of the old folder', () => {
    api.cancelOldFolderRemoval().subscribe();
    const req = http.expectOne('/api/folders/old/job/cancel');
    expect(req.request.method).toBe('POST');
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush({ role: 'models', state: 'cancelled', files_total: 3, files_done: 1, bytes_total: 10, bytes_done: 3, removed_files: 1, removed_bytes: 3, left: [], can_resume: true });
  });
});
