import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BusyAbandoned, BusyService, type BusyActive, type BusyScopeRef } from '@lab/busy-ui';
import { provideServerConnection } from '@lab/server-connection';
import type { Observable } from 'rxjs';

import { ApiService } from './api.service';

/** A scope that only remembers its jobs, so the veil is tested through the jobs the service declares. */
class Scope implements BusyScopeRef {
  readonly jobs: BusyActive[] = [];
  page = (): boolean => true;
  attach(job: BusyActive): void {
    this.jobs.push(job);
  }
  detach(job: BusyActive): void {
    this.jobs.splice(this.jobs.indexOf(job), 1);
  }
}

describe('ApiService: the calls that leave nothing else to do are blocking jobs', () => {
  let api: ApiService;
  let busy: BusyService;
  let http: HttpTestingController;
  let scope: Scope;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideServerConnection({ lang: 'en' })] });
    api = TestBed.inject(ApiService);
    busy = TestBed.inject(BusyService);
    http = TestBed.inject(HttpTestingController);
    scope = new Scope();
    busy.register(scope);
  });
  afterEach(() => http.verify());

  it('veils while a project is deleted and lets go when the server answers', () => {
    let done = false;
    api.deleteProject('demo').subscribe(() => (done = true));
    expect(busy.running()).toBe(1);
    expect(scope.jobs[0].label()).toMatch(/Deleting the project|Borrando el proyecto/);
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/projects/demo')).flush(null);
    expect(done).toBe(true);
    expect(busy.running()).toBe(0);
  });

  it('lets go when the server refuses, and the refusal reaches the caller as it always did', () => {
    let status = 0;
    api.deleteProject('demo').subscribe({ error: (e: { status: number }) => (status = e.status) });
    http.expectOne((r) => r.method === 'DELETE').flush({ error: { message: 'active run' } }, { status: 409, statusText: 'Conflict' });
    expect(status).toBe(409);
    expect(busy.running()).toBe(0);
  });

  it('offers Stop waiting, which abandons the request and tells the caller it did not get its answer', () => {
    let failure: unknown;
    api.deleteProject('demo').subscribe({ error: (e) => (failure = e) });
    expect(scope.jobs[0].cancel?.kind).toBe('abort');
    const request = http.expectOne((r) => r.method === 'DELETE');
    scope.jobs[0].requestCancel();
    expect(request.cancelled).toBe(true);
    expect(failure).toBeInstanceOf(BusyAbandoned);
    expect(busy.running()).toBe(0);
  });

  it.each([
    ['a song', () => api.deleteSong('p', 't', 0)],
    ['a playlist', () => api.deletePlaylist('l1')],
    ['a run', () => api.deleteRun('run-1')],
    ['the library rescan', () => api.rescanLibrary()],
    ['an import of data', () => api.importData()],
  ] as [string, () => Observable<unknown>][])('declares %s as a job too', (_, call) => {
    call().subscribe({ error: () => undefined });
    expect(busy.running()).toBe(1);
    http.match(() => true).forEach((r) => r.flush(null));
    expect(busy.running()).toBe(0);
  });

  it('does not veil a plain read', () => {
    api.listProjects().subscribe();
    expect(busy.running()).toBe(0);
    http.expectOne((r) => r.method === 'GET').flush([]);
  });
});
