import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { SKIP_ERROR_TOAST } from './api-error.interceptor';
import { ApiService } from './api.service';
import type { FileOpenEvent, FileRecipe } from './api.models';

describe('ApiService: the recipe of a file', () => {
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

  const png = () => new File([new Uint8Array([137, 80, 78, 71])], 'cat.png', { type: 'image/png' });
  const answer: FileRecipe = { source: 'veritmo', kind: 'picture', models: [], differs: false };

  it('sends the file itself as an octet-stream, with no toast for a refusal', () => {
    const file = png();
    api.openFile(file).subscribe();
    const req = http.expectOne('/api/import/file');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(file);
    expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(skipsToast(req.request.context)).toBe(true);
    req.flush(answer);
  });

  it('reports how much went up and then the recipe', () => {
    const events: FileOpenEvent[] = [];
    api.openFile(png()).subscribe((e) => events.push(e));
    const req = http.expectOne('/api/import/file');
    req.event({ type: 1, loaded: 2, total: 4 });
    req.flush(answer);
    expect(events).toEqual([
      { type: 'progress', loaded: 2, total: 4 },
      { type: 'done', recipe: answer },
    ]);
  });

  it('passes the refusal on to the caller', () => {
    let status = 0;
    api.openFile(png()).subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/import/file').flush({ error: { message: 'no recipe' } }, { status: 422, statusText: 'Unprocessable' });
    expect(status).toBe(422);
  });

  it('saves the level of the metadata and removes it with an empty one', () => {
    api.putMetadata('basic').subscribe();
    const set = http.expectOne('/api/settings');
    expect(set.request.method).toBe('PUT');
    expect(set.request.body).toEqual({ metadata: 'basic' });
    expect(skipsToast(set.request.context)).toBe(true);
    set.flush({});
    api.putMetadata('').subscribe();
    http.expectOne('/api/settings').flush({});
  });

  it('asks the preview for the output mode only when it is given', () => {
    api.previewImport('x', 'p', undefined, 'video', 'images').subscribe();
    const req = http.expectOne('/api/import/preview');
    expect(req.request.body).toMatchObject({ content: 'x', project: 'p', output_mode: 'images' });
    req.flush({});
    api.previewImport('x', 'p').subscribe();
    const plain = http.expectOne('/api/import/preview');
    expect('output_mode' in plain.request.body).toBe(false);
    plain.flush({});
  });
});
