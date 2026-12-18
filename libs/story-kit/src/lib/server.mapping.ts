import { STORY_STEPS } from './model';
import type {
  Beat,
  CastMember,
  Costume,
  DialogueLine,
  Extra,
  Film,
  FilmShot,
  Gender,
  Plan,
  Score,
  Shot,
  SongOption,
  ShotPrompt,
  Story,
  StoryInput,
  StoryStep,
  StoryVoices,
  VoiceDownload,
  VoiceService,
  WriterOption,
  Treatment,
  VoiceInstall,
  VoiceMember,
  VoiceOption,
  Working,
} from './model';

/** The contract describes most of what a story answers as "an object", so it is read here as loose JSON: a field that is not there gets its default, and none throws. */
type Raw = Record<string, unknown>;

const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const obj = (x: unknown): Raw => (isObject(x) ? x : {});
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');
const num = (x: unknown, otherwise = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : otherwise);
const numOrNull = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const bool = (x: unknown): boolean => x === true;
const strings = (x: unknown): string[] => list(x).filter((s): s is string => typeof s === 'string');
const gender = (x: unknown): Gender => (x === 'female' || x === 'male' ? x : '');

/** What is left of an object once the fields the library reads are taken away: it is sent back as it came, so a field the server adds later is not erased by an edit. */
function rest(raw: Raw, known: readonly string[]): Extra {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) if (!known.includes(k)) out[k] = v;
  return out;
}

/** Leaves out the fields that are empty and that nobody typed (a picture not made yet, an author, a place a costume does not have). What a person edits is always sent, even empty. */
function filled(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== '' && v !== null && v !== undefined) out[k] = v;
  return out;
}

// ---- reading

function toInput(x: unknown): StoryInput | null {
  if (!isObject(x)) return null;
  return { text: str(x['text']), mode: x['mode'] === 'timed' ? 'timed' : 'narrative', seconds: numOrNull(x['seconds']), language: str(x['language']) };
}

const MEMBER_KEYS = ['name', 'description', 'gender', 'reference', 'reference_model', 'reference_source', 'reference_prompt'];
function toMember(x: unknown, genders: Raw): CastMember {
  const r = obj(x);
  const name = str(r['name']);
  return {
    name,
    description: str(r['description']),
    gender: gender(r['gender'] ?? genders[name]),
    reference: str(r['reference']),
    referenceModel: str(r['reference_model']),
    referenceSource: str(r['reference_source']),
    ...(str(r['reference_prompt']) ? { referencePrompt: str(r['reference_prompt']) } : {}),
    extra: rest(r, MEMBER_KEYS),
  };
}

const COSTUME_KEYS = ['member', 'look', 'place', 'from_beat', 'to_beat', 'reference', 'reference_source'];
function toCostume(x: unknown): Costume {
  const r = obj(x);
  return {
    member: str(r['member']),
    look: str(r['look']),
    place: str(r['place']),
    fromBeat: numOrNull(r['from_beat']),
    toBeat: numOrNull(r['to_beat']),
    reference: str(r['reference']),
    referenceSource: str(r['reference_source']),
    extra: rest(r, COSTUME_KEYS),
  };
}

const TREATMENT_KEYS = ['logline', 'look', 'arc', 'cast', 'genders', 'sets', 'costumes', 'by', 'approved', 'cast_approved'];
export function toTreatment(x: unknown): Treatment | null {
  if (!isObject(x)) return null;
  const genders = obj(x['genders']);
  const look: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(x['look']))) if (typeof v === 'string') look[k] = v;
  return {
    logline: str(x['logline']),
    look,
    arc: str(x['arc']),
    cast: list(x['cast']).map((m) => toMember(m, genders)),
    sets: strings(x['sets']),
    costumes: list(x['costumes']).map(toCostume),
    by: str(x['by']),
    approved: bool(x['approved']),
    castApproved: bool(x['cast_approved']),
    extra: rest(x, TREATMENT_KEYS),
  };
}

