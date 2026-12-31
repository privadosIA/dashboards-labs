import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ConnectionService, TicketService } from '@lab/server-connection';

import { DrawnVideosApi } from './drawn-videos.api';

describe('DrawnVideosApi', () => {
  it('asks for a scene told in words with the number the server counts from 1', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ConnectionService, useValue: { server: () => 'http://server' } },
        { provide: TicketService, useValue: { withTicket: (url: string) => url } },
      ],
    });
    TestBed.inject(DrawnVideosApi).suggest('a b', 0, 'at night').subscribe();
    const sent = TestBed.inject(HttpTestingController).expectOne('http://server/api/music-motion/pieces/a%20b/film-plan/scenes/1/suggest');
    expect(sent.request.body).toEqual({ say: 'at night' });
    sent.flush({ scene: {}, left_out: [] });
  });
});
