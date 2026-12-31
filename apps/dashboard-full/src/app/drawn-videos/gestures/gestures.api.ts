import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ConnectionService, TicketService } from '@lab/server-connection';
import { Observable, map } from 'rxjs';

import { SKIP_ERROR_TOAST } from '../../core/api-error.interceptor';
import { Gesture, GestureJob, GestureRequest } from './gestures.types';

/** The calls of the written movements. Every failure is explained by the screen that made the call. */
@Injectable({ providedIn: 'root' })
export class GesturesApi {
  private readonly http = inject(HttpClient);
  private readonly conn = inject(ConnectionService);
  private readonly tickets = inject(TicketService);

  private get base(): string {
    return `${this.conn.server()}/api/music-motion/gestures`;
  }

  private quiet(): { context: HttpContext } {
    return { context: new HttpContext().set(SKIP_ERROR_TOAST, true) };
  }

  private kept(id: string): string {
    return `${this.base}/kept/${encodeURIComponent(id)}`;
  }

  private jobPath(id: string): string {
    return `${this.base}/jobs/${encodeURIComponent(id)}`;
  }

  /** The address of a video or of a file, with the ticket when the server asks for one. */
  mediaUrl(address: string): string {
    return this.tickets.withTicket(`${this.conn.server()}${address}`);
  }

  /** A short video, read whole so that the screen asks for them one at a time. */
  video(address: string): Observable<Blob> {
    return this.http.get(`${this.conn.server()}${address}`, { ...this.quiet(), responseType: 'blob' });
  }

  list(): Observable<Gesture[]> {
    return this.http.get<{ gestures: Gesture[] }>(this.base, this.quiet()).pipe(map((answer) => answer.gestures ?? []));
  }

  ask(request: GestureRequest): Observable<GestureJob> {
    return this.http.post<GestureJob>(this.base, request, this.quiet());
  }

  job(id: string): Observable<GestureJob> {
    return this.http.get<GestureJob>(this.jobPath(id), this.quiet());
  }

  /** Stops a job that works, and answers it; forgets one that ended, and answers nothing. */
  stop(id: string): Observable<GestureJob | null> {
    return this.http.delete<GestureJob | null>(this.jobPath(id), this.quiet());
  }

  keep(id: string, attempt: number, title: string): Observable<Gesture> {
    return this.http.post<Gesture>(`${this.jobPath(id)}/attempts/${attempt}/keep`, { title }, this.quiet());
  }

  rename(id: string, title: string): Observable<Gesture> {
    return this.http.patch<Gesture>(this.kept(id), { title }, this.quiet());
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(this.kept(id), this.quiet());
  }

  /** The short picture of a kept movement, drawn by the server the first time it is asked for. */
  previewAddress(id: string): string {
    return `/api/music-motion/gestures/kept/${encodeURIComponent(id)}/preview`;
  }

  exportAddress(id: string): string {
    return `/api/music-motion/gestures/kept/${encodeURIComponent(id)}/export`;
  }

  /** The body is the file as it is. */
  importFile(text: string): Observable<Gesture> {
    return this.http.post<Gesture>(`${this.base}/import`, text, { ...this.quiet(), headers: { 'Content-Type': 'application/json' } });
  }
}