function toLine(x: unknown): DialogueLine {
  const r = obj(x);
  return { who: str(r['who']), text: str(r['text']) };
}

const BEAT_KEYS = ['action', 'place', 'who', 'lines', 'seconds', 'review'];
export function toBeat(x: unknown): Beat {
  const r = obj(x);
  return {
    action: str(r['action']),
    place: num(r['place']),
    who: strings(r['who']),
    lines: list(r['lines']).map(toLine),
    seconds: numOrNull(r['seconds']),
    review: strings(r['review']),
    extra: rest(r, BEAT_KEYS),
  };
}

function toPlan(x: unknown): Plan | null {
  if (!isObject(x)) return null;
  return { beats: list(x['beats']).map(toBeat), approved: bool(x['approved']), by: str(x['by']), note: str(x['note']) };
}

export function toShot(x: unknown): Shot {
  const r = obj(x);
  return {
    scene: str(r['scene']),
    beat: num(r['beat']),
    part: num(r['part']),
    place: num(r['place']),
    placeName: str(r['place_name']),
    who: strings(r['who']),
    action: str(r['action']),
    lines: list(r['lines']).map(toLine),
    seconds: num(r['seconds']),
  };
}

const PROMPT_KEYS = ['image_prompt', 'video_prompt', 'camera', 'shot_size', 'cast', 'by', 'review', 'continuity_note', 'note'];
function toPrompt(scene: string, x: unknown): ShotPrompt {
  const r = obj(x);
  return {
    scene,
    imagePrompt: str(r['image_prompt']),
    videoPrompt: str(r['video_prompt']),
    camera: str(r['camera']),
    shotSize: str(r['shot_size']),
    cast: strings(r['cast']),
    by: str(r['by']),
    review: strings(r['review']),
    continuityNote: str(r['continuity_note']),
    note: str(r['note']),
    extra: rest(r, PROMPT_KEYS),
  };
}

function toScore(x: unknown): Score | null {
  if (!isObject(x)) return null;
  return {
    generate: bool(x['generate']),
    project: str(x['project']),
    track: str(x['track']),
    variant: numOrNull(x['variant']),
    file: str(x['file']),
    prompt: str(x['prompt']),
    runId: str(x['run_id']),
    left: str(x['left']),
  };
}

function toWorking(x: unknown): Working | null {
  if (!isObject(x)) return null;
  return { task: str(x['task']), done: num(x['done']), of: num(x['of']), seconds: num(x['seconds']) };
}

const step = (x: unknown): StoryStep => ((STORY_STEPS as readonly unknown[]).includes(x) ? (x as StoryStep) : 'story');

/** What every route of the story answers. An answer that holds only `next` is a story too. */
export function toStory(raw: unknown): Story {
  const r = obj(raw);
  const voices: Record<string, { voice: string; speaker: number | null }> = {};
  for (const [name, v] of Object.entries(obj(r['voices']))) voices[name] = { voice: str(obj(v)['voice']), speaker: numOrNull(obj(v)['speaker']) };
  const prompts: Record<string, ShotPrompt> = {};
  for (const [scene, p] of Object.entries(obj(r['prompts']))) prompts[scene] = toPrompt(scene, p);
  return {
    input: toInput(r['input']),
    treatment: toTreatment(r['treatment']),
    plan: toPlan(r['plan']),
    voices,
    prompts,
    missingVoices: list(r['missing_voices']).map((v) => (typeof v === 'string' ? v : str(obj(v)['name']) || str(obj(v)['id']))).filter((n) => n !== ''),
    score: toScore(r['score']),
    shots: list(r['shots']).map(toShot),
    seconds: num(r['seconds']),
    faults: strings(r['faults']),
    warnings: strings(r['warnings']),
    next: step(r['next']),
    working: toWorking(r['working']),
  };
}

