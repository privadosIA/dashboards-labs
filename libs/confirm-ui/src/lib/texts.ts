export type ConfirmLang = 'es' | 'en';

/** Every standard word of the confirmation, in each language. Add a key and TypeScript asks for both. */
export interface ConfirmTexts {
  cancel: string;
  /** The question of a deletion, naming the thing. */
  deleteQuestion: (thing: string) => string;
  /** The question when the thing is not named. */
  genericQuestion: string;
  /** The button of a deletion: what it does, never "Accept". */
  deleteAction: (noun: string) => string;
  alsoDeletes: string;
  doesNotDelete: string;
  cannotUndo: string;
  canUndo: string;
  /** Asks to type the phrase of a typed confirmation. */
  typePrompt: (phrase: string) => string;
}

const es: ConfirmTexts = {
  cancel: 'Cancelar',
  deleteQuestion: (thing) => `¿Seguro que quieres borrar «${thing}»?`,
  genericQuestion: '¿Seguro?',
  deleteAction: (noun) => `Borrar ${noun}`,
  alsoDeletes: 'También se borra:',
  doesNotDelete: 'No se borra:',
  cannotUndo: 'No se puede deshacer.',
  canUndo: 'Puedes deshacerlo con Deshacer.',
  typePrompt: (phrase) => `Escribe «${phrase}» para confirmar:`,
};

const en: ConfirmTexts = {
  cancel: 'Cancel',
  deleteQuestion: (thing) => `Are you sure you want to delete “${thing}”?`,
  genericQuestion: 'Are you sure?',
  deleteAction: (noun) => `Delete ${noun}`,
  alsoDeletes: 'This will also delete:',
  doesNotDelete: 'This will not delete:',
  cannotUndo: 'This cannot be undone.',
  canUndo: 'You can undo it with Undo.',
  typePrompt: (phrase) => `Type “${phrase}” to confirm:`,
};

export const confirmTexts = (lang: ConfirmLang): ConfirmTexts => (lang === 'es' ? es : en);
