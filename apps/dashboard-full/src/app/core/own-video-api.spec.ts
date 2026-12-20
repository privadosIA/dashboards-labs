import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';

describe('ApiService: a lyric video over a video of the person', () => {
  let http: HttpTestingController;
  let api: ApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });
  afterEach(() => http.verify());

  it('posts the body as it is given, quietly, to the project of the video', () => {
    api.addOwnVideo('mi proyecto', { clip: 'band.mp4', title: 'Band', verse_style: 'karaoke', transcribe: false, rights_confirmed: true, client: 'dashboard-full' }).subscribe();
    const req = http.expectOne('/api/projects/mi%20proyecto/songs/own-video');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ clip: 'band.mp4', title: 'Band', verse_style: 'karaoke', transcribe: false, rights_confirmed: true, client: 'dashboard-full' });
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ track_id: 'band', piece_id: 'p1', run_id: 'r1' }, { status: 202, statusText: 'Accepted' });
  });

  it('reads the styles as id and name, quietly', () => {
    let got: unknown;
    api.getMotionPresets().subscribe((p) => (got = p));
    const req = http.expectOne('/api/music-motion/presets');
    expect(req.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
    req.flush({ presets: [{ id: 'neon', name: 'Neon', rhythm: 4, parts: [], adjustments: [], design: {}, created_at: '' }] });
    expect(got).toEqual([{ id: 'neon', name: 'Neon' }]);
  });
});