function toVoiceOption(x: unknown): VoiceOption {
  const r = obj(x);
  return { voice: str(r['voice']), speaker: numOrNull(r['speaker']), label: str(r['label']), language: str(r['language']), gender: gender(r['gender']), engine: str(r['engine']) };
}

function toVoiceMember(x: unknown): VoiceMember {
  const r = obj(x);
  const v = r['voice'];
  return {
    name: str(r['name']),
    gender: gender(r['gender']),
    speaks: bool(r['speaks']),
    voice: isObject(v) && str(v['voice']) ? { voice: str(v['voice']), speaker: numOrNull(v['speaker']) } : null,
    label: str(r['label']),
    sample: str(r['sample']),
  };
}

function toVoiceInstall(x: unknown): VoiceInstall {
  const r = obj(x);
  return { id: str(r['id']), label: str(r['label']) || str(r['name']), language: str(r['language']), gender: gender(r['gender']), install: str(r['install']) };
}

/** The voices of the cast. The server calls the voices whose card says no gender `unspecified` in its answers and `unspoken` in its description: both are read. */
export function toVoices(raw: unknown): StoryVoices {
  const r = obj(raw);
  const offered = obj(r['offered']);
  return {
    language: str(r['language']),
    members: list(r['members']).map(toVoiceMember),
    offered: {
      female: list(offered['female']).map(toVoiceOption),
      male: list(offered['male']).map(toVoiceOption),
      unspecified: list(offered['unspecified'] ?? offered['unspoken']).map(toVoiceOption),
      chatbox: list(offered['chatbox']).map(toVoiceOption),
    },
    missing: list(r['missing']).map((m) => (typeof m === 'string' ? m : str(obj(m)['name']))).filter((n) => n !== ''),
    install: list(r['install']).map(toVoiceInstall),
    notes: strings(r['notes']),
    faults: strings(r['faults']),
  };
}

function toFilmShot(x: unknown): FilmShot {
  const r = obj(x);
  return { scene: str(r['scene']), beat: num(r['beat']), place: str(r['place']), who: strings(r['who']), start: num(r['start']), end: num(r['end']) };
}

export function toFilm(raw: unknown): Film {
  const r = obj(raw);
  return {
    id: str(r['id']),
    scenes: num(r['scenes']),
    seconds: num(r['seconds']),
    warnings: strings(r['warnings']),
    scoreLeftOut: str(r['score_left_out']),
    score: str(r['score']),
    subtitles: bool(r['subtitles']),
    dryRun: bool(r['dry_run']),
    shots: list(r['shots']).map(toFilmShot),
  };
}

// ---- writing: what is sent back when the person edits

/** The treatment as the server wants it back: what the library read, over what it did not read. */
export function treatmentBody(t: Treatment): Record<string, unknown> {
  const genders: Record<string, string> = {};
  for (const m of t.cast) if (m.gender) genders[m.name] = m.gender;
  return {
    ...t.extra,
    logline: t.logline,
    arc: t.arc,
    ...filled({ by: t.by }),
    look: t.look,
    cast: t.cast.map((m) => ({ ...m.extra, name: m.name, description: m.description, ...filled({ reference: m.reference, reference_model: m.referenceModel, reference_source: m.referenceSource, reference_prompt: m.referencePrompt }) })),
    genders,
    sets: t.sets,
    costumes: t.costumes.map((c) => ({
      ...c.extra,
      member: c.member,
      look: c.look,
      ...filled({ place: c.place, from_beat: c.fromBeat, to_beat: c.toBeat, reference: c.reference, reference_source: c.referenceSource }),
    })),
    approved: t.approved,
    cast_approved: t.castApproved,
  };
}

/** A beat as the server wants it back. Its `review` is the server's, not the person's, so it is not sent. */
export function beatBody(b: Beat): Record<string, unknown> {
  return { ...b.extra, action: b.action, place: b.place, who: b.who, lines: b.lines.map((l) => ({ who: l.who, text: l.text })), ...(b.seconds !== null ? { seconds: b.seconds } : {}) };
}

