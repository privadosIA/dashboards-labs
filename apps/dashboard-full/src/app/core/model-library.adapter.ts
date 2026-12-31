import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { LibraryFailed, type CatalogPage, type CatalogQuery, type ModelFileStep, type ModelLibraryPort, type ModelPack } from '@lab/model-library-kit';
import { type Observable, catchError, concatMap, from, map, of, switchMap, throwError } from 'rxjs';

import { ApiService } from './api.service';

/** A failed request as the library reads it: the status and the server's own words (an image request's JSON error arrives as a Blob, which is read here). */
export function libraryFailure(e: unknown): Observable<never> {
  const err = e as HttpErrorResponse;
  const said = async (): Promise<{ words: string; reason: string }> => {
    if (typeof Blob !== 'undefined' && err?.error instanceof Blob) {
      try {
        const body = JSON.parse(await err.error.text())?.error;
        return { words: body?.message ?? '', reason: body?.reason ?? '' };
      } catch {
        return { words: '', reason: '' };
      }
    }
    return { words: err?.error?.error?.message ?? err?.error?.message ?? (err?.status ? '' : (err?.message ?? '')), reason: err?.error?.error?.reason ?? '' };
  };
  return from(said()).pipe(switchMap(({ words, reason }) => throwError(() => new LibraryFailed(err?.status ?? 0, words, reason))));
}

/** The 3D model library of the server (`/api/models3d/`) for the catalog, the viewer and the picker. */
@Injectable({ providedIn: 'root' })
export class ServerModelLibrary implements ModelLibraryPort {
  protected readonly api = inject(ApiService);

  packs(): Observable<ModelPack[]> {
    return this.api.listModelPacks().pipe(map((r) => r.packs), catchError(libraryFailure));
  }

  catalog(query: CatalogQuery): Observable<CatalogPage> {
    return this.api.listLibraryModels({ q: query.q, pack: query.pack, tag: query.tag, has_clips: query.hasClips, source: query.source, engine: query.engine, project: query.project, limit: query.limit, offset: query.offset }).pipe(catchError(libraryFailure));
  }

  file(pack: string, name: string): Observable<ModelFileStep> {
    return this.api.libraryModelFile(pack, name).pipe(
      concatMap((step) => (step.body ? from(step.body.arrayBuffer()).pipe(map((bytes) => ({ loaded: step.loaded, total: step.total, bytes }))) : of({ loaded: step.loaded, total: step.total }))),
      catchError(libraryFailure),
    );
  }

  thumbnail(pack: string, name: string): Observable<Blob> {
    return this.api.libraryModelThumbnail(pack, name).pipe(catchError(libraryFailure));
  }

  engines(): Observable<Readonly<Record<string, unknown>> | null> {
    return this.api.listModelEngines().pipe(
      map((r) => r.engines as Readonly<Record<string, unknown>>),
      // a server with no 3D service answers 503: that is "no engines", not a failure
      catchError((e: HttpErrorResponse) => (e?.status === 503 ? of(null) : libraryFailure(e))),
    );
  }
}
