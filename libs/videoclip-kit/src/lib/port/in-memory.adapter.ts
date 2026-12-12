import { dump, load } from 'js-yaml';
import { Observable, defer, interval, map, of, take, takeWhile, throwError } from 'rxjs';

import type { SongRef } from '../song/song-ref';
import type { CacheFreed, CacheFreedAll, CastMember, Chop, ChopOptions, ChopPiece, Clip, Direction, Estimate, PiecePrompts, PlannedPiece, ProjectChoices, ProjectPlan, ProjectScenes, RunProgress, Scene, Shot, SongPiece, Treatment } from './model';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type VideoclipPort, type Writer } from './port';

const FPS = 25;
const CLIP_SECONDS = 2;
const CHAIN_CLIPS = 4;
const SONG_SECONDS = 48;
const SILENT_TAIL = 3.2;
const round = (n: number): number => Math.round(n * 100) / 100;
const refused = (message: string): Observable<never> => throwError(() => new VideoclipFailed('refused', 422, message));

interface State {
  chop: Chop | null;
  treatment: Treatment | null;
  prompts: PiecePrompts[];
  versions: Record<string, number>;
}

/** The videoclip kept in memory, for a dashboard with no server: a song of 48 s with a silent end, a director that writes fixed texts, pictures that are placeholders. */
export class InMemoryVideoclip implements VideoclipPort {
  private readonly states = new Map<string, State>();
  private cache = new Map<string, number>();
  private readonly projects = new Map<string, string>();
  private readonly rendered = new Set<string>();
  private runs = 0;
  private readonly runProject = new Map<string, string>();

  private state(song: SongRef): State {
    const key = `${song.project}/${song.track}/${song.variant}`;
    let s = this.states.get(key);
    if (!s) this.states.set(key, (s = { chop: null, treatment: null, prompts: [], versions: {} }));
    return s;
  }

  private direction(s: State): Direction {
    return { treatment: s.treatment, prompts: s.prompts };
  }

  load(song: SongRef): Observable<Clip> {
    return defer(() => {
      const s = this.state(song);
      return of<Clip>({ chop: s.chop, direction: this.direction(s) });
    });
  }

  chop(song: SongRef, o: ChopOptions): Observable<Chop> {
    return defer(() => {
      const min = o.minSeconds ?? 4;
      const max = o.maxSeconds ?? 8;
      if (min <= 0 || max < min) return refused('min_seconds and max_seconds are not valid limits');
      if (o.way === 'fixed' && !((o.everySeconds ?? 0) >= 1)) return refused('every_seconds (1 to 600) is required with way fixed');
      const fps = o.fps ?? FPS;
      const tail = o.tail ?? 'trim';
      const sound = SONG_SECONDS - SILENT_TAIL;
      const lengthCut = tail === 'trim' ? sound : sound;
      const count = Math.max(1, Math.round(lengthCut / (o.way === 'fixed' ? (o.everySeconds as number) : (o.targetSeconds ?? (min + max) / 2))));
      const len = lengthCut / count;
      const pieces: ChopPiece[] = Array.from({ length: count }, (_, i) => {
        const start = round(i * len);
        const end = round(i === count - 1 ? lengthCut : (i + 1) * len);
        const frames = Math.round((end - start) * fps);
        return { n: i + 1, start, end, seconds: round(frames / fps), frames, section: i < count / 2 ? 'verse' : 'chorus', outro: false, doubtful: false, lines: [{ text: `Line ${i + 1} of the song`, start, end: round(end - 0.4), heard: 'yes' }] };
      });
      if (tail === 'outro') {
        const frames = Math.round(SILENT_TAIL * fps);
        pieces.push({ n: count + 1, start: round(sound), end: SONG_SECONDS, seconds: round(frames / fps), frames, section: 'outro', outro: true, doubtful: false, lines: [] });
      }
      const trimmed = tail === 'trim';
      const chop: Chop = {
        folder: `out/chop/${song.track}_v${song.variant + 1}`,
        seconds: trimmed ? round(sound) : SONG_SECONDS,
        fps,
        size: o.size ?? '1280x720',
        notes: [`${pieces.length} pieces of about ${round(len)} s.`, `The song ends with ${SILENT_TAIL} s of silence: ${trimmed ? 'it is left out' : 'it is kept as the last piece'}.`],
        silence: { tailSeconds: SILENT_TAIL, trimmed },
        pieces,
      };
      const s = this.state(song);
      s.chop = chop;
      s.prompts = [];
      return of(chop);
    });
  }

