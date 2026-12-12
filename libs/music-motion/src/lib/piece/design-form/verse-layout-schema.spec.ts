import type { DfFormSchema } from '@core/dynamic-forms';
import type { Catalog } from '@lab/animation-core';
import { pickSchema } from '@lab/forms-kit';
import { describe, expect, it } from 'vitest';

import { CATALOG } from '../../animation/fixtures';
import { textsFor } from '../../core/texts';
import en from './dynamic/design-form.en.json';
import es from './dynamic/design-form.es.json';
import pieceEn from '../script-editor/piece-design/dynamic/piece-design.en.json';
import pieceEs from '../script-editor/piece-design/dynamic/piece-design.es.json';
import { withPieceDesign } from '../script-editor/piece-design/piece-design-schema';
import { withDesignCatalog } from './with-design-catalog';

const keys = (schema: DfFormSchema): string[] => schema.fields.flatMap((f) => ('key' in f && typeof f.key === 'string' ? [f.key] : []));
const withTrack: Catalog = { ...CATALOG, features: [...(CATALOG.features ?? []), 'video-track'] };
const without: Catalog = { ...CATALOG, features: (CATALOG.features ?? []).filter((f) => f !== 'video-track') };
const design = { dark: '#101018', light: '#f4f1ea', accent: '#ff5a3c', display: 'Inter', body: 'Inter', defaultMode: 'dark' as const, modes: {}, concept: '' };

describe('where the verse goes, in the forms of the design', () => {
  it('is in the song\'s form only where the server has a video track, with the options in the language', () => {
    for (const lang of ['en', 'es'] as const) {
      const base = pickSchema('design-form', { en, es }, lang);
      const texts = textsFor(lang).design;
      expect(keys(withDesignCatalog(base, without, [], texts))).not.toContain('versePosition');
      const schema = withDesignCatalog(base, withTrack, [], texts);
      expect(keys(schema)).toEqual(expect.arrayContaining(['versePosition', 'verseScale', 'verseAlign']));
      const position = schema.fields.find((f) => 'key' in f && f.key === 'versePosition') as { options: { value: string; label: string }[] };
      expect(position.options.map((o) => o.value)).toEqual(['', 'top', 'center', 'bottom']);
      expect(position.options[1].label).toBe(texts.versePositions.top);
    }
  });

  it('is in the form of a piece\'s own design only where the server has a video track, the empty choice saying what the song has', () => {
    const base = pickSchema('piece-design', { en: pieceEn, es: pieceEs }, 'en');
    const texts = textsFor('en');
    expect(keys(withPieceDesign(base, without, design, texts))).not.toContain('verse_position');
    const schema = withPieceDesign(base, withTrack, design, texts);
    expect(keys(schema)).toEqual(expect.arrayContaining(['verse_position', 'verse_scale', 'verse_align']));
    const align = schema.fields.find((f) => 'key' in f && f.key === 'verse_align') as { options: { value: string; label: string }[] };
    expect(align.options.map((o) => o.value)).toEqual(['', 'left', 'center', 'right']);
    expect(align.options[0].label).toContain(texts.design.verseAligns['']);
  });

  it('has the three fields in both languages with the same keys', () => {
    const names = (s: { fields: { key?: string }[] }) => s.fields.map((f) => f.key).filter((k): k is string => !!k);
    expect(names(en)).toEqual(names(es));
    expect(names(pieceEn)).toEqual(names(pieceEs));
  });
});
