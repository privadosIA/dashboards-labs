import { activeLang } from '../core/language';
import { clockOf, partOf } from './drawn-text';
import { DrawnPiece, Film } from './drawn-videos.types';

// The notes of a film, said in the person's language by their code. The server writes each in English too: that sentence is what is shown for a
// code the section does not know, and its `notes` are what is shown of a film from before the codes.

type Note = NonNullable<Film['coded_notes']>[number];

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames([activeLang()], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** The languages offered to hear a song again, after those the server saw in it. */
const LANGUAGES = ['es', 'en', 'fr', 'de', 'it', 'pt', 'ca', 'ja', 'zh', 'ko'];

/** What to choose from when the film says its language is not sure; empty when it does not say so. */
export function languageChoices(piece: DrawnPiece | null | undefined): { code: string; name: string }[] {
  const note = piece?.film?.coded_notes?.find((n) => n.code === 'language_unsure');
  if (!note) return [];
  const candidates = note.values?.['candidates'];
  const seen = Array.isArray(candidates) ? candidates.map((c) => (c as { language?: unknown }).language) : [];
  const codes = [...seen, note.values?.['language'], ...LANGUAGES].filter((c): c is string => typeof c === 'string' && /^[a-z]{2,3}$/.test(c));
  return [...new Set(codes)].map((code) => ({ code, name: languageName(code) }));
}

/** The sentence of a note; `null` when the section has none for it, or the note lacks a figure its sentence needs. */
function said({ code, values = {} }: Note, part: { from: number; to: number } | null): string | null {
  const figure = (key: string) => (typeof values[key] === 'number' ? (values[key] as number) : null);
  const word = (key: string) => (typeof values[key] === 'string' && values[key] ? (values[key] as string) : null);
  switch (code) {
    case 'excerpt_words_estimated':
      return $localize`:@@drawn.note.excerptWordsEstimated:The times of the words are estimated: listen to where the excerpt begins and ends.`;
    case 'excerpt_moved': {
      // the note counts in the video it was cut from; the page speaks of the whole song
      const at = part ?? (values as { from?: unknown; to?: unknown });
      if (typeof at.from !== 'number' || typeof at.to !== 'number') return null;
      const from = clockOf(at.from);
      const to = clockOf(at.to);
      return $localize`:@@drawn.note.excerptMoved:The excerpt goes from ${from}:from: to ${to}:to:, where the song allows.`;
    }
    case 'words_not_heard': {
      const error = word('error');
      return error && $localize`:@@drawn.note.wordsNotHeard:The words could not be heard (${error}:error:); their times are estimated.`;
    }
    case 'no_words_heard':
      return $localize`:@@drawn.note.noWordsHeard:No word was heard; the times are estimated.`;
    case 'words_timed_by_segments':
      return $localize`:@@drawn.note.timedBySegments:The words are timed by phrases: they may be early or late.`;
    case 'language_unsure': {
      const found = word('language');
      if (!found) return null;
      const language = languageName(found);
      return $localize`:@@drawn.note.languageUnsure:The language of the song is not certain: it was taken to be ${language}:language:.`;
    }
    case 'voice_not_separated':
      return $localize`:@@drawn.note.voiceNotSeparated:The voice was not separated; the song was listened to with its music.`;
    case 'voice_unreadable':
      return $localize`:@@drawn.note.voiceUnreadable:The separated voice could not be read; the song was listened to with its music.`;
    case 'voice_mostly_silent': {
      const percent = figure('percent');
      return percent === null ? null : $localize`:@@drawn.note.voiceMostlySilent:The separated voice sounds in only ${percent}:percent: % of the song; the song was listened to with its music.`;
    }
    case 'voice_lost_mix_used': {
      const inSong = figure('mix_words');
      const alone = figure('voice_words');
      const written = figure('written_words');
      if (inSong === null || alone === null || written === null) return null;
      return $localize`:@@drawn.note.mixUsed:The song was listened to with its music: that finds ${inSong}:found: of the ${written}:written: written words, and the voice alone ${alone}:alone:.`;
    }
    case 'film_cut_again': {
      const kept = figure('kept');
      const scenes = figure('scenes');
      return kept === null || scenes === null ? null : $localize`:@@drawn.note.cutAgain:The video was cut into scenes again; ${kept}:kept: of ${scenes}:scenes: scenes keep what they had.`;
    }
    case 'lines_not_heard': {
      const count = figure('count');
      if (count === null) return null;
      if (count === 1) return $localize`:@@drawn.note.lineNotHeard:One written line is not heard and is not in the video.`;
      return $localize`:@@drawn.note.linesNotHeard:${count}:count: written lines are not heard and are not in the video.`;
    }
    case 'plan_by_rule':
      return $localize`:@@drawn.note.planByRule:The assistant did not think the story: the video was put together without it.`;
    default:
      return null;
  }
}

export function notesOf(piece: DrawnPiece | null | undefined): string[] {
  const film = piece?.film;
  if (!film) return [];
  if (!film.coded_notes?.length) return film.notes ?? [];
  const part = partOf(piece);
  return film.coded_notes.map((note) => said(note, part) ?? note.text);
}
