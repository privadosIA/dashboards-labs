import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';
import { APP_CLIENT } from './app-client';

describe('ApiService: a song of your own', () => {
  let http: HttpTestingController;
  let api: ApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (url: string) => url } }],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });
  afterEach(() => http.verify());

  it('posts the song with its rights to the route of the project, with no toast for a refusal', () => {
    let answer: unknown;
    api.addOwnSong('songs', { source: 'mi-cancion.mp3', title: 'Mi canción', rights_confirmed: true, client: APP_CLIENT }).subscribe((r) => (answer = r));
    const req = http.expectOne('/api/projects/songs/songs/own');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ source: 'mi-cancion.mp3', title: 'Mi canción', rights_confirmed: true, client: 'dashboard-full' });
    expect((req.request.context as HttpContext).get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ track_id: 'mi-cancion', variant: 0, run_id: 'r1' });
    expect(answer).toEqual({ track_id: 'mi-cancion', variant: 0, run_id: 'r1' });
  });

  it('encodes the project id', () => {
    api.addOwnSong('a b', { source: 'x.wav', title: 'x', rights_confirmed: true }).subscribe();
    http.expectOne('/api/projects/a%20b/songs/own').flush({ track_id: 'x', variant: 0, run_id: 'r' });
  });
});
