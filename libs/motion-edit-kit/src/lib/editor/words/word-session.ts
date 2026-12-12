import { signal, computed } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AnimationFailure, type AnimationPort, type PieceDetail, type Separate } from '@lab/animation-core';

/** Where a word is, or is asked to be. */
export interface WordPlace {
  readonly start: number;
  readonly end: number;
}

/** A word that was moved in this session, with where it was, so that the move can be taken back. */
interface Moved {
  readonly index: number;
  readonly from: WordPlace;
}

/** Where the browser remembers that the note about word moves was shown. */
export const WORD_NOTE_KEY = 'lab.motion.words-note';

/** Whether the note was shown before; a storage that cannot be read says it was, so the note never nags. */
const noteSeen = (): boolean => {
  try {
    return localStorage.getItem(WORD_NOTE_KEY) !== null;
  } catch {
    return true;
  }
};

const markNoteSeen = (): void => {
  try {
    localStorage.setItem(WORD_NOTE_KEY, '1');
  } catch {
    // a storage that cannot be written only means the note may come again
  }
};

const reasonOf = (e: unknown): string => (e instanceof AnimationFailure ? e.reason : e instanceof Error ? e.message : String(e));

/** How long the reason a move was refused stays beside the lane. */
const PROBLEM_MS = 8000;

/**
 * The words of the piece being edited: the moves the person makes by hand, the hearing they ask for again and what is shown of them. A move is
 * the server's state and not the script's, so it is sent at once, it keeps its own list for Undo last move and it never goes through the
 * editor's history or counts as an unsaved change. The page gives it the way to put an answer on screen and to say something.
 */
export class WordSession {
  /** A move that was sent and has not been answered: the lane draws the word at its new place. */
  readonly pending = signal<({ readonly index: number } & WordPlace) | null>(null);
  /** Why the last move was refused, in the server's words, beside the lane. */
  readonly problem = signal('');
  /** The note that word moves are saved at once, shown after the first move this browser makes. */
  readonly note = signal(false);
  /** The words are being heard again. */
  readonly hearing = signal(false);
  private readonly moved = signal<readonly Moved[]>([]);
  readonly undoable = computed(() => this.moved().length > 0);
  private problemTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly port: AnimationPort,
    /** Puts the piece the server answered on screen (its map, its sections and, when it rebuilt it, its script). */
    private readonly apply: (piece: PieceDetail) => void,
    /** Says something short about what happened. */
    private readonly say: (text: string) => void,
    private readonly undoRefused: (reason: string) => string,
  ) {}

  reset(): void {
    this.pending.set(null);
    this.problem.set('');
    this.note.set(false);
    this.hearing.set(false);
    this.moved.set([]);
    clearTimeout(this.problemTimer);
  }

  dismissNote(): void {
    this.note.set(false);
  }

  /** Sends a move at once. While it is out the word is drawn at its new place; a refusal puts it back and says why. */
  async move(piece: PieceDetail, move: { readonly index: number } & WordPlace): Promise<void> {
    const word = piece.songMap.words[move.index];
    if (!word || this.pending() || this.hearing()) return;
    this.problem.set('');
    this.pending.set(move);
    try {
      const answer = await firstValueFrom(this.port.moveWords(piece.id, [{ index: move.index, start: move.start, end: move.end }]));
      this.apply(answer);
      this.moved.update((list) => [...list, { index: move.index, from: { start: word.start, end: word.end } }]);
      if (!noteSeen()) {
        markNoteSeen();
        this.note.set(true);
      }
    } catch (e) {
      this.refuse(reasonOf(e));
    } finally {
      this.pending.set(null);
    }
  }

  /** Moves the last word moved in this session back to where it was. */
  async undo(piece: PieceDetail): Promise<void> {
    const last = this.moved().at(-1);
    if (!last || this.pending() || this.hearing()) return;
    this.problem.set('');
    this.pending.set({ index: last.index, ...last.from });
    try {
      this.apply(await firstValueFrom(this.port.moveWords(piece.id, [{ index: last.index, start: last.from.start, end: last.from.end }])));
      this.moved.update((list) => list.slice(0, -1));
    } catch (e) {
      this.refuse(this.undoRefused(reasonOf(e)));
    } finally {
      this.pending.set(null);
    }
  }

  /** Asks the server to hear the words again. What it says about it (why the voice was not separated, a script that may need adjusting) is said after; the moves made by hand are gone. */
  async hear(piece: PieceDetail, choice: { readonly separate?: Separate }): Promise<void> {
    if (this.hearing() || this.pending()) return;
    this.hearing.set(true);
    this.problem.set('');
    try {
      const answer = await firstValueFrom(choice.separate === undefined ? this.port.transcribe(piece.id) : this.port.transcribe(piece.id, { separate: choice.separate }));
      this.moved.set([]);
      this.apply(answer);
      const said = [answer.notice, answer.scriptWarning].filter((s): s is string => !!s).join(' ');
      if (said) this.say(said);
    } catch (e) {
      this.refuse(reasonOf(e));
    } finally {
      this.hearing.set(false);
    }
  }

  private refuse(text: string): void {
    this.problem.set(text);
    clearTimeout(this.problemTimer);
    this.problemTimer = setTimeout(() => this.problem.set(''), PROBLEM_MS);
  }
}
