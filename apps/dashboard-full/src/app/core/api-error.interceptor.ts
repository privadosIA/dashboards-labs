import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ERROR_EXPLAINED_BY_SCREEN } from '@lab/api-client';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { codeWords, ConnectionDialogService, rememberLack, saysWhole } from '@lab/server-connection';
import { ApiErrorBody } from './api.models';
import { ConnectionService } from '@lab/server-connection';
import { activeLang } from './language';

/**
 * A request that explains its own failures inline (next to the field it was
 * asked from) sets this to true so no generic snackbar is opened for it. The
 * error still propagates, and a 401 still opens the connection settings.
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/**
 * Surfaces API failures as snackbar messages that say what failed and a
 * concrete next step (spec: web-shell, "Errors tell the user what
 * happened and how to fix it"). The error still propagates so callers
 * can attach field-level handling (e.g. the editor's save flow).
 */
/**
 * Whatever goes through `@lab/api-client` says what failed beside the piece, the
 * form or the song it is about, with the server's own reason, and `ApiClient` marks its requests so that no second notice opens.
 * The prefixes below are the same screens' own routes, kept for the calls that do not go through the client.
 *
 * Screens that say what failed beside what they are about, with the server's own reason, use these routes, so a failure of
 * them does not also open a snackbar.
 */
const EXPLAINED_BY_THE_SCREEN = ['/api/music-motion/', '/api/generation', '/api/video-edits', '/api/motions', '/api/image-edits'];

export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const snack = inject(MatSnackBar);
  const conn = inject(ConnectionService);
  const settings = inject(ConnectionDialogService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        // the screens keep the server's sentence alone: what it was refused for lack of is remembered under it
        rememberLack((err.error as ApiErrorBody | undefined)?.error);
        if (!req.context.get(SKIP_ERROR_TOAST) && !req.context.get(ERROR_EXPLAINED_BY_SCREEN) && !EXPLAINED_BY_THE_SCREEN.some((route) => req.url.includes(route))) {
          const reason = (err.error as ApiErrorBody | undefined)?.error?.reason;
          // A model that is not installed (not one that does not fit) is fixed by downloading it: the notice leads to Models.
          const missing = reason === 'model_missing' || reason === 'no_weights';
          // A change of folder waits for the restart: nothing is written in the projects until then, and the restart is in the Folders card.
          const folders = reason === 'folders_busy';
          const ref = snack.open(
            describeError(err, conn.remote() ? conn.server() : undefined),
            missing ? $localize`:@@error.goModels:Go to Models` : folders ? $localize`:@@error.goFolders:Go to Folders` : $localize`:@@error.dismiss:Close`,
            { duration: folders ? 12000 : 8000 },
          );
          if (missing) ref.onAction().subscribe(() => void router.navigateByUrl('/models'));
          if (folders) ref.onAction().subscribe(() => void router.navigate(['/settings', 'data'], { fragment: 'folders' }));
        }
        // A wrong/missing token is fixed in one step: open the settings.
        if (err.status === 401) settings.open();
      }
      return throwError(() => err);
    }),
  );
};

export function describeError(err: HttpErrorResponse, remoteServer?: string): string {
  if (err.status === 401) {
    return $localize`:@@error.unauthorized:The server rejected the request: the token is missing or incorrect. Enter the correct token in the connection settings.`;
  }
  if (err.status === 0 && remoteServer) {
    return $localize`:@@error.unreachableRemote:Cannot connect to ${remoteServer}:server:. Check the address, that the server is running with a reachable --addr, and that this page's origin is listed in its --cors-origin.`;
  }
  if (err.status === 0) {
    return $localize`:@@error.unreachable:Cannot connect to the server. Start “veritmo serve” and try again.`;
  }
  const body = err.error as ApiErrorBody | undefined;
  const lack = rememberLack(body?.error);
  const said = lack && saysWhole(lack.code, lack.values) ? codeWords(lack.code, lack.values, activeLang()) : null;
  if (said) return said;
  const detail = body?.error?.message ?? err.message;
  if (body?.error?.reason === 'folders_busy') {
    return $localize`:@@error.foldersBusy:A change of folder is waiting for the restart of the server, so nothing can be created or changed in the projects until then. Reading still works. Restart the server, or cancel the change, in Settings › Data › Folders.`;
  }
  switch (body?.error?.code) {
    case 'validation_failed':
      return $localize`:@@error.validation:Validation rejected: ${detail}:detail:. Fix the indicated field and save again.`;
    case 'conflict':
      return $localize`:@@error.conflict:Conflict: ${detail}:detail:. Resolve it (e.g. cancel the run or pick another name) and repeat the action.`;
    case 'not_found':
      return $localize`:@@error.notFound:Not found: ${detail}:detail:. Refresh the list in case it changed from another session.`;
    default:
      return $localize`:@@error.generic:The request failed: ${detail}:detail:. Try again; if it persists, check the server console.`;
  }
}
