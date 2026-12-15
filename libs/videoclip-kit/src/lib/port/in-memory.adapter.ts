import { dump, load } from 'js-yaml';
import { Observable, defer, interval, map, of, take, takeWhile, throwError } from 'rxjs';

import { textsFor } from '../core/texts';
import type { SongRef } from '../song/song-ref';
import type { SongVideoclip, WriterOption, AnimationEngine, Gpu, GpuPlan, GpuPlanChoice, SongProject, LyricsResult, LyricsFrom, PieceLyrics, VideoclipCounts, VideoclipsPage, VideoclipsQuery, CacheFreed, CacheFreedAll, CastMember, CastModel, Chop, ChopEdit, ChopLineEdit, ChopOptions, ChopPiece, HearOptions, HeardWords, PieceAudio, Clip, Direction, DrawOptions, Estimate, ImageModel, PiecePrompts, PlannedPiece, ProjectChoices, ProjectPlan, ProjectScenes, RunProgress, Scene, Shot, SongPiece, Treatment } from './model';
import { applyChopEdit } from './chop-edit';
import { applyLineEdit } from './chop-lines';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type VideoclipPort, type Writer } from './port';

const FPS = 25;
const CLIP_SECONDS = 2;
const CHAIN_CLIPS = 4;
const SONG_SECONDS = 48;
const SILENT_TAIL = 3.2;
const round = (n: number): number => Math.round(n * 100) / 100;

