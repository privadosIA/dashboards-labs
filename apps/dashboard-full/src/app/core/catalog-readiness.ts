import { CatalogEntry, GenerationImageModel } from './api.models';

/**
 * Marks, with `unavailable_reason`, each entry the server's generation options list as `available: false` (Ideogram without its program or on
 * a card under 12 GB, a model whose licence is not accepted yet…), whatever its family, with the server's own reason. The option has the id of its
 * catalog entry. An entry the options do not name (an older server, a failed read) is left as it is, so the catalog alone decides then.
 * The input is not modified.
 */
export function markUnavailable(entries: CatalogEntry[], models: readonly GenerationImageModel[]): CatalogEntry[] {
  if (models.length === 0) return entries;
  return entries.map((e) => {
    const m = models.find((x) => x.id === e.id);
    if (!m || m.available) return e;
    return { ...e, unavailable_reason: m.reason?.trim() || 'the server cannot run it now' };
  });
}

/** Whether the options could take readiness away from an installed entry: it asks for a licence, or it is of the Ideogram family. */
export function readinessAskable(e: CatalogEntry): boolean {
  return e.installed && (e.family === 'ideogram4' || !!(e.licence?.id ?? e.licence_id));
}
