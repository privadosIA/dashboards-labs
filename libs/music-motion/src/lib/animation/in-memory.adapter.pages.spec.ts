import { firstValueFrom } from 'rxjs';

import { InMemoryAnimation } from './in-memory.adapter';

const first = <T>(o: import('rxjs').Observable<T>) => firstValueFrom(o);
const setup = () => new InMemoryAnimation({ stepMs: 100, pollMs: 10, analyseMs: 100, writeMs: 200 });

describe('InMemoryAnimation: the lists that page', () => {
  it('cuts the library in pages and searches the name and the description', async () => {
    const port = setup();
    const all = await first(port.libraryItems('character'));
    const page = await first(port.libraryPage('character', { limit: 1, offset: 1 }));
    expect(page.total).toBe(all.length);
    expect(page.items).toEqual(all.slice(1, 2));
    const found = await first(port.libraryPage('character', { limit: 10, offset: 0, q: all[0].name.toUpperCase() }));
    expect(found.items.map((i) => i.name)).toContain(all[0].name);
  });

  it('pages the pieces, and keeps only the ones made from one song', async () => {
    const port = setup();
    const songs = await first(port.songs());
    await first(port.create(songs[0], { ...(await import('./validate')).defaultChoices() }));
    await first(port.create(songs[1], { ...(await import('./validate')).defaultChoices() }));
    const all = await first(port.piecesPage({ limit: 10, offset: 0 }));
    expect(all.total).toBeGreaterThanOrEqual(2);
    const mine = await first(port.piecesPage({ limit: 10, offset: 0, project: songs[0].project, track_id: songs[0].trackId, variant: songs[0].variant }));
    expect(mine.items.every((p) => p.source.project === songs[0].project && p.source.trackId === songs[0].trackId)).toBe(true);
    expect(mine.total).toBeLessThanOrEqual(all.total);
    const past = await first(port.piecesPage({ limit: 10, offset: 500 }));
    expect(past.items).toEqual([]);
    expect(past.total).toBe(all.total);
  });

  it('pages the styles, the references, the drafts and the parts, with a search that matches nothing', async () => {
    const port = setup();
    expect((await first(port.presetsPage({ limit: 5, offset: 0, q: 'zzzz-none' }))).total).toBe(0);
    expect((await first(port.referencesPage({ limit: 5, offset: 0, q: 'zzzz-none' }))).total).toBe(0);
    expect((await first(port.draftsPage({ limit: 5, offset: 0, state: 'failed' }))).items).toEqual([]);
    const builtin = await first(port.partsPage({ limit: 1, offset: 0, source: 'builtin' }));
    expect(builtin.items).toHaveLength(1);
    expect(builtin.total).toBeGreaterThan(1);
    expect((await first(port.partsPage({ limit: 5, offset: 0, source: 'user' }))).items.every((p) => p.source === 'user')).toBe(true);
  });
});