  private need(song: SongRef): State {
    const s = this.state(song);
    if (!s.chop) throw new VideoclipFailed('notFound', 404, 'the song has not been chopped');
    return s;
  }

  writeTreatment(song: SongRef, idea: string, writer: Writer): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      s.treatment = {
        logline: idea.trim() ? `A video that follows your idea: ${idea.trim()}` : 'A lonely runner crosses a city in the rain.',
        look: { palette: 'electric blue, neon pink, silver', lens: '35 mm anamorphic', era: '1980s retro future', grain: 'film grain' },
        arc: 'Verses: alone in the rain. Choruses: the crowd of lights joins.',
        cast: [
          { name: 'Evan', description: 'A tall young man with short dark hair and a silver jacket', singer: true, reference: null, referenceSource: null },
          { name: 'Mara', description: 'A woman with a red coat', singer: false, reference: null, referenceSource: null },
        ],
        castApproved: false,
        by: 'director',
        approved: false,
        ...(writer.provider ? { provider: writer.provider } : {}),
        ...(writer.model ? { model: writer.model } : {}),
      };
      s.prompts = [];
      return of(this.direction(s));
    });
  }

  saveTreatment(song: SongRef, edit: TreatmentEdit): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      if (!edit.logline.trim() || !edit.look.palette.trim() || !edit.arc.trim()) return refused('a treatment needs a logline, a palette and an arc');
      const before = s.treatment?.cast ?? [];
      const cast: CastMember[] = edit.cast.map((m) => {
        const kept = before.find((b) => b.name === m.name);
        return { name: m.name, description: m.description, singer: m.singer, reference: kept?.reference ?? null, referenceSource: kept?.referenceSource ?? null };
      });
      const same = cast.length === before.length && cast.every((m, i) => m.name === before[i].name && m.description === before[i].description);
      s.treatment = { ...(s.treatment as Treatment), logline: edit.logline, look: edit.look, arc: edit.arc, cast, approved: edit.approved, by: 'user', castApproved: same && s.treatment?.castApproved === true };
      return of(this.direction(s));
    });
  }

  private member(s: State, name: string): CastMember | null {
    return s.treatment?.cast.find((m) => m.name === name) ?? null;
  }

  private setPicture(song: SongRef, name: string, source: 'generated' | 'own'): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const m = this.member(s, name);
      if (!m || !s.treatment) return throwError(() => new VideoclipFailed('notFound', 404, `the cast has no member "${name}"`));
      s.treatment = { ...s.treatment, castApproved: false, cast: s.treatment.cast.map((c) => (c.name === name ? { ...c, reference: `cast-${name.toLowerCase()}.png`, referenceSource: source } : c)) };
      s.versions[name] = (s.versions[name] ?? 0) + 1;
      return of(this.direction(s));
    });
  }

  drawReference(song: SongRef, member: string): Observable<Direction> {
    return this.setPicture(song, member, 'generated');
  }

  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction> {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return refused('the picture must be a png, jpeg or webp');
    if (file.size > 10 * 1024 * 1024) return throwError(() => new VideoclipFailed('tooBig', 413, 'the picture is over 10 MB'));
    return this.setPicture(song, member, 'own');
  }

  referenceUrl(song: SongRef, member: string, version: number): string {
    return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200"><rect width="160" height="200" fill="#789"/><text x="80" y="108" text-anchor="middle" font-size="22" fill="#fff">${member} ${version}</text></svg>`)}`;
  }

  approveCast(song: SongRef): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      if (!s.treatment) return refused('continuity cast needs the treatment of the video: write it and its cast first');
      const lacking = s.treatment.cast.find((m) => !m.reference);
      if (lacking) return refused(`the cast member "${lacking.name}" has no reference picture yet: generate it or upload yours`);
      s.treatment = { ...s.treatment, castApproved: true };
      return of(this.direction(s));
    });
  }

  writePrompts(song: SongRef, onlyMissing: boolean, _writer: Writer): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const t = s.treatment;
      if (!t?.approved) return refused('the treatment is not approved yet: approve it before the prompts are written');
      const chop = s.chop as Chop;
      s.prompts = chop.pieces.map((p, i) => {
        const before = s.prompts[i];
        if (onlyMissing && before) return before;
        const m = t.cast[i % 3 === 0 ? 0 : 1] ?? t.cast[0];
        const shows = !p.outro && i % 3 !== 2;
        return {
          n: p.n,
          imagePrompt: `${m.name} runs through a neon-lit street, piece ${p.n}. Style: ${t.look.palette}.`,
          videoPrompt: `${m.name} moves through the rain, the camera follows in a slow tracking shot.`,
          camera: i % 2 ? 'slow dolly orbit' : 'slow tracking shot',
          cast: shows ? [m.name] : [],
          singerOnCamera: shows && m.singer,
          continuityNote: i ? `Goes on from piece ${p.n - 1}.` : 'Opens the video.',
          by: 'director',
        };
      });
      return of(this.direction(s));
    });
  }

  editPrompts(song: SongRef, piece: number, edit: PromptsEdit): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const p = s.prompts[piece - 1];
      if (!p) return throwError(() => new VideoclipFailed('notFound', 404, `the chop has no piece ${piece}`));
      const next = { ...p, ...Object.fromEntries(Object.entries(edit).filter(([, v]) => v !== undefined)), by: 'user' };
      if (!next.imagePrompt.trim() || !next.videoPrompt.trim()) return refused('a piece needs an image prompt and a video prompt');
      s.prompts = s.prompts.map((q, i) => (i === piece - 1 ? next : q));
      return of(this.direction(s));
    });
  }

  rewritePrompts(song: SongRef, piece: number, instruction: string, _writer: Writer): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const p = s.prompts[piece - 1];
      if (!p) return throwError(() => new VideoclipFailed('notFound', 404, `the chop has no piece ${piece}`));
      if (instruction.length > 600) return refused('instruction: up to 600 characters');
      s.prompts = s.prompts.map((q, i) => (i === piece - 1 ? { ...p, imagePrompt: `${p.imagePrompt}${instruction.trim() ? ` (${instruction.trim()})` : ''}`, by: 'director' } : q));
      return of(this.direction(s));
    });
  }

  project(song: SongRef, choices: ProjectChoices, dryRun: boolean): Observable<ProjectPlan> {
    return defer(() => {
      const s = this.need(song);
      const continuity = choices.continuity ?? 'look';
      if (!['look', 'cast', 'continuous', 'keyframes'].includes(continuity)) return refused(`continuity "${String(continuity)}" is not look, cast, continuous or keyframes`);
      const t = s.treatment;
      if (continuity !== 'look') {
        if (!t) return refused(`continuity ${continuity} needs the treatment of the video: write it and its cast first`);
        const lacking = t.cast.find((m) => !m.reference);
        if (lacking) return refused(`the cast member "${lacking.name}" has no reference picture yet: generate it or upload yours`);
        if (!t.castApproved) return refused('the reference pictures of the cast are not approved yet: look at them and approve them');
      }
      const engine = choices.retouchEngine ?? '';
      if (!['', 'ideogram', 'kontext'].includes(engine)) return refused(`retouch_engine "${String(engine)}" is not empty, ideogram or kontext`);
      if (choices.chainClips !== undefined && !(Number.isInteger(choices.chainClips) && choices.chainClips >= 0)) return refused('chain_clips must be a whole number, zero or more');
      for (const [n, c] of Object.entries(choices.pieces ?? {})) if (c.clipAudio && c.kind !== 'clip') return refused(`piece ${n}: clip_audio only applies to a piece of kind clip`);
      const chop = s.chop as Chop;
      const pieces: PlannedPiece[] = [];
      const shots: Shot[] = [];
      const limit = choices.chainClips && choices.chainClips > 0 ? choices.chainClips : CHAIN_CLIPS;
      const restarts: string[] = [];
      let chain = 0;
      let last: string | null = null;
      let at = 0;
      chop.pieces.forEach((p, i) => {
        const c = choices.pieces?.[p.n] ?? {};
        const kind = c.kind ?? (p.outro ? 'black' : 'generated');
        const shown = kind === 'generated' && continuity !== 'look' ? (s.prompts[i]?.cast[0] ?? (s.prompts.length ? undefined : i % 3 === 0 ? t?.cast[0]?.name : undefined)) : undefined;
        const count = kind === 'generated' ? Math.max(1, Math.ceil(p.seconds / CLIP_SECONDS)) : 1;
        const ids = Array.from({ length: count }, (_, k) => `p${String(p.n).padStart(3, '0')}${String.fromCharCode(97 + k)}`);
        const goesOn = continuity === 'continuous' && kind === 'generated' && !shown && last && !p.outro;
        const continues = goesOn && chain < limit ? last : undefined;
        if (goesOn && !continues) restarts.push(`piece ${p.n} starts again from its own picture: the chain before it had ${chain} clips (chain_clips ${limit})`);
        chain = kind !== 'generated' ? 0 : continues ? chain + count : count;
        last = kind === 'generated' ? ids[ids.length - 1] : null;
        const singer = s.prompts[i]?.singerOnCamera === true;
        pieces.push({ n: p.n, kind, lyrics: c.lyrics ?? choices.lyrics ?? 'none', scenes: ids, seconds: p.seconds, ...(kind === 'generated' ? { frames: Math.min(49, Math.ceil(p.frames / count)) } : {}), singer, outro: p.outro, ...(shown ? { cast: shown } : {}), ...(continues ? { continues } : {}), ...(continuity === 'continuous' && kind === 'generated' ? { chainClips: chain } : {}) });
        if (kind === 'generated') ids.forEach((id, k) => shots.push({ scene: id, piece: p.n, start: round(at + (k * p.seconds) / count), end: round(at + ((k + 1) * p.seconds) / count), singer }));
        at = round(at + p.seconds);
      });
      // Key frames: every generated clip of a section ends on the first picture of the next clip of the section (across pieces); the last clip of a section, and a clip before a piece that is not generated, ends on nothing.
      if (continuity === 'keyframes') {
        pieces.forEach((cur, i) => {
          const next = pieces[i + 1];
          if (cur.kind === 'generated' && next?.kind === 'generated' && chop.pieces[i].section === chop.pieces[i + 1].section) {
            cur.endsOn = next.scenes[0];
            next.continues = cur.scenes[cur.scenes.length - 1];
          }
        });
      }
      const plan: ProjectPlan = { ...(dryRun || !choices.id ? {} : { id: choices.id }), yaml: choices.yaml, pieces, warnings: [...restarts, ...(continuity === 'continuous' && engine === 'ideogram' ? ['the chained frames are not refreshed: only Kontext and Qwen-Image-Edit refresh them with the reference'] : []), ...(s.prompts.length ? [] : ['the treatment is not approved: the pieces were made from the fallback'])], shots };
      if (!dryRun) {
        const id = choices.id ?? 'project';
        this.cache.set(id, 480_000_000);
        const retouch = continuity !== 'look' && engine === 'ideogram' ? { defaults: { retouch: { model_set: { ideogram: true, edit: true } } } } : {};
        this.projects.set(id, dump({ project: id, ...retouch, scenes: this.scenesOf(plan, continuity) }));
      }
      return of(plan);
    });
  }

  freeCache(project: string, unused: boolean): Observable<CacheFreed> {
    return defer(() => {
      const had = this.cache.get(project) ?? 0;
      const freed = unused ? Math.round(had * 0.3) : had;
      this.cache.set(project, had - freed);
      return of({ freedBytes: freed, cacheBytes: had - freed });
    });
  }

  freeAllCache(unused: boolean): Observable<CacheFreedAll> {
    return defer(() => {
      const projects = [...this.cache.keys()].map((id) => ({ id, freedBytes: unused ? Math.round((this.cache.get(id) ?? 0) * 0.3) : (this.cache.get(id) ?? 0) }));
      for (const p of projects) this.cache.set(p.id, (this.cache.get(p.id) ?? 0) - p.freedBytes);
      return of({ freedBytes: projects.reduce((n, p) => n + p.freedBytes, 0), projects: projects.filter((p) => p.freedBytes > 0), skipped: [] });
    });
  }

  /** The scenes a made project holds: a scene that goes on from the one before, one that redraws a picture of the cast, or (key frames) one that ends on the picture of a later scene. */
  private scenesOf(plan: ProjectPlan, continuity: string): Record<string, unknown>[] {
    const out: Record<string, unknown>[] = [];
    for (const piece of plan.pieces) {
      if (piece.kind !== 'generated') continue;
      piece.scenes.forEach((id, k) => {
        const scene: Record<string, unknown> = { id, prompt: `A scene of piece ${piece.n}`, animate: true };
        if (continuity === 'keyframes') {
          const end = k < piece.scenes.length - 1 ? piece.scenes[k + 1] : piece.endsOn;
          if (piece.cast) scene['retouch'] = `cast-${piece.cast.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
          if (end) scene['end_from'] = end;
        } else if (k > 0) scene['depends_on'] = piece.scenes[k - 1];
        else if (piece.continues) scene['depends_on'] = piece.continues;
        else if (piece.cast) scene['retouch'] = `cast-${piece.cast.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
        out.push(scene);
      });
    }
    return out;
  }

  private known(project: string): Observable<never> | null {
    return this.projects.has(project) ? null : throwError(() => new VideoclipFailed('notFound', 404, `project "${project}" not found`));
  }

  scenes(project: string): Observable<ProjectScenes> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const yaml = this.projects.get(project) as string;
      const doc = (load(yaml) ?? {}) as { scenes?: Record<string, unknown>[]; defaults?: { retouch?: { model_set?: { ideogram?: unknown } } } };
      const scenes: Scene[] = (doc.scenes ?? []).map((x) => ({
        id: String(x['id']),
        prompt: String(x['prompt'] ?? ''),
        ...(x['depends_on'] ? { dependsOn: String(x['depends_on']) } : {}),
        ...(x['retouch'] ? { retouch: String(x['retouch']) } : {}),
        ...(Array.isArray(x['retouch_refs']) && x['retouch_refs'].length ? { retouchRefs: (x['retouch_refs'] as unknown[]).map(String) } : {}),
        ...(x['end_from'] ? { endFrom: String(x['end_from']) } : {}),
      }));
      return of({ yaml, scenes, ...(doc.defaults?.retouch?.model_set?.ideogram === true ? { ideogram: true } : {}) });
    });
  }

  saveScenes(project: string, yaml: string): Observable<void> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const doc = (load(yaml) ?? {}) as { scenes?: Record<string, unknown>[] };
      const list = doc.scenes ?? [];
      const lines: string[] = [];
      list.forEach((x, i) => {
        const name = String(x['id']);
        if (x['depends_on']) {
          const j = list.findIndex((y) => y['id'] === x['depends_on']);
          if (j < 0) lines.push(`config: scene "${name}": depends_on "${String(x['depends_on'])}" is not a scene of the project`);
          else if (j >= i) lines.push(`config: scene "${name}": depends_on "${String(x['depends_on'])}" must be a scene before this one`);
        }
        if (x['end_from']) {
          const target = String(x['end_from']);
          const j = list.findIndex((y) => y['id'] === target);
          if (j < 0) lines.push(`config: scene "${name}": end_from "${target}" is not a scene of the project`);
          else if (j <= i) lines.push(`config: scene "${name}": end_from "${target}" must be a scene after this one`);
          else if (list[j]['depends_on'] || list[j]['clip'] || list[j]['image']) lines.push(`config: scene "${name}": end_from "${target}" must be a scene that draws its own picture`);
          if (x['animate'] === false) lines.push(`config: scene "${name}": end_from needs an animated scene`);
          if (x['depends_on'] || x['end_image'] || x['references']) lines.push(`config: scene "${name}": end_from cannot be combined with depends_on, end_image or references`);
        }
      });
      if (lines.length) return refused(lines.join('\n'));
      this.projects.set(project, yaml);
      return of(undefined);
    });
  }

  estimate(project: string, yaml: string): Observable<Estimate> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const count = ((load(yaml) as { scenes?: unknown[] } | null)?.scenes ?? []).length;
      return of<Estimate>({ seconds: count * 40, source: 'table', cachedPhases: this.rendered.has(project) ? count : 0 });
    });
  }

  startRun(project: string): Observable<string> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const id = `run-${++this.runs}`;
      this.runProject.set(id, project);
      return of(id);
    });
  }

  watchRun(runId: string): Observable<RunProgress> {
    return defer(() => {
      const project = this.runProject.get(runId);
      if (!project) return throwError(() => new VideoclipFailed('notFound', 404, 'run not found'));
      const ids = (((load(this.projects.get(project) ?? '') ?? {}) as { scenes?: { id: string }[] }).scenes ?? []).map((x) => x.id);
      const steps = ids.length * 2 + 1;
      return interval(30).pipe(
        take(steps + 1),
        map((tick): RunProgress => {
          const done = tick >= steps;
          if (done) this.rendered.add(project);
          return {
            id: runId,
            state: done ? 'succeeded' : 'running',
            ...(done ? { artifact: `out/${project}.mp4` } : {}),
            scenes: ids.slice(0, Math.ceil((tick + 1) / 2)).map((id, k) => ({ id, phase: 'animate', done: tick >= (k + 1) * 2 - 1 })),
          };
        }),
        takeWhile((r) => r.state === 'running', true),
      );
    });
  }

  fileUrl(project: string, path: string): string {
    return `about:blank#${project}/${path}`;
  }

  piecesOf(_song: SongRef): Observable<readonly SongPiece[]> {
    return of([{ id: 'demo-piece', title: 'Demo piece' }]);
  }

  useClips(_piece: string, project: string, _replace: boolean): Observable<void> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      return this.rendered.has(project) ? of(undefined) : refused('the clips of some scenes are not made yet: render the project first');
    });
  }

  cacheBytes(project: string): Observable<number | null> {
    return of(this.cache.get(project) ?? null);
  }
}