/** A download as the server answers it (`GET /api/downloads/{id}`, or `POST /api/downloads` as `{download}`): what the install of a voice needs to follow. */
export function toDownload(raw: unknown): VoiceDownload {
  const r = obj(raw);
  const d = isObject(r['download']) ? r['download'] : r;
  const state = str(d['state']);
  return {
    id: str(d['id']),
    state: state === 'queued' || state === 'running' || state === 'succeeded' || state === 'failed' || state === 'cancelled' ? state : 'running',
    name: str(d['name']),
    bytes: num(d['bytes']),
    total: num(d['total']),
    error: str(d['error']),
  };
}

/** The voice service as the library (`GET /api/voices/chatbox`) reports it. */
export function toVoiceService(raw: unknown): VoiceService {
  const r = obj(raw);
  const service = obj(r['service']);
  const container = obj(service['container']);
  return {
    available: bool(service['available']),
    reason: str(service['reason']),
    detail: str(service['detail']),
    running: str(container['state']) === 'running',
    onProcessor: container['gpu'] === -1,
    engines: list(r['engines']).map((e) => ({ name: str(obj(e)['name']), installed: bool(obj(e)['installed']) })),
  };
}

type RawProvider = { id?: string; name?: string; text_model?: string; builtin?: boolean; remote?: boolean; blocked?: boolean };
type RawInstalled = { default?: string; models?: { name?: string; size_bytes?: number; fits?: boolean; slow_on_cpu?: boolean }[] };

/** What can write: each installed model of the built-in provider and the text model of every other provider; a provider the server blocks is left out. */
export function toWriters(providers: unknown, installed: unknown): WriterOption[] {
  const ps = list(obj(providers)['providers']) as RawProvider[];
  const inst = obj(installed) as RawInstalled;
  return ps
    .filter((p) => p.blocked !== true && str(p.id) !== '')
    .flatMap((p): WriterOption[] => {
      const provider = str(p.id);
      const name = str(p.name) || provider;
      if (p.builtin) {
        return list(inst.models).map((m) => {
          const r = obj(m);
          return {
            provider,
            name,
            model: str(r['name']),
            remote: false,
            ...(typeof r['size_bytes'] === 'number' ? { sizeBytes: r['size_bytes'] } : {}),
            ...(typeof r['fits'] === 'boolean' ? { fits: r['fits'] } : {}),
            ...(r['slow_on_cpu'] === true ? { slowOnCpu: true } : {}),
            isDefault: str(r['name']) === str(inst.default),
          };
        }).filter((o) => o.model !== '');
      }
      return str(p.text_model) ? [{ provider, name, model: str(p.text_model), remote: p.remote === true, isDefault: false }] : [];
    });
}

type RawSong = { project?: string; track_id?: string; variant?: number; title?: string; duration?: number; audio_seconds?: number };

/** The songs of the library as options for the score; one with no project or track cannot be named and is left out. */
export function toSongs(raw: unknown): SongOption[] {
  return (Array.isArray(raw) ? (raw as RawSong[]) : [])
    .filter((s) => s && typeof s.project === 'string' && s.project !== '' && typeof s.track_id === 'string' && s.track_id !== '')
    .map((s): SongOption => {
      const seconds = typeof s.duration === 'number' ? s.duration : typeof s.audio_seconds === 'number' ? s.audio_seconds : undefined;
      return { project: str(s.project), track: str(s.track_id), variant: typeof s.variant === 'number' ? s.variant : 0, title: str(s.title) || str(s.track_id), ...(seconds !== undefined ? { seconds } : {}) };
    });
}

/** The id of the run the server started (`{run: {id}}`). */
export function toRunId(raw: unknown): string {
  return str(obj(obj(raw)['run'])['id']);
}
