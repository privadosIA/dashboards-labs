import type { VerseBand } from '@lab/animation-core';
import type { Lang } from '@lab/forms-kit';

/** The words of the advice about where the verse is read, and of the bars that say where a part paints, in both languages. */
export interface VerseTexts {
  title: string;
  /** "The verse is drawn on the bottom band, which the part «sunburst» fills by 62 %. The top band is clear." */
  piece: (band: string, part: string, percent: number, free: string) => string;
  /** The button that puts the verse on the clear band. */
  move: Record<VerseBand, string>;
  /** The note is of the saved script: shown while the document has changes that are not saved. */
  saved: string;
  /** "The clip leaves the accent at 2.1:1 on the bottom band (under 3:1): a clip with a quieter band there reads better." */
  item: (band: string, contrast: string) => string;
  /** A band named in a sentence. */
  band: Record<VerseBand, string>;
  bars: { title: string; label: Record<VerseBand, string>; value: (band: string, percent: number) => string };
}

const es: VerseTexts = {
  title: 'Aviso sobre el verso',
  piece: (band, part, percent, free) => `El verso se dibuja en la franja ${band}, que la parte «${part}» ocupa en un ${percent} %. La franja ${free} está libre.`,
  move: { top: 'Poner el verso arriba', center: 'Poner el verso en el centro', bottom: 'Poner el verso abajo' },
  saved: 'Los avisos son del guion guardado: los cambios sin guardar no cuentan.',
  item: (band, contrast) => `El clip deja el acento a ${contrast}:1 en la franja ${band} (menos de 3:1). Un clip con esa franja más tranquila se lee mejor.`,
  band: { top: 'de arriba', center: 'del centro', bottom: 'de abajo' },
  bars: { title: 'Dónde pinta la parte', label: { top: 'Arriba', center: 'Centro', bottom: 'Abajo' }, value: (band, percent) => `${band}: ${percent} %` },
};

const en: VerseTexts = {
  title: 'Advice about the verse',
  piece: (band, part, percent, free) => `The verse is drawn on the ${band} band, which the part “${part}” fills by ${percent}%. The ${free} band is clear.`,
  move: { top: 'Put the verse at the top', center: 'Put the verse in the centre', bottom: 'Put the verse at the bottom' },
  saved: 'The advice is about the saved script: changes that are not saved do not count.',
  item: (band, contrast) => `The clip leaves the accent at ${contrast}:1 on the ${band} band (under 3:1). A clip with a quieter band there reads better.`,
  band: { top: 'top', center: 'centre', bottom: 'bottom' },
  bars: { title: 'Where the part paints', label: { top: 'Top', center: 'Centre', bottom: 'Bottom' }, value: (band, percent) => `${band}: ${percent}%` },
};

export const verseTextsFor = (lang: Lang): VerseTexts => (lang === 'es' ? es : en);
