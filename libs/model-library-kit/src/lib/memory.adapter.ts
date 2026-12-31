import { type Observable, defer, of, throwError } from 'rxjs';

import { sampleGlb } from './viewer/sample-glb';

import {
  type CatalogPage,
  type CatalogQuery,
  type LibraryModel,
  LibraryFailed,
  type ModelCopy,
  type ModelFileStep,
  type ModelLibraryPort,
  type ModelPack,
  type ModelPlacePort,
  type PlacedFile,
} from './port';

/** A 1x1 grey picture: the thumbnail of the in-memory catalog. */
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const CLIPS = ['idle', 'walk', 'sprint', 'jump'];

export interface Sample {
  readonly pack: Omit<ModelPack, 'state' | 'models' | 'tags'>;
  readonly models: readonly { name: string; tags: readonly string[]; clips: readonly string[]; triangles: number; needs: readonly string[] }[];
}

const kenney = (id: string, name: string, size: number): Sample['pack'] => ({
  id,
  name,
  author: 'Kenney',
  licence: 'CC0',
  attribution: false,
  source: 'catalog',
  page: `https://kenney.nl/assets/${id.replace('kenney-', '')}`,
  size_bytes: size,
});

const SAMPLES: readonly Sample[] = [
  {
    pack: kenney('kenney-mini-characters', 'Mini Characters', 4_900_000),
    models: ['character-female-a', 'character-male-a', 'character-robot'].map((name) => ({ name, tags: ['character'], clips: CLIPS, triangles: 940, needs: ['colormap.png'] })),
  },
  {
    pack: kenney('kenney-food-kit', 'Food Kit', 4_800_000),
    models: ['pizza', 'burger', 'cheese'].map((name) => ({ name, tags: ['food', 'prop'], clips: [], triangles: 160, needs: ['colormap.png'] })),
  },
  {
    pack: kenney('kenney-furniture-kit', 'Furniture Kit', 5_600_000),
    models: ['table', 'chair'].map((name) => ({ name, tags: ['furniture', 'prop'], clips: [], triangles: 210, needs: [] })),
  },
];

export const VERSION: Record<string, string> = { triposr: 'triposr@3f1c9a2', sf3d: 'sf3d@8d41e07' };
export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'model';

/** What the library starts with: packs already installed, packs of the person's own and models made by the engines. `modelFile: 'missing'` is a server that does not serve the files yet. */
export interface MemoryLibraryOptions {
  readonly modelFile?: 'missing';
  readonly installed?: readonly string[];
  readonly imported?: readonly { readonly id: string; readonly licence: string; readonly author?: string; readonly name?: string }[];
  /** A model made from each of these texts. */
  readonly generated?: readonly string[];
}

/** A library kept in memory for `?adapter=memory`, the examples build and the specs. */
export class InMemoryModelLibrary implements ModelLibraryPort {
  protected readonly packsById = new Map<string, ModelPack & { steps?: number }>();
  protected readonly extra = new Map<string, readonly Sample['models'][number][]>();
  protected readonly made: LibraryModel[] = [];
  readonly calls: string[] = [];

  constructor(private readonly start: MemoryLibraryOptions = {}) {
    for (const s of SAMPLES) this.packsById.set(s.pack.id, { ...s.pack, state: 'available', models: 0, tags: [...new Set(s.models.flatMap((m) => m.tags))] });
    for (const id of start.installed ?? []) Object.assign(this.get(id), { state: 'installed', models: this.modelsOf(id).length });
    for (const pack of start.imported ?? []) this.addOwnPack(pack, 2);
    for (const prompt of start.generated ?? []) this.addMade({ name: slug(prompt), prompt, engine: 'triposr', project: `made-${this.made.length + 1}` });
  }

  /** A pack of the person's own, with one model. */
  protected addOwnPack(request: { id: string; licence: string; author?: string; name?: string }, size: number): ModelPack {
    const models = [{ name: 'hero', tags: ['imported'], clips: ['idle'], triangles: 500, needs: [] as string[] }];
    this.extra.set(request.id, models);
    const pack: ModelPack = {
      id: request.id,
      name: request.name || request.id,
      author: request.author ?? '',
      licence: request.licence,
      attribution: !/^cc0/i.test(request.licence),
      source: 'user',
      size_bytes: size,
      tags: ['imported'],
      state: 'installed',
      models: models.length,
    };
    this.packsById.set(request.id, pack);
    return pack;
  }

  /** A model made by an engine, in the pack `generated`; a name in use gets a number. Answers the name it took. */
  protected addMade(made: { name: string; prompt: string; engine: string; project: string }): string {
    let name = made.name;
    for (let n = 2; this.made.some((m) => m.name === name); n++) name = `${made.name}-${n}`;
    this.made.push({
      id: `generated/${name}`,
      pack: 'generated',
      name,
      tags: [],
      clips: [],
      triangles: 40_000,
      needs: [],
      licence: made.engine === 'sf3d' ? 'Stability AI Community License' : 'MIT',
      author: made.engine === 'sf3d' ? 'Stable Fast 3D' : 'TripoSR',
      attribution: made.engine === 'sf3d',
      source: 'generated',
      prompt: made.prompt,
      engine: made.engine,
      engine_version: VERSION[made.engine],
      generated_at: new Date().toISOString(),
      project: made.project,
      entry: name,
    });
    return name;
  }

  protected modelsOf(id: string): readonly Sample['models'][number][] {
    return SAMPLES.find((s) => s.pack.id === id)?.models ?? this.extra.get(id) ?? [];
  }

