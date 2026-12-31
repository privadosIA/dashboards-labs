import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ConnectionService, TicketService } from '@lab/server-connection';
import { Observable, catchError, from, map, switchMap, throwError } from 'rxjs';

import { SKIP_ERROR_TOAST } from '../core/api-error.interceptor';
import { APP_CLIENT } from '../core/app-client';
import { DrawnPiece, DrawnQuery, Excerpts, FilmPlan, FilmPlanAnswer, FilmRequest, Look, LookDetail, SceneSuggestion, VersionRequest } from './drawn-videos.types';
import { Format, VERTICAL } from './format';

/** The calls of the section. Every failure is explained by the screen that made the call, beside what it is about. */
@Injectable({ providedIn: 'root' })
export class DrawnVideosApi {
  private readonly http = inject(HttpClient);
  private readonly conn = inject(ConnectionService);
  private readonly tickets = inject(TicketService);

  private get base(): string {
    return `${this.conn.server()}/api/music-motion`;
  }

  private quiet(): { context: HttpContext } {
    return { context: new HttpContext().set(SKIP_ERROR_TOAST, true) };
  }

  private piecePath(id: string): string {
    return `${this.base}/pieces/${encodeURIComponent(id)}`;
  }

  /** The looks of the server and whether it has them at all. */
  catalog(): Observable<{ looks: Look[]; available: boolean; written?: boolean; vertical?: boolean }> {
    return this.http
      .get<{ looks?: Look[]; features?: string[] }>(`${this.base}/catalog`, this.quiet())
      .pipe(map((c) => ({ looks: c.looks ?? [], available: !!c.features?.includes('film-looks'), written: !!c.features?.includes('written-gestures'), vertical: !!c.features?.includes('vertical-films') })));
  }

  look(name: string): Observable<LookDetail> {
    return this.http.get<LookDetail>(`${this.base}/looks/${encodeURIComponent(name)}`, this.quiet());
  }

  /** A picture that needs the token: an `<img>` cannot send it, so it is read as bytes. `address` is as the server gives it. */
  picture(address: string): Observable<Blob> {
    return this.http.get(`${this.conn.server()}${address}`, { ...this.quiet(), responseType: 'blob' });
  }

  /** The address of the picture of a piece at second `t`. The server starts a browser for each one. */
  frameAddress(id: string, t: number): string {
    return `/api/music-motion/pieces/${encodeURIComponent(id)}/frame?t=${t.toFixed(2)}`;
  }

  /** The address of a video for `<video>` and for the download, with the ticket when the server asks for one. */
  mediaUrl(address: string): string {
    return this.tickets.withTicket(`${this.conn.server()}${address}`);
  }

  list(query: DrawnQuery): Observable<{ items: DrawnPiece[]; total: number }> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params = params.set(key, String(value));
    return this.http.get<DrawnPiece[]>(`${this.base}/pieces`, { ...this.quiet(), params, observe: 'response' }).pipe(
      map((res) => {
        const items = res.body ?? [];
        return { items, total: res.headers.has('X-Total-Count') ? Number(res.headers.get('X-Total-Count')) : items.length };
      }),
    );
  }

  piece(id: string): Observable<DrawnPiece> {
    return this.http.get<DrawnPiece>(this.piecePath(id), this.quiet());
  }

  /** A piece in a look. The words are not heard here: that takes minutes and belongs to the film. */
  create(song: { project: string; track_id: string; variant: number }, look: string, prompt: string, format: Format = 'horizontal'): Observable<DrawnPiece> {
    const size = format === 'vertical' ? { resolution: `${VERTICAL.width}x${VERTICAL.height}` } : {};
    const body = { project: song.project, track_id: song.track_id, variant: song.variant, look, client: APP_CLIENT, ...size, ...(prompt ? { prompt } : {}) };
    return this.http.post<DrawnPiece>(`${this.base}/pieces`, body, this.quiet());
  }

  /** The parts of the song of a video worth an excerpt of about that many seconds. */
  excerpts(id: string, seconds: number): Observable<Excerpts> {
    return this.http.get<Excerpts>(`${this.piecePath(id)}/excerpts`, { ...this.quiet(), params: new HttpParams().set('seconds', seconds) });
  }

  /** A new video made from the plan of this one, which stays; the server starts drawing it. */
  version(id: string, body: VersionRequest): Observable<DrawnPiece> {
    return this.http.post<DrawnPiece>(`${this.piecePath(id)}/version`, body, this.quiet());
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(this.piecePath(id), this.quiet());
  }

  startFilm(id: string, body: FilmRequest = { listen: true }): Observable<unknown> {
    return this.http.post(`${this.piecePath(id)}/film`, body, this.quiet());
  }

  /** Hears the song of the piece again, in the language said; the film is then cut again and has to be asked for. */
  transcribe(id: string, language: string): Observable<unknown> {
    return this.http.post(`${this.piecePath(id)}/transcribe`, { language }, this.quiet());
  }

  stopFilm(id: string): Observable<unknown> {
    return this.http.delete(`${this.piecePath(id)}/film`, this.quiet());
  }

  plan(id: string): Observable<FilmPlanAnswer> {
    return this.http.get<FilmPlanAnswer>(`${this.piecePath(id)}/film-plan`, this.quiet());
  }

  /** Keeps the person's scenes. It does not draw them: the film does. */
  savePlan(id: string, plan: FilmPlan): Observable<FilmPlanAnswer> {
    return this.http.put<FilmPlanAnswer>(`${this.piecePath(id)}/film-plan`, plan, this.quiet());
  }

  /** One second of the film with a plan that is not saved, as a picture. */
  preview(id: string, plan: FilmPlan, t: number): Observable<Blob> {
    return this.http
      .post(`${this.piecePath(id)}/film-plan/preview`, { plan, t: Number(t.toFixed(2)) }, { ...this.quiet(), responseType: 'blob' })
      .pipe(catchError((e: HttpErrorResponse) => from(readable(e)).pipe(switchMap((read) => throwError(() => read)))));
  }

  /** A scene of the saved plan told in the person's words, `index` from 0 (the server counts them from 1). Nothing is saved. */
  suggest(id: string, index: number, say: string): Observable<SceneSuggestion> {
    return this.http.post<SceneSuggestion>(`${this.piecePath(id)}/film-plan/scenes/${index + 1}/suggest`, { say }, this.quiet());
  }

  /** Asks for a new story. `all` throws away the scenes the person changed too. */
  thinkAgain(id: string, all: boolean): Observable<FilmPlanAnswer> {
    return this.http.post<FilmPlanAnswer>(`${this.piecePath(id)}/film-plan`, { all }, this.quiet());
  }
}

/** A refusal of a call that asked for bytes comes as bytes: read, so that the reason can be said. */
async function readable(e: HttpErrorResponse): Promise<HttpErrorResponse> {
  if (!(e.error instanceof Blob)) return e;
  let error: unknown = null;
  try {
    error = JSON.parse(await e.error.text());
  } catch {
    // not the server's words
  }
  return new HttpErrorResponse({ status: e.status, error });
}
