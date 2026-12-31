import { CatalogEntry } from './api.models';
import { markUnavailable, readinessAskable } from './catalog-readiness';

const entry = (id: string, extra: Partial<CatalogEntry> = {}): CatalogEntry => ({ id, kind: 'model', installed: true, edit: true, size_bytes: 1, ...extra }) as CatalogEntry;

describe('markUnavailable', () => {
  const ideogram = entry('image-edit-ideogram-4-6-q4', { family: 'ideogram4' });
  const kontext = entry('image-edit-kontext');

  it('marks an Ideogram entry the options name as unavailable, with the reason the server gives', () => {
    const out = markUnavailable([ideogram, kontext], [{ id: ideogram.id, family: 'ideogram4', available: false, reason: 'needs the second build of sd' }]);
    expect(out[0].unavailable_reason).toBe('needs the second build of sd');
    expect(out[1]).toBe(kontext);
    expect(ideogram.unavailable_reason).toBeUndefined();
  });

  it('leaves it alone when the options say it can run, do not name it, or are empty (an older server)', () => {
    expect(markUnavailable([ideogram], [{ id: ideogram.id, family: 'ideogram4', available: true }])[0]).toBe(ideogram);
    expect(markUnavailable([ideogram], [{ id: 'other', family: 'ideogram4', available: false }])[0]).toBe(ideogram);
    expect(markUnavailable([ideogram], [])[0]).toBe(ideogram);
  });

  it('marks an entry of another family the same way, with the reason as the server wrote it', () => {
    const reason = 'its licence (flux-dev-non-commercial) is not accepted: accept it when you install it';
    const out = markUnavailable([kontext], [{ id: kontext.id, available: false, reason }]);
    expect(out[0].unavailable_reason).toBe(reason);
    expect(kontext.unavailable_reason).toBeUndefined();
  });

  it('gives a reason when the server gives none', () => {
    expect(markUnavailable([ideogram], [{ id: ideogram.id, family: 'ideogram4', available: false }])[0].unavailable_reason).toBeTruthy();
  });
});

describe('readinessAskable', () => {
  it('is true for an installed entry that asks for a licence or is Ideogram, and false for the others', () => {
    expect(readinessAskable(entry('a', { licence_id: 'flux-dev-non-commercial' }))).toBe(true);
    expect(readinessAskable(entry('b', { licence: { id: 'krea2-community' } }))).toBe(true);
    expect(readinessAskable(entry('c', { family: 'ideogram4' }))).toBe(true);
    expect(readinessAskable(entry('d'))).toBe(false);
    expect(readinessAskable(entry('e', { licence_id: 'x', installed: false }))).toBe(false);
  });
});