  protected view(p: ModelPack & { steps?: number }): ModelPack {
    const { steps: _steps, ...pack } = p;
    return pack;
  }

  protected get(id: string): ModelPack & { steps?: number } {
    const pack = this.packsById.get(id);
    if (!pack) throw new LibraryFailed(404, `pack "${id}" not found`);
    return pack;
  }

  /** The catalog of every installed pack, for the place port. */
  all(): LibraryModel[] {
    return [...this.packsById.values()]
      .filter((p) => p.state === 'installed')
      .flatMap((p) => this.modelsOf(p.id).map((m): LibraryModel => ({ id: `${p.id}/${m.name}`, pack: p.id, ...m, licence: p.licence, author: p.author, attribution: p.attribution, source: p.source })))
      .concat(this.made);
  }

  packs(): Observable<ModelPack[]> {
    return defer(() => {
      const list = [...this.packsById.values()].map((p) => this.view(p));
      if (this.made.length) list.push({ id: 'generated', name: 'Generated models', author: '', licence: 'the engine of each model', attribution: false, source: 'generated', size_bytes: this.made.length * 90_000, tags: [], state: 'installed', models: this.made.length });
      return of(list);
    });
  }

  catalog(query: CatalogQuery): Observable<CatalogPage> {
    return defer(() => {
      let list = this.all();
      const q = query.q?.trim().toLowerCase();
      if (q) list = list.filter((m) => m.name.toLowerCase().includes(q) || m.tags.some((t) => t.toLowerCase().includes(q)) || (m.prompt ?? '').toLowerCase().includes(q));
      if (query.pack) list = list.filter((m) => m.pack === query.pack);
      if (query.tag) list = list.filter((m) => m.tags.includes(query.tag as string));
      if (query.hasClips) list = list.filter((m) => m.clips.length > 0);
      if (query.source) list = list.filter((m) => m.source === query.source);
      if (query.engine) list = list.filter((m) => m.engine === query.engine);
      if (query.project) list = list.filter((m) => m.project === query.project);
      const offset = query.offset ?? 0;
      return of({ models: list.slice(offset, offset + (query.limit ?? 24)), total: list.length });
    });
  }

  thumbnail(pack: string, name: string): Observable<Blob> {
    return defer(() => (this.all().some((m) => m.id === `${pack}/${name}`) ? of(new Blob([PNG], { type: 'image/png' })) : throwError(() => new LibraryFailed(404, `model "${pack}/${name}" not found`))));
  }

  file(pack: string, name: string): Observable<ModelFileStep> {
    return defer(() => {
      const found = this.all().find((m) => m.id === `${pack}/${name}`);
      if (!found || this.start.modelFile === 'missing') return throwError(() => new LibraryFailed(404, `model "${pack}/${name}" has no file here`));
      const bytes = sampleGlb(found.clips.slice(0, 8));
      return of({ loaded: 0, total: bytes.byteLength }, { loaded: bytes.byteLength, total: bytes.byteLength, bytes });
    });
  }

  engines(): Observable<Readonly<Record<string, unknown>> | null> {
    return of({});
  }
}

/** The files of a place kept in memory (a project's sources or a piece), filled from a library like the server does: a model's pictures come as `<pack>--<picture>`; a name in use is a 409, and a file that is not a `.glb` or a picture is a 400. */
export class InMemoryModelPlace implements ModelPlacePort {
  private readonly files = new Map<string, PlacedFile & { from?: string }>();

  constructor(private readonly library: InMemoryModelLibrary) {}

  list(): Observable<PlacedFile[]> {
    return defer(() => of([...this.files.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map(({ from: _from, ...f }) => f)));
  }

  upload(name: string, file: Blob): Observable<void> {
    return defer(() => {
      if (!/\.(glb|png|jpe?g|webp)$/i.test(name)) return throwError(() => new LibraryFailed(400, `name: "${name}" is not accepted; use a .glb or a picture`));
      if (this.files.has(name)) return throwError(() => new LibraryFailed(409, `"${name}" already exists: a file is never replaced`));
      const isModel = /\.glb$/i.test(name);
      this.files.set(name, isModel ? { name, kind: 'model', size: file.size, clips: [], triangles: 0, needs: [] } : { name, kind: 'picture', size: file.size });
      return of(undefined);
    });
  }

  remove(name: string): Observable<void> {
    return defer(() => {
      if (!this.files.delete(name)) return throwError(() => new LibraryFailed(404, `"${name}" is not there`));
      return of(undefined);
    });
  }

  add(from: string, name?: string): Observable<ModelCopy> {
    return defer(() => {
      const found = this.library.all().find((m) => m.id === from);
      if (!found) return throwError(() => new LibraryFailed(404, `the library has no model "${from}" (is its pack installed?)`));
      const file = name ?? `${found.name}.glb`;
      const pictures = found.needs.map((n) => `${found.pack}--${n}`);
      const existing = this.files.get(file);
      if (existing && existing.from !== from) return throwError(() => new LibraryFailed(409, `"${file}" is already there and is another file: nothing was written`));
      for (const p of pictures) if (!this.files.has(p)) this.files.set(p, { name: p, kind: 'picture', size: 4096, from });
      if (existing) return of({ name: file, pictures, added: false });
      this.files.set(file, { name: file, kind: 'model', size: 60_000, clips: found.clips, triangles: found.triangles, needs: pictures, from });
      return of({ name: file, pictures, added: true });
    });
  }
}
