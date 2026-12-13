import { BusyService } from '@lab/busy-ui';
import { Observable, isObservable } from 'rxjs';

type Lang = 'es' | 'en';

/**
 * The calls of the animation port that leave nothing else to do while they run (a save, a delete, an upload, a change to a piece, a call to the assistant), each with what the veil of the busy layer says in
 * Spanish and in English. A call that is not listed (a read, a poll, a render, what starts a run the page follows) is never a job. Declaring it here is the classification: it is a blocking job or it is not.
 */
const JOBS: Readonly<Record<string, readonly [en: string, es: string]>> = {
  saveDesign: ['Saving the design…', 'Guardando el diseño…'],
  saveScript: ['Saving the script…', 'Guardando el guion…'],
  create: ['Making the piece…', 'Haciendo la pieza…'],
  remove: ['Deleting the piece…', 'Borrando la pieza…'],
  editPiece: ['Changing the piece…', 'Cambiando la pieza…'],
  moveWords: ['Moving the words…', 'Moviendo las palabras…'],
  transcribe: ['Hearing the words…', 'Oyendo las palabras…'],
  splitVideoItem: ['Splitting the clip…', 'Partiendo el clip…'],
  joinVideoItems: ['Joining the clips…', 'Uniendo los clips…'],
  addPieceModel: ['Adding the model…', 'Añadiendo el modelo…'],
  uploadPieceModel: ['Adding the model…', 'Añadiendo el modelo…'],
  deletePieceModel: ['Removing the model…', 'Quitando el modelo…'],
  addPieceBackground: ['Adding the background…', 'Añadiendo el fondo…'],
  uploadPieceBackground: ['Adding the background…', 'Añadiendo el fondo…'],
  deletePieceBackground: ['Removing the background…', 'Quitando el fondo…'],
  askDraft: ['Asking the assistant…', 'Preguntando al asistente…'],
  createDraftFromText: ['Making the draft…', 'Haciendo el borrador…'],
  saveDraft: ['Saving the draft…', 'Guardando el borrador…'],
  approveDraft: ['Approving the part…', 'Aprobando la parte…'],
  removeDraft: ['Deleting the draft…', 'Borrando el borrador…'],
  createPart: ['Making the part…', 'Haciendo la parte…'],
  replacePart: ['Replacing the part…', 'Sustituyendo la parte…'],
  removePart: ['Deleting the part…', 'Borrando la parte…'],
  makePreset: ['Making the style…', 'Haciendo el estilo…'],
  savePreset: ['Saving the style…', 'Guardando el estilo…'],
  removePreset: ['Deleting the style…', 'Borrando el estilo…'],
  addReference: ['Adding the reference…', 'Añadiendo la referencia…'],
  editReference: ['Changing the reference…', 'Cambiando la referencia…'],
  removeReference: ['Deleting the reference…', 'Borrando la referencia…'],
  addLibraryItem: ['Adding to the library…', 'Añadiendo a la biblioteca…'],
  replaceLibraryItem: ['Changing the library item…', 'Cambiando el elemento de la biblioteca…'],
  removeLibraryItem: ['Deleting from the library…', 'Borrando de la biblioteca…'],
  removeLearning: ['Deleting what it learned…', 'Borrando lo aprendido…'],
};

/** The names of the calls that are blocking jobs, for the audit and the tests. */
export const BLOCKING_CALLS: readonly string[] = Object.keys(JOBS);

/**
 * Gives back the port with its blocking calls declared as jobs of the busy layer: the whole application is veiled while one runs, with what is being done and **Stop waiting** (the server cannot stop these).
 * A wait that was stopped gives an `error` to the screen that asked (it did not get its answer), which it shows like any failure. Everything else of the port is the port's own, untouched.
 */
export function blockingPort<T extends object>(port: T, busy: BusyService, lang: Lang): T {
  return new Proxy(port, {
    get(target, name) {
      const member = Reflect.get(target, name, target) as unknown;
      if (typeof member !== 'function') return member;
      const job = typeof name === 'string' ? JOBS[name] : undefined;
      return (...args: unknown[]): unknown => {
        const result = (member as (...a: unknown[]) => unknown).apply(target, args);
        if (!job || !isObservable(result)) return result;
        return busy.run({ label: lang === 'es' ? job[1] : job[0], onAbandon: 'error', cancel: { kind: 'abort' } }, result as Observable<unknown>);
      };
    },
  });
}
