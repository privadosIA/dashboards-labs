import type { DfFormSchema } from '@core/dynamic-forms';

import { hasReferenceBreakdownFeature, hasWordTimingFeature, type Catalog, type Reference } from '@lab/animation-core';
import type { Texts } from '../core/texts';

/**
 * The schema with the options of the style, level and frame-rate fields set from the catalog (a JSON schema cannot know
 * them: the server owns them). Before the catalog arrives the fields have no options, which the library accepts as long as
 * the key is there. A value the dashboard has no name for is shown as it is.
 */
export const withCatalog = (schema: DfFormSchema, catalog: Catalog | null, t: Texts['newPiece'], references: readonly Reference[] = []): DfFormSchema => ({
  ...schema,
  fields: schema.fields
    // The choices that only a server that times the words, or breaks references down, understands are not offered to another one.
    .filter((f) => !('key' in f) || (f.key !== 'separate' || hasWordTimingFeature(catalog)) && (f.key !== 'referenceId' || hasReferenceBreakdownFeature(catalog)))
    .map((f) => {
      if (!('key' in f) || !catalog) return f;
      switch (f.key) {
        case 'style':
          return { ...f, options: catalog.styles.map((s) => ({ value: s, label: t.styles[s] ?? s })) };
        case 'level':
          return { ...f, options: catalog.levels.map((l) => ({ value: l, label: t.levels[l] ?? l })) };
        case 'fps':
          return { ...f, options: catalog.frameRates.map((r) => ({ value: String(r), label: String(r) })) };
        case 'separate':
          return { ...f, options: [{ value: 'auto', label: t.separate.auto }, { value: 'yes', label: t.separate.yes }, { value: 'no', label: t.separate.no }] };
        case 'referenceId':
          return { ...f, options: [{ value: '', label: t.noReference }, ...references.filter((r) => r.state === 'ready').map((r) => ({ value: r.id, label: r.title }))] };
        default:
          return f;
      }
    }),
});
