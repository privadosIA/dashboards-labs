import { HttpErrorResponse } from '@angular/common/http';
import { codeWords, rememberLack, saysWhole } from '@lab/server-connection';

import { ApiErrorBody } from '../core/api.models';
import { activeLang } from '../core/language';
import { clockOf } from './drawn-text';

/** Something that went wrong: what to tell the person, in their language and with what to do, and the server's own words. */
export interface Problem {
  message: string;
  detail: string;
  /** Of a refusal the dashboard says in its own words: its code and its figures, for the screen to offer what can be done. */
  reason?: string;
  values?: Record<string, number>;
}

/** `otherwise` says what did not happen; it is used when the answer of the server does not say more than that. */
export function explain(error: unknown, otherwise: string): Problem {
  const e = error as HttpErrorResponse | undefined;
  const body = (e?.error as ApiErrorBody | undefined)?.error;
  const values = (body as { values?: Record<string, number> } | undefined)?.values;
  const known = ofAVersion(body?.reason, values ?? {});
  // said whole: the server's own words add nothing to it
  if (known) return { message: known, detail: '', reason: body?.reason, ...(values ? { values } : {}) };
  const lack = rememberLack(body);
  const lacking = lack ? codeWords(lack.code, lack.values, activeLang()) : null;
  if (lack && lacking) return { message: lacking, detail: saysWhole(lack.code, lack.values) ? '' : (body?.message ?? ''), reason: lack.code };
  return { message: sentence(e?.status, body?.reason, otherwise), detail: body?.message ?? '' };
}

/** Why another version of a video, or an excerpt of it, is not made. */
function ofAVersion(reason: string | undefined, values: Record<string, number>): string {
  switch (reason) {
    case 'version_same_format':
      return $localize`:@@drawn.problem.sameFormat:This video is already like that.`;
    case 'excerpt_length':
      return $localize`:@@drawn.problem.excerptLength:An excerpt lasts from ${values['min']}:min: to ${values['max']}:max: seconds.`;
    case 'excerpt_out_of_song': {
      const lasts = clockOf(values['duration'] ?? 0);
      return $localize`:@@drawn.problem.excerptOutside:The excerpt goes beyond the song, which lasts ${lasts}:duration:.`;
    }
    case 'excerpt_no_place':
      return $localize`:@@drawn.problem.excerptNoPlace:There is no place near there to cut without splitting a line. Choose one of these.`;
    case 'film_not_planned':
      return $localize`:@@drawn.problem.notPlanned:This video has no story yet. Make the video first.`;
    case 'film_planning':
      return $localize`:@@drawn.problem.planning:The story is being thought. Wait for it to finish.`;
    default:
      return '';
  }
}

function sentence(status: number | undefined, reason: string | undefined, otherwise: string): string {
  if (reason === 'piece_song_missing') return $localize`:@@drawn.problem.songMissing:The file of the song is gone. Make the video again from the Library.`;
  switch (status) {
    case 0:
      return $localize`:@@drawn.problem.unreachable:The server does not answer. Check that it is running and try again.`;
    case 404:
      return $localize`:@@drawn.problem.gone:This is not there any more: it may have been deleted. Go back to the list.`;
    case 409:
      return $localize`:@@drawn.problem.busy:The server is busy with other work. Wait for it to finish, or stop it, and try again.`;
    case 422:
      return $localize`:@@drawn.problem.refused:The server does not accept what was chosen. Change something and try again.`;
    case 503:
      return $localize`:@@drawn.problem.missing:The server lacks something it needs: the browser to draw with or the assistant. Look in Environment and in Settings.`;
    default:
      return otherwise;
  }
}
