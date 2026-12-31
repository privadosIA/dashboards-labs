/**
 * What a confirmation asks. The library composes the sentences (the question, the lists, the closing line) in the dashboard's language from these facts, so the **shape of the message is the library's** and
 * every deletion of every dashboard reads the same; the callers give only the names and the facts, in their own words.
 */
export interface ConfirmRequest {
  /** The name of the thing, shown in the question ("Warm ballad"). Absent: a generic question. */
  thing?: string;
  /** The word for the button of a deletion ("project" gives "Delete project"). */
  noun?: string;
  /** Everything that goes with it, one by one, in words the person knows ("every video, picture and song it made"). */
  lost?: readonly string[];
  /** Overrides the lead of the `lost` list ("This will also delete:") when nothing was named before it, so «also» has nothing to refer to: the whole request is only the list. */
  lostLead?: string;
  /** What is NOT deleted and might be thought to be ("the songs of the list"). */
  kept?: readonly string[];
  /** The dashboard keeps an Undo for it: the closing line says so instead of "cannot be undone". */
  undo?: boolean;
  /** An optional extra, unchecked by default ("also delete the files it made"). */
  option?: string;
  /** Overrides the question (for a destructive ask that is not a deletion). */
  question?: string;
  /** Overrides the button (for a destructive ask that is not a deletion). */
  confirmLabel?: string;
  /** What the thing is, as a sentence under the question, when the lists are not enough. */
  detail?: string;
  /** A phrase the person has to type (a path, a name) before the button works: for what is too big to be one click. The comparison is exact. */
  typed?: string;
}

export interface ConfirmResult {
  confirmed: boolean;
  /** Whether the optional box was checked (false when there was none). */
  option: boolean;
}