/** A WAV of a quiet 220 Hz tone (8 kHz, mono, 16 bit) as a `data:` address, as long as `seconds`. */
export function tone(seconds: number): string {
  const rate = 8000;
  const samples = Math.round(seconds * rate);
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string): void => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) view.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * 2400), true);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:audio/wav;base64,${btoa(binary)}`;
}
const refused = (message: string): Observable<never> => throwError(() => new VideoclipFailed('refused', 422, message));

interface State {
  /** The words of the song were heard again: until then every fourth piece of a chop is badged as not sung as written, to walk the way out of it. */
  heard: boolean;
  chop: Chop | null;
  treatment: Treatment | null;
  prompts: PiecePrompts[];
  versions: Record<string, number>;
}

/** The videoclip kept in memory, for a dashboard with no server: a song of 48 s with a silent end, a director that writes fixed texts, pictures that are placeholders. */
/** What the in-memory mode offers to draw with: the best one first, one that is not installed and one that is not for adults. */
const IN_MEMORY_MODELS: CastModel[] = [
  { id: 'ideogram-4.6-q4', name: 'Ideogram 4.6 Q4', available: true, noAdult: true },
  { id: 'flux-kontext-q4', name: 'FLUX.1 Kontext Q4', available: true, noAdult: false },
  { id: 'qwen-image-edit-q4', name: 'Qwen-Image-Edit Q4', available: false, reason: 'the model is not installed', noAdult: false },
];

/** The installed models that draw, as a dry run says them: the first fits and is the default, the second does not fit the card. */
const IMAGE_MODELS: readonly ImageModel[] = [
  { id: 'krea-2-turbo', name: 'Krea 2 turbo', description: 'A fast model that draws in few steps.', current: false, isDefault: true, fits: true, steps: 8, secondsPerPicture: 7, measured: true, vramMb: 7400, minRamGb: 16, license: 'Apache-2.0', commercial: 'yes' },
  { id: 'flux-dev-q8', name: 'FLUX.1 dev Q8', current: false, isDefault: false, fits: false, reason: 'needs 14 GB of video memory and the card has 8', steps: 28, secondsPerPicture: 41, measured: false, vramMb: 14000, license: 'FLUX.1 dev', commercial: 'conditions', commercialNote: 'The licence of FLUX.1 dev limits commercial use.' },
];

export class InMemoryVideoclip implements VideoclipPort {
  private readonly states = new Map<string, State>();
  private cache = new Map<string, number>();
  private readonly projects = new Map<string, string>();
  private readonly rendered = new Set<string>();
  /** The song each project was made from. */
  private readonly madeFrom = new Map<string, SongRef>();
  private runs = 0;
  private readonly runProject = new Map<string, string>();

  private state(song: SongRef): State {
    const key = `${song.project}/${song.track}/${song.variant}`;
    let s = this.states.get(key);
    if (!s) this.states.set(key, (s = { heard: false, chop: null, treatment: null, prompts: [], versions: {} }));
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
      const s = this.state(song);
      const pieces: ChopPiece[] = Array.from({ length: count }, (_, i) => {
        const start = round(i * len);
        const end = round(i === count - 1 ? lengthCut : (i + 1) * len);
        const frames = Math.round((end - start) * fps);
        const badged = !s.heard && count >= 4 && i % 4 === 3;
        return { n: i + 1, start, end, seconds: round(frames / fps), frames, section: i < count / 2 ? 'verse' : 'chorus', outro: false, doubtful: badged, lines: [{ text: `Line ${i + 1} of the song`, start, end: round(end - 0.4), heard: badged ? 'doubtful' : 'yes' }] };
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
        wordsPiece: 'memory-piece',
        cutBy: 'song_map',
        options: {
          way: o.way ?? 'auto',
          ...((o.way ?? 'auto') === 'auto' ? { minSeconds: min, maxSeconds: max } : {}),
          ...(o.way === 'fixed' && o.everySeconds !== undefined ? { everySeconds: o.everySeconds } : {}),
          size: o.size ?? '1280x720',
          fps,
          audio: o.audio ?? 'aac',
          tail,
        },
      };
      s.chop = chop;
      s.prompts = [];
      return of(chop);
    });
  }

  hearWords(song: SongRef, o: HearOptions = {}): Observable<HeardWords> {
    return defer(() => {
      const s = this.state(song);
      if (!s.chop) return throwError(() => new VideoclipFailed('notFound', 0, 'no piece of this song'));
      s.heard = true;
      return of<HeardWords>({ piece: 'memory-piece', source: o.separate === false ? 'heard' : 'heard-voice' });
    });
  }

  editChop(song: SongRef, edit: ChopEdit): Observable<Chop> {
    return defer(() => {
      const s = this.state(song);
      if (!s.chop) return throwError(() => new VideoclipFailed('notFound', 404, 'the song has not been chopped'));
      const before = s.chop;
      let after: Chop;
      try {
        after = applyChopEdit(before, edit);
      } catch (e) {
        return throwError(() => e);
      }
      // The prompts of the pieces whose limits did not change are kept (numbered again); the others are written again by whoever asks.
      s.prompts = s.prompts.flatMap((p) => {
        const was = before.pieces.find((q) => q.n === p.n);
        const now = was && after.pieces.find((q) => q.start === was.start && q.end === was.end);
        return now ? [{ ...p, n: now.n }] : [];
      });
      s.chop = after;
      return of(after);
    });
  }

  editLines(song: SongRef, edit: ChopLineEdit): Observable<Chop> {
    return defer(() => {
      const s = this.state(song);
      if (!s.chop) return throwError(() => new VideoclipFailed('notFound', 404, 'the song has not been chopped'));
      try {
        s.chop = applyLineEdit(s.chop, edit);
      } catch (e) {
        return throwError(() => e);
      }
      return of(s.chop);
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
      // An idea that carries the sentence "no people" (in either language) is followed: nobody is listed, as a director that follows it would.
      const noPeople = [textsFor('en'), textsFor('es')].some((t) => idea.includes(t.treatment.noCastGuard));
      s.treatment = {
        logline: idea.trim() ? `A video that follows your idea: ${idea.trim()}` : 'A lonely runner crosses a city in the rain.',
        look: { palette: 'electric blue, neon pink, silver', lens: '35 mm anamorphic', era: '1980s retro future', grain: 'film grain' },
        arc: 'Verses: alone in the rain. Choruses: the crowd of lights joins.',
        cast: noPeople
          ? []
          : [
              { name: 'Evan', description: 'A tall young man with short dark hair and a silver jacket', singer: true, reference: null, referenceSource: null, referenceModel: null, referencePrompt: null },
              { name: 'Mara', description: 'A woman with a red coat', singer: false, reference: null, referenceSource: null, referenceModel: null, referencePrompt: null },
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
        return { name: m.name, description: m.description, singer: m.singer, reference: kept?.reference ?? null, referenceSource: kept?.referenceSource ?? null, referenceModel: kept?.referenceModel ?? null, referencePrompt: kept?.referencePrompt ?? null };
      });
      const same = cast.length === before.length && cast.every((m, i) => m.name === before[i].name && m.description === before[i].description);
      s.treatment = { ...(s.treatment as Treatment), logline: edit.logline, look: edit.look, arc: edit.arc, cast, approved: edit.approved, by: 'user', castApproved: same && s.treatment?.castApproved === true };
      return of(this.direction(s));
    });
  }

  private member(s: State, name: string): CastMember | null {
    return s.treatment?.cast.find((m) => m.name === name) ?? null;
  }

  private setPicture(song: SongRef, name: string, source: 'generated' | 'own', drawn?: { model: string; prompt: string | null }): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const m = this.member(s, name);
      if (!m || !s.treatment) return throwError(() => new VideoclipFailed('notFound', 404, `the cast has no member "${name}"`));
      const patch = { reference: `cast-${name.toLowerCase()}.png`, referenceSource: source, referenceModel: drawn?.model ?? null, referencePrompt: drawn ? drawn.prompt : m.referencePrompt };
      s.treatment = { ...s.treatment, castApproved: false, cast: s.treatment.cast.map((c) => (c.name === name ? { ...c, ...patch } : c)) };
      s.versions[name] = (s.versions[name] ?? 0) + 1;
      return of(this.direction(s));
    });
  }

  /** Like the server: `prompt` replaces the description and is kept, an absent one starts from the kept one, `''` forgets it; a model that cannot draw now is refused and nothing changes. */
  drawReference(song: SongRef, member: string, options: DrawOptions = {}): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const m = this.member(s, member);
      if (!m) return throwError(() => new VideoclipFailed('notFound', 404, `the cast has no member "${member}"`));
      const prompt = options.prompt === undefined ? m.referencePrompt : options.prompt.trim() || null;
      if (!prompt && !m.description.trim()) return refused('the member has no description and no text to draw from');
      const chosen = options.model ? IN_MEMORY_MODELS.find((c) => c.id === options.model) : IN_MEMORY_MODELS.find((c) => c.available);
      if (!chosen) return refused(`"${options.model}" is not an image model`);
      if (!chosen.available) return refused(`${chosen.name} cannot draw now: ${chosen.reason}`);
      return this.setPicture(song, member, 'generated', { model: chosen.id, prompt });
    });
  }

  castModels(): Observable<CastModel[]> {
    return of(IN_MEMORY_MODELS);
  }

  animationEngines(): Observable<readonly AnimationEngine[]> {
    return of<readonly AnimationEngine[]>([
      { id: 'ltx-2.3', name: 'LTX 2.3', available: true, clipSeconds: 4.1, secondsFrom: 202, secondsTo: 202, audio: true, completed: true },
      { id: 'minimax-h3', name: 'MiniMax H3', available: true, clipSeconds: 4.7, secondsFrom: 131, secondsTo: 347, audio: true, completed: true },
      { id: 'wan', name: 'Wan', available: true, clipSeconds: 6.1, secondsFrom: 69, secondsTo: 2427, audio: false, completed: false },
    ]);
  }

  writers(): Observable<readonly WriterOption[]> {
    return of<readonly WriterOption[]>([
      { provider: 'ollama', name: 'Ollama', model: 'qwen3:8b', remote: false, consented: false, sizeBytes: 5_200_000_000, fits: true, isDefault: true },
      { provider: 'ollama', name: 'Ollama', model: 'qwen3:32b', remote: false, consented: false, sizeBytes: 20_000_000_000, fits: false, slowOnCpu: true, isDefault: false },
      { provider: 'openai-compat', name: 'OpenAI', model: 'gpt-large', remote: true, consented: false, isDefault: false },
    ]);
  }

  uploadReference(song: SongRef, member: string, file: Blob): Observable<Direction> {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return refused('the picture must be a png, jpeg or webp');
    if (file.size > 10 * 1024 * 1024) return throwError(() => new VideoclipFailed('tooBig', 413, 'the picture is over 10 MB'));
    return this.setPicture(song, member, 'own');
  }

  /** A quiet tone as long as the piece (at most ten seconds) stands for its sound: there is no song in memory mode. */
  pieceAudio(_song: SongRef, piece: ChopPiece): PieceAudio | null {
    return { url: tone(Math.min(10, Math.max(0.5, piece.seconds))), standIn: true };
  }

  referenceUrl(song: SongRef, member: string, version: number): string {
    return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200"><rect width="160" height="200" fill="#789"/><text x="80" y="108" text-anchor="middle" font-size="22" fill="#fff">${member} ${version}</text></svg>`)}`;
  }

  referencePicture(song: SongRef, member: string, version: number): Observable<string> {
    return of(this.referenceUrl(song, member, version));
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

  writePromptsOf(song: SongRef, pieces: readonly number[], _writer: Writer): Observable<Direction> {
    return defer(() => {
      const s = this.need(song);
      const t = s.treatment;
      if (!t?.approved) return refused('the treatment is not approved yet: approve it before the prompts are written');
      const chop = s.chop as Chop;
      const bad = pieces.find((n) => !chop.pieces.some((p) => p.n === n));
      if (bad !== undefined) return refused(`piece ${bad} is not a piece of the chop (it has ${chop.pieces.length})`);
      s.prompts = chop.pieces.map((p, i) => {
        const before = s.prompts[i];
        if (before && !pieces.includes(p.n)) return before;
        const m = t.cast[i % 3 === 0 ? 0 : 1] ?? t.cast[0];
        return { ...(before ?? {}), n: p.n, imagePrompt: `${m.name} runs through a neon-lit street again, piece ${p.n}. Style: ${t.look.palette}.`, videoPrompt: `${m.name} moves through the rain, the camera follows in a slow tracking shot.`, camera: before?.camera ?? 'slow tracking shot', cast: before?.cast ?? [m.name], singerOnCamera: before?.singerOnCamera ?? false, continuityNote: before?.continuityNote ?? '', by: 'director' };
      });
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
      if (choices.imageModel) {
        const wanted = IMAGE_MODELS.find((m) => m.id === choices.imageModel);
        if (!wanted) return refused(`image_model "${choices.imageModel}" is not in the catalog of installed models that draw`);
        if (!wanted.fits) return refused(`image_model "${wanted.id}" does not fit this machine: ${wanted.reason ?? ''}`);
      }
      const imageModels = IMAGE_MODELS.map((m) => ({ ...m, current: choices.imageModel ? m.id === choices.imageModel : m.isDefault }));
      const plan: ProjectPlan = { ...(dryRun || !choices.id ? {} : { id: choices.id }), imageModels, yaml: choices.yaml, pieces, warnings: [...restarts, ...(continuity === 'continuous' && engine === 'ideogram' ? ['the chained frames are not refreshed: only Kontext and Qwen-Image-Edit refresh them with the reference'] : []), ...(s.prompts.length ? [] : ['the treatment is not approved: the pieces were made from the fallback'])], shots };
      if (!dryRun) {
        const id = choices.id ?? 'project';
        this.cache.set(id, 480_000_000);
        const retouch = continuity !== 'look' && engine === 'ideogram' ? { retouch: { model_set: { diffusion_model: 'models/ideogram_4.6-Q4_K_M.gguf', ideogram: true, edit: true } } } : {};
        const drawn = imageModels.find((m) => m.current)?.id ?? 'krea-2-turbo';
        const defaults = { model_set: { diffusion_model: `models/${drawn}.safetensors` }, animate: { engine: 'ltx-2.3' }, ...retouch };
        const subtitles = (choices.lyrics ?? 'none') !== 'none' || pieces.some((p) => p.lyrics !== 'none') ? { subtitles: { file: 'lyrics.ass' } } : {};
        this.projects.set(id, dump({ project: id, defaults, ...subtitles, scenes: this.scenesOf(plan, continuity) }));
        this.madeFrom.set(id, song);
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
      const doc = (load(yaml) ?? {}) as {
        scenes?: Record<string, unknown>[];
        defaults?: { model_set?: { diffusion_model?: unknown }; animate?: { engine?: unknown }; retouch?: { model_set?: { ideogram?: unknown; diffusion_model?: unknown } } };
        subtitles?: { file?: unknown };
      };
      const scenes: Scene[] = (doc.scenes ?? []).map((x) => ({
        id: String(x['id']),
        prompt: String(x['prompt'] ?? ''),
        ...(x['depends_on'] ? { dependsOn: String(x['depends_on']) } : {}),
        ...(x['retouch'] ? { retouch: String(x['retouch']) } : {}),
        ...(Array.isArray(x['retouch_refs']) && x['retouch_refs'].length ? { retouchRefs: (x['retouch_refs'] as unknown[]).map(String) } : {}),
        ...(x['end_from'] ? { endFrom: String(x['end_from']) } : {}),
      }));
      const named = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
      const imageModel = named(doc.defaults?.model_set?.diffusion_model);
      const animationEngine = named(doc.defaults?.animate?.engine);
      const retouchModel = named(doc.defaults?.retouch?.model_set?.diffusion_model);
      const animated = (doc.scenes ?? []).filter((x) => x['animate'] === true).length;
      return of({
        yaml,
        scenes,
        ...(imageModel ? { imageModel } : {}),
        ...(animationEngine ? { animationEngine } : {}),
        ...(retouchModel ? { retouchModel } : {}),
        ...(animated > 0 ? { animated } : {}),
        ...(named(doc.subtitles?.file) ? { lyricsIn: true } : {}),
        ...(doc.defaults?.retouch?.model_set?.ideogram === true ? { ideogram: true } : {}),
      });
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

  gpus(): Observable<readonly Gpu[]> {
    return of<readonly Gpu[]>([
      { index: 0, name: 'NVIDIA GeForce RTX 4070', totalVramMb: 12282, freeVramMb: 11640, speedFactor: 1.34 },
      { index: 1, name: 'NVIDIA GeForce RTX 5060 Ti', totalVramMb: 16311, freeVramMb: 15898, speedFactor: 0.96 },
    ]);
  }

  freeAssistantMemory(): Observable<readonly string[]> {
    return of<readonly string[]>(['qwen3:8b']);
  }

  startRun(project: string, _gpu?: string, _plan?: GpuPlanChoice): Observable<string> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const id = `run-${++this.runs}`;
      this.runProject.set(id, project);
      return of(id);
    });
  }

  /** The owner's two cards: with Automatic the 5060 Ti animates and the 4070 draws; a mode asked gives that mode. A project named `busy-card` has its second card held by another run. */
  gpuPlan(project: string, plan: GpuPlanChoice = ''): Observable<GpuPlan | null> {
    return defer(() => {
      if (this.known(project)) return of<GpuPlan | null>(null);
      const busy = project === 'busy-card';
      const mode = plan === '' ? 'phase' : plan;
      const single = mode === 'single' || busy;
      const cardStates = [
        { index: 0, totalVramMb: 12282, freeVramMb: 11640, speedFactor: 1.34, busy: false },
        { index: 1, totalVramMb: 16311, freeVramMb: 15898, speedFactor: 0.96, busy },
      ];
      const cards = single ? ['0'] : ['1', '0'];
      return of<GpuPlan | null>({
        mode: single ? 'single' : mode,
        cards,
        animate: mode === 'phase' && !single ? ['1'] : [],
        reason: busy ? 'Card 1 is held by another run, so this one uses card 0 alone.' : mode === 'phase' ? 'The RAM lets one video at a time run, so the videos go to the fastest card and the other one draws the pictures.' : `You asked for ${mode}.`,
        warnings: mode === 'scene' && !busy ? ['Two videos at once may not fit the RAM: the second card can wait for the first.'] : [],
        gpu: single ? '0' : '1,0',
        cardStates,
      });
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

  addressOf(path: string): string {
    return `about:blank#${path}`;
  }

  piecesOf(song: SongRef): Observable<readonly SongPiece[]> {
    return defer(() => of(this.clipsOf(song).map((p) => ({ id: p.id, title: p.title }))));
  }

  /** The videoclips made from each song in this session (the key is the song), newest first; a song starts with the one demo piece. */
  private readonly videoclipsBySong = new Map<string, SongVideoclip[]>();
  private videoclipSeq = 0;

  private clipsOf(song: SongRef): SongVideoclip[] {
    const key = `${song.project}/${song.track}/${song.variant}`;
    let list = this.videoclipsBySong.get(key);
    if (!list) {
      list = [{ id: 'demo-piece', title: 'Demo piece', state: 'done', progress: 100, createdAt: Date.UTC(2026, 0, 1), video: '/videos/demo-piece.mp4', sizeBytes: 1_200_000 }];
      this.videoclipsBySong.set(key, list);
    }
    return list;
  }

  videoclips(song: SongRef, query: VideoclipsQuery): Observable<VideoclipsPage> {
    return defer(() => {
      const text = (query.q ?? '').trim().toLowerCase();
      const states = query.state ? query.state.split(',') : [];
      const all = this.clipsOf(song)
        .filter((p) => (!text || p.title.toLowerCase().includes(text)) && (states.length === 0 || states.includes(p.state)))
        .sort((a, b) => (query.sort === 'title' ? a.title.localeCompare(b.title) : b.createdAt - a.createdAt));
      return of({ items: all.slice(query.offset, query.offset + query.limit), total: all.length });
    });
  }

  videoclipCounts(song: SongRef, q?: string): Observable<VideoclipCounts> {
    return defer(() => {
      const text = (q ?? '').trim().toLowerCase();
      const mine = this.clipsOf(song).filter((p) => !text || p.title.toLowerCase().includes(text));
      const counts: VideoclipCounts = { draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: mine.length };
      for (const p of mine) counts[p.state] += 1;
      return of(counts);
    });
  }

  makeVideoclip(song: SongRef): Observable<SongVideoclip> {
    return defer(() => {
      const list = this.clipsOf(song);
      const made: SongVideoclip = { id: `piece-${++this.videoclipSeq}`, title: `Piece ${list.length + 1}`, state: 'draft', progress: 0, createdAt: Date.now() };
      list.unshift(made);
      return of(made);
    });
  }

  deleteVideoclip(id: string): Observable<void> {
    return defer(() => {
      for (const list of this.videoclipsBySong.values()) {
        const at = list.findIndex((p) => p.id === id);
        if (at >= 0) list.splice(at, 1);
      }
      return of(undefined);
    });
  }

  deleteChop(song: SongRef): Observable<void> {
    return defer(() => {
      this.states.delete(`${song.project}/${song.track}/${song.variant}`);
      return of(undefined);
    });
  }

  projectsOfSong(song: SongRef): Observable<readonly SongProject[]> {
    return defer(() =>
      of(
        [...this.madeFrom]
          .filter(([id, from]) => this.projects.has(id) && from.project === song.project && from.track === song.track && from.variant === song.variant)
          .map(([id]): SongProject => ({ id, name: id, sceneCount: ((load(this.projects.get(id) as string) as { scenes?: unknown[] } | null)?.scenes ?? []).length, client: 'dashboard-full' })),
      ),
    );
  }

  candidateProjects(): Observable<readonly SongProject[]> {
    return defer(() => of([...this.projects.keys()].filter((id) => !this.madeFrom.has(id)).map((id): SongProject => ({ id, name: id, sceneCount: 0 }))));
  }

  linkProject(project: string, song: SongRef): Observable<void> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      this.madeFrom.set(project, song);
      return of(undefined);
    });
  }

  setLyrics(project: string, lyrics: PieceLyrics, pieces: Readonly<Record<number, PieceLyrics>> = {}, from: LyricsFrom = 'chop'): Observable<LyricsResult> {
    return defer(() => {
      const missing = this.known(project);
      if (missing) return missing;
      const song = this.madeFrom.get(project);
      if (!song) return refused(`the project ${project} does not come from a chop: it has no song_source`);
      // From the chop the song must have it; from the project the pieces are the project's own (here, the chop that made it) and the words heard.
      const chop = this.state(song).chop;
      if (!chop && from === 'chop') return refused('the chop of the song is not there any more (send `project`)');
      if (!chop) return of<LyricsResult>({ lyricsFile: lyrics !== 'none', pieces: [{ n: 1, lyrics }], warnings: [] });
      const bad = Object.keys(pieces).map(Number).find((n) => !chop.pieces.some((p) => p.n === n));
      if (bad !== undefined) return refused(`the chop has no piece ${bad}`);
      const shown = chop.pieces.map((p) => ({ n: p.n, lyrics: pieces[p.n] ?? (p.outro ? 'none' : lyrics) }));
      return of<LyricsResult>({ lyricsFile: shown.some((p) => p.lyrics !== 'none'), pieces: shown, warnings: [] });
    });
  }

  deleteProject(id: string): Observable<void> {
    return defer(() => {
      this.madeFrom.delete(id);
      this.projects.delete(id);
      this.rendered.delete(id);
      return of(undefined);
    });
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
