export type BusyLang = 'es' | 'en';

/** Every text of the busy layer, in each language. Add a key and TypeScript asks for both. */
export interface BusyTexts {
  /** The button of a job the server can stop. */
  cancel: string;
  /** The same button while the server is being asked, and the refusal's lead-in. */
  cancelling: string;
  cancelRefused: string;
  /** The button of a job that cannot be stopped at the server: it only stops the waiting. */
  stopWaiting: string;
  /** Said beside Stop waiting: what it does and does not do. */
  stopWaitingHint: string;
  /** The message of the error a job gives when the wait was stopped and the caller asked for an error (`onAbandon: 'error'`). */
  abandoned: string;
  /** Said when a job is taking longer than such jobs usually take. */
  slow: string;
  /** Said to a screen reader when a job ends. */
  done: string;
  /** The accessible name of the progress, "3 of 8". */
  progress: (done: number, of: number) => string;
  /** The accessible name of the veil. */
  veil: string;
}

const es: BusyTexts = {
  cancel: 'Cancelar',
  cancelling: 'Cancelando…',
  cancelRefused: 'El servidor no pudo cancelarlo:',
  stopWaiting: 'Dejar de esperar',
  stopWaitingHint: 'El servidor puede seguir haciéndolo y terminarlo; la página leerá lo que tenga.',
  abandoned: 'Dejaste de esperar: el servidor puede seguir y terminarlo.',
  slow: 'Está tardando más de lo normal.',
  done: 'Terminado.',
  progress: (done, of) => `${done} de ${of}`,
  veil: 'Trabajando',
};

const en: BusyTexts = {
  cancel: 'Cancel',
  cancelling: 'Cancelling…',
  cancelRefused: 'The server could not cancel it:',
  stopWaiting: 'Stop waiting',
  stopWaitingHint: 'The server may still finish it; the page will read what it has.',
  abandoned: 'You stopped waiting: the server may still finish it.',
  slow: 'This is taking longer than usual.',
  done: 'Done.',
  progress: (done, of) => `${done} of ${of}`,
  veil: 'Working',
};

export const busyTexts = (lang: BusyLang): BusyTexts => (lang === 'es' ? es : en);
