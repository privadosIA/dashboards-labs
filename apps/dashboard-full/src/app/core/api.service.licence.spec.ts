import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideServerConnection } from '@lab/server-connection';

import { ApiService } from './api.service';

describe('ApiService.acceptLicence', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideServerConnection({ lang: 'en' })] });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('sends the licence id in the path and repeats it as accept_licence', () => {
    let answer: unknown;
    api.acceptLicence('minimax-h3-community').subscribe((a) => (answer = a));
    const req = http.expectOne((r) => r.url.endsWith('/licences/minimax-h3-community/accept'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ accept_licence: 'minimax-h3-community' });
    req.flush({ licence: { id: 'minimax-h3-community', accepted: true } });
    expect(answer).toEqual({ licence: { id: 'minimax-h3-community', accepted: true } });
  });

  it('leaves the refusal to the caller (400 licence_acceptance_required, 404)', () => {
    let status = 0;
    api.acceptLicence('nope').subscribe({ error: (e) => (status = e.status) });
    http.expectOne((r) => r.url.endsWith('/licences/nope/accept')).flush({ error: { code: 'not_found', message: 'no' } }, { status: 404, statusText: 'Not Found' });
    expect(status).toBe(404);
  });
});
