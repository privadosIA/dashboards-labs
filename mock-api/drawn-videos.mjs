// The drawn videos, simulated: the looks of the catalog, the pieces made in a look, their film with its steps, the plan and
// the pictures of their scenes. A piece with no look is not ours: those calls go to `previous`.
//
// The film is derived from the clock (`--speed` makes it faster): listening, planning, drawing, done. `MOCK_NO_CHROME=1` is a machine with no browser to draw with.
// A film can be vertical, and another one be made from it (the other format, or an excerpt); `MOCK_NO_VERTICAL=1` is a server that draws only wide.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actsOf, letterProblems, lettersOf, previewSvg, readPlace, readWords, suggestScene, tidy } from './drawn-letters.mjs';
import { clientFilter } from './listing.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => resolve(here, 'assets/drawn', name);
const err = (status, code, message, reason, values) => [status, { error: { code, message, ...(reason ? { reason } : {}), ...(values ? { values } : {}) } }];
const t = (en, es) => ({ en, es });

export const LOOKS = [
  {
    name: 'comic',
    title: t('Comic', 'Cómic'),
    description: t('Brush-inked drawings in flat colours and dots, the line in a caption box and the large word in heavy capitals.', 'Dibujo entintado a pincel con colores planos y trama de puntos, el verso en una cartela y la palabra grande en mayúsculas.'),
    seconds_per_second: 5,
    total_seconds_per_second: 7.1,
    vertical_seconds_per_second: 8.4,
    vertical_total_seconds_per_second: 10.5,
    still: '/api/music-motion/looks/comic/still',
  },
  {
    name: 'diagram',
    title: t('Diagram', 'Diagrama'),
    description: t('Thin lines on paper that draw what the song says.', 'Líneas finas sobre papel que dibujan lo que dice la canción.'),
    seconds_per_second: 1.4,
    total_seconds_per_second: 3.8,
    vertical_seconds_per_second: 2.4,
    vertical_total_seconds_per_second: 4.9,
    still: '/api/music-motion/looks/diagram/still',
  },
  {
    name: 'miniature',
    title: t('Miniature', 'Maqueta'),
    description: t('A small world of solid pieces, with a little figure that lives in it.', 'Un mundo pequeño de piezas sólidas, con una figurita que vive en él.'),
    seconds_per_second: 3.1,
    total_seconds_per_second: 5.5,
    vertical_seconds_per_second: 3.7,
    vertical_total_seconds_per_second: 6.2,
    still: '/api/music-motion/looks/miniature/still',
  },
];

const SETS = [['street', 'Street', 'Calle'], ['room', 'Room', 'Habitación'], ['studio', 'Music studio', 'Estudio de música'], ['field', 'Field', 'Campo'], ['beach', 'Beach', 'Playa'], ['snow', 'Snow', 'Nieve'], ['stage', 'Stage', 'Escenario'], ['table', 'Table', 'Mesa']];
const choice = ([name, en, es], extra = {}) => ({ name, title: t(en, es), ...extra });
const OUTDOORS = ['street', 'field', 'beach', 'snow'];
export const VOCABULARY = {
  pieces: [
    choice(['figure', 'Figure', 'Figura'], { sets: SETS.map((s) => s[0]) }),
    choice(['house', 'House', 'Casa'], { sets: ['street', 'field', 'snow', 'table'] }),
    choice(['cloud', 'Cloud', 'Nube'], { sets: OUTDOORS }),
    choice(['clock', 'Clock', 'Reloj'], { sets: ['street', 'room', 'studio', 'table'] }),
    choice(['piano', 'Piano', 'Piano'], { sets: ['room', 'studio', 'stage'] }),
    choice(['window', 'Window', 'Ventana'], { sets: ['room', 'studio'] }),
    choice(['chair', 'Chair', 'Silla'], { sets: ['room', 'studio', 'table', 'field', 'beach'] }),
  // with what each thing can do
  ].map((piece) => (actsOf(piece.name).length ? { ...piece, acts: actsOf(piece.name) } : piece)),
  gestures: [choice(['walk', 'Walks', 'Camina']), choice(['sit', 'Sits down', 'Se sienta'], { sets: ['room', 'studio', 'field', 'beach'] }), choice(['play', 'Plays', 'Toca'], { uses: ['piano'] })],
  shots: [['close', 'Close up', 'Primer plano'], ['travelling', 'Travelling', 'Travelling'], ['low', 'From below', 'Desde abajo'], ['overhead', 'From above', 'Desde arriba']].map((c) => choice(c)),
  // the only one that works in a set
  joins: [choice(['window', 'Through a window', 'Por una ventana'])],
  sets: SETS.map((c) => choice(c)),
  lights: [['day', 'Day', 'Día'], ['night', 'Night', 'Noche'], ['dawn', 'Dawn', 'Amanecer'], ['rain', 'Rain', 'Lluvia']].map((c) => choice(c)),
};

/** The joins of older plans: a stored scene may still say one, with its piece. */
const OLD_JOINS = { portal: 'house', stretch: 'clock' };

const LINES = ['the lights of the city', 'come on one by one', 'I walk without a map', 'your window is still awake', 'the rain keeps the time', 'we were never lost'];
const UNSUNG = ['(spoken) last train', 'la la, again', 'fade with me'];
const SCENE_SECONDS = 9;
/** How long thinking another story takes at speed 1. */
const THINK = 5;
/** What each step takes at speed 1, in seconds. */
const LISTEN = 6;
const PLAN = 6;
const DRAW = 40;


/** The frames a film can have, as `resolution`. */
const RESOLUTIONS = ['1280x720', '1920x1080', '1080x1920', '720x1280'];
const isTall = (rec) => (rec.height ?? 720) > (rec.width ?? 1280);
const SHORTEST = 15;
const LONGEST = 60;
/** How far a bound of an excerpt is moved to cut no line. */
const NEAR = 1.5;

function planOf(rec) {
  const count = Math.max(4, Math.min(30, Math.round(rec.duration / SCENE_SECONDS)));
  const each = rec.duration / count;
  const story = rec.story ?? 0;
  const places = [['verse', 'street', 'night'], ['chorus', 'room', 'dawn'], ['bridge', 'field', 'day']];
  const scenes = Array.from({ length: count }, (_, i) => {
    const [, set, light] = places[(i + story) % places.length];
    const words = LINES[i % LINES.length].split(' ');
    const start = Math.round(i * each * 100) / 100;
    return {
      start,
      end: Math.round((i + 1) * each * 100) / 100,
      section: i % places.length === 1 ? 'chorus' : 'verse',
      lines: [{ words: words.map((text, w) => ({ text, start: start + w * 0.4, end: start + (w + 1) * 0.4 })) }],
      repeats: i < LINES.length ? -1 : i % LINES.length,
      metaphor: words.at(-1),
      objects: ['figure', VOCABULARY.pieces.filter((p) => p.name !== 'figure' && p.sets.includes(set))[i % 2].name],
      shot: VOCABULARY.shots[i % VOCABULARY.shots.length].name,
      join: 'window',
      by: rec.by_person?.includes(i) ? 'person' : 'model',
      does: 'walk',
      set,
      light,
    };
  });
  // the person's scenes over the ones of the story; when they are and what is sung in them stay the song's
  for (const [i, shown] of Object.entries(rec.edits ?? {})) if (scenes[i]) scenes[i] = { ...shown, start: scenes[i].start, end: scenes[i].end, lines: scenes[i].lines, by: 'person' };
  const said = story ? `Someone crosses the city to a lit window, told the ${story + 1}th time.` : 'Someone crosses the city to a lit window.';
  // before the film is asked for there is only the plan of a fixed rule, with no story
  const letter = { ...(rec.letter === false ? { letter: false } : {}), ...(rec.lettering ? { lettering: rec.lettering } : {}) };
  // the film's own copy of each movement of the person that a scene does
  const moves = Object.fromEntries(scenes.filter((s) => rec.moves?.[s.does]).map((s) => [s.does, rec.moves[s.does]]));
  return { version: 1, look: rec.look, thread: 'window', ...(rec.film_started ? { story: said } : {}), scenes, unsung: rec.unsung ? UNSUNG : [], ...(Object.keys(moves).length ? { moves } : {}), ...letter };
}

/** What a scene shows, to tell a changed one from the same one. */
const sorted = (o) => Object.entries(o ?? {}).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b));
const shownBy = (s) => JSON.stringify([s.objects, s.does ?? '', s.shot, s.word ?? '', !!s.pair, s.join, s.set ?? '', s.light ?? '', s.text ?? null, sorted(s.lettering), sorted(s.acts)]);
/** How the letter of the whole film looks. */
const letterOf = (plan) => JSON.stringify([plan.letter !== false, sorted(plan.lettering)]);

/** What a video is drawn from, as saved: to tell that drawing it again would change it. */
const printOf = (rec) => JSON.stringify(planOf(rec));

/** What a plan breaks, as the server says it: empty when it can be drawn. */
export function planProblems(plan, known = () => false) {
  const named = (list) => list.map((c) => c.name);
  return plan.scenes.flatMap((s, i) => {
    const out = [];
    const objects = s.objects ?? [];
    if (objects.length < 1 || objects.length > 6) out.push(`it takes 1 to 6 objects, it has ${objects.length}`);
    for (const o of objects) if (!named(VOCABULARY.pieces).includes(o)) out.push(`"${o}" is not drawn by the ${plan.look} look`);
    if (objects.indexOf('figure') > 0) out.push('the figure is the main object where it is');
    const gesture = VOCABULARY.gestures.find((g) => g.name === s.does);
    if (objects[0] === 'figure' && !known(s.does) && !gesture) out.push(`the figure cannot "${s.does ?? ''}"`);
    if (s.word && !readWords(s).includes(s.word)) out.push(`"${s.word}" is not a word of what is read in it`);
    if (s.set && !named(VOCABULARY.sets).includes(s.set)) out.push(`"${s.set}" is not a set`);
    if (s.light && !named(VOCABULARY.lights).includes(s.light)) out.push(`"${s.light}" is not a light`);
    if (!named(VOCABULARY.shots).includes(s.shot)) out.push(`"${s.shot}" is not a shot`);
    if (i > 0 && s.shot === plan.scenes[i - 1].shot) out.push('its shot is that of the scene before');
    if (s.join !== 'window' && !objects.includes(OLD_JOINS[s.join])) out.push(`the join "${s.join}" cannot be done`);
    return out.map((why) => `scene ${i + 1}: ${why}`);
  }).concat(letterProblems(plan));
}

/** Up to three parts of the song worth an excerpt of about `seconds`, each cut where a scene starts. */
export function excerptsOf(plan, seconds) {
  const bounds = [...plan.scenes.map((s) => s.start), plan.scenes.at(-1).end];
  const duration = bounds.at(-1);
  if (duration < SHORTEST) return [];
  const choruses = plan.scenes.filter((s) => s.section === 'chorus');
  const chorus = (choruses[1] ?? choruses[0])?.start ?? 0;
  const found = [];
  for (const [why, about] of [['chorus', chorus], ['loudest', duration * 0.65], ['start', 0]]) {
    const from = bounds.filter((b) => b <= Math.max(0, Math.min(about, duration - seconds))).at(-1) ?? 0;
    const lasts = bounds.filter((b) => b - from >= SHORTEST && b - from <= LONGEST);
    const to = lasts.sort((a, b) => Math.abs(a - from - seconds) - Math.abs(b - from - seconds))[0];
    if (to === undefined || found.some((e) => Math.min(e.to, to) - Math.max(e.from, from) > (to - from) / 2)) continue;
    const first = plan.scenes.find((s) => s.start >= from)?.lines?.[0]?.words.map((w) => w.text).join(' ');
    found.push({ from, to, why, ...(first ? { first_line: first } : {}) });
  }
  return found;
}

/** Where a bound of an excerpt is cut: at a scene near it, where it was asked when nobody sings there, or the places either side. */
function cutAt(plan, t) {
  const bounds = [...plan.scenes.map((s) => s.start), plan.scenes.at(-1).end];
  const near = bounds.reduce((best, b) => (Math.abs(b - t) < Math.abs(best - t) ? b : best));
  if (Math.abs(near - t) <= NEAR) return { at: near };
  const scene = plan.scenes.find((s) => t > s.start && t < s.end);
  const sung = scene?.lines.some((l) => t > l.words[0].start && t < l.words.at(-1).end);
  return sung ? { before: scene.start, after: scene.end } : { at: t };
}

/** Where the film is now: its step and what is done of it. */
export function filmAt(rec, now, speed) {
  if (!rec.film_started) return undefined;
  const rate = speed * (rec.pace ?? 1);
  const spent = rec.film_spent + (rec.film_running ? ((now - rec.film_running) / 1000) * rate : 0);
  // listening and planning have nothing to count: 0 of 0
  const steps = [['listening', LISTEN, 0], ['planning', PLAN, 0], ['drawing', DRAW, 100]];
  const base = { started_at: new Date(rec.film_started).toISOString(), notes: rec.notes ?? [], ...(rec.coded_notes ? { coded_notes: rec.coded_notes } : {}) };
  const ended = (step, more) => ({ ...base, step, done: 0, total: 0, finished_at: base.started_at, ...more });
  let left = spent;
  for (const [step, seconds, total] of steps) {
    if (rec.fails_at === step) return ended('failed', { error: 'the browser closed while drawing' });
    if (left < seconds) {
      const done = Math.floor((left / seconds) * total);
      if (!rec.film_running) return { ...base, step: 'cancelled', done, total, finished_at: new Date(now).toISOString() };
      const rest = steps.slice(steps.findIndex(([name]) => name === step) + 1).reduce((sum, [, s]) => sum + s, seconds - left);
      return { ...base, step, done, total, step_started_at: new Date(now - (left / rate) * 1000).toISOString(), seconds_left: Math.ceil(rest / rate) };
    }
    left -= seconds;
  }
  return ended('done');
}

export function drawnVideoHandlers({ db, save, ts, speed = 1, previous = {} }) {
  const seed = (id, look, title, extra) => {
    const source = { project: 'demo-musica', track_id: 'track-1', variant: 0 };
    return { id, look, title, source, duration: 136, created: Date.now() - 86_400_000, film_spent: 0, film_started: Date.now(), film_running: Date.now(), by_person: [], client: 'dashboard-full', unsung: false, lettering: { big: 'behind' }, ...extra };
  };
  const finished = 10_000;
  /** The song as the library has it, wherever it comes from. */
  const songOf = (project, trackId, variant) => {
    const all = previous['GET /api/library/songs']?.({ query: new URLSearchParams(), page: (list) => [200, list] })?.[1] ?? [];
    return all.find((s) => s.project === project && s.track_id === trackId && s.variant === variant);
  };
  db.drawn ??= {
    'api-mm-drawn-miniature': seed('api-mm-drawn-miniature', 'miniature', 'City lights', { film_spent: finished, unsung: true, by_person: [2], created: Date.now() - 3 * 86_400_000 }),
    'api-mm-drawn-diagram': seed('api-mm-drawn-diagram', 'diagram', 'Paper boats', { film_spent: finished, duration: 92, created: Date.now() - 2 * 86_400_000 }),
    // slow enough to be seen advancing
    'api-mm-drawn-making': seed('api-mm-drawn-making', 'miniature', 'Night bus', { pace: 0.2, created: Date.now() - 60_000 }),
    'api-mm-drawn-failed': seed('api-mm-drawn-failed', 'diagram', 'Low tide', { fails_at: 'drawing', film_spent: finished, created: Date.now() - 4 * 86_400_000 }),
    // a version of each kind: the whole film in vertical, an excerpt of it, and an excerpt of a film that was deleted
    'api-mm-drawn-vertical': seed('api-mm-drawn-vertical', 'miniature', 'City lights', { film_spent: finished, width: 1080, height: 1920, version_of: { id: 'api-mm-drawn-miniature' }, created: Date.now() - 2.5 * 86_400_000 }),
    'api-mm-drawn-excerpt': seed('api-mm-drawn-excerpt', 'miniature', 'City lights', { film_spent: finished, width: 1080, height: 1920, duration: 27.2, version_of: { id: 'api-mm-drawn-miniature', from: 9.07, to: 36.27 }, excerpt: { from: 9.07, to: 36.27 }, created: Date.now() - 2.4 * 86_400_000 }),
    'api-mm-drawn-orphan': seed('api-mm-drawn-orphan', 'comic', 'Old tape', { film_spent: finished, duration: 30, version_of: { id: 'api-mm-drawn-gone', from: 40, to: 70 }, excerpt: { from: 40, to: 70 }, created: Date.now() - 5 * 86_400_000 }),
  };
  for (const rec of Object.values(db.drawn)) if (filmAt(rec, Date.now(), speed)?.step === 'done') rec.drawn_from ??= printOf(rec);
  const own = (id) => (Object.hasOwn(db.drawn, id) ? db.drawn[id] : undefined);
  const film = (rec) => {
    const f = filmAt(rec, Date.now(), speed);
    // the scenes that changed are in the video once the drawing ends
    if (f?.step === 'done' && rec.redrawing) {
      delete rec.redrawing;
      delete rec.redo;
      save();
    }
    return f;
  };
  /** A story asked for is there once the model has had its time. */
  const thought = (rec) => {
    if (!rec.thinking || Date.now() < rec.thinking.until) return !!rec.thinking;
    const { all } = rec.thinking;
    delete rec.thinking;
    if (all) delete rec.edits;
    if (all) rec.by_person = [];
    rec.story = (rec.story ?? 0) + 1;
    rec.redo = planOf(rec).scenes.map((s, i) => (s.by === 'person' ? null : i)).filter((i) => i !== null);
    save();
    return false;
  };
  const planAnswer = (rec) => {
    const planning = thought(rec);
    return { film_plan: planOf(rec), ...(planning ? { planning: true } : {}) };
  };
  const isBeingMade = (rec) => ['listening', 'planning', 'drawing'].includes(film(rec)?.step);
  /** The plan a screen sends over the one there is: when the scenes are and what is sung in them stay the song's. */
  const taken = (rec, body) => {
    const plan = planOf(rec);
    if (body?.scenes?.length !== plan.scenes.length) return { refused: err(422, 'validation_failed', `the film has ${plan.scenes.length} scenes, as the song is cut: the plan sent has ${body?.scenes?.length ?? 0}`) };
    const scenes = body.scenes.map((s, i) => ({ ...tidy(s, plan.scenes[i]), start: plan.scenes[i].start, end: plan.scenes[i].end, lines: plan.scenes[i].lines }));
    const next = { ...plan, scenes };
    delete next.letter;
    delete next.lettering;
    if (body.letter === false) next.letter = false;
    if (sorted(body.lettering).length) next.lettering = readPlace(body.lettering);
    const problems = planProblems(next, (does) => !!does && (!!rec.moves?.[does] || (does.startsWith('mine:') && !!db.gestures?.[does.slice(5)])));
    if (problems.length) return { refused: err(422, 'validation_failed', `the plan cannot be drawn: ${problems.join('; ')}`) };
    return { plan, next };
  };
  const picture = (plan, at, tall) => {
    const n = plan.scenes.findIndex((s) => at < s.end);
    return [200, previewSvg(plan, Math.max(0, n), tall), 'image/svg+xml'];
  };
  const videoOf = (rec) => `/api/projects/${rec.id}/artifacts/out/drawn/${rec.look}${isTall(rec) ? '-vertical' : ''}.mp4`;

  const view = (rec, full) => {
    const f = film(rec);
    const state = !f ? 'draft' : f.step === 'done' ? 'done' : f.step === 'failed' ? 'failed' : f.step === 'cancelled' ? 'draft' : 'running';
    const plan = planOf(rec);
    return {
      id: rec.id,
      look: rec.look,
      title: rec.title,
      state,
      progress: f?.step === 'done' ? 100 : 0,
      source: rec.source,
      style: '',
      level: 'simple',
      fps: 30,
      width: rec.width ?? 1280,
      height: rec.height ?? 720,
      ...(rec.version_of ? { version_of: rec.version_of } : {}),
      ...(rec.excerpt ? { excerpt: rec.excerpt } : {}),
      ...(rec.language ? { language: rec.language } : {}),
      client: rec.client,
      adult: false,
      created_at: new Date(rec.created).toISOString(),
      size_bytes: state === 'done' ? 1_400_000 : 0,
      // false without a video
      outdated: state === 'done' && !!rec.drawn_from && rec.drawn_from !== printOf(rec),
      estimate: { seconds: Math.round(rec.duration * 3), estimate: true, corrected: false, factor: 1, frames: Math.round(rec.duration * 30) },
      ...(state === 'done' ? { video: videoOf(rec) } : {}),
      ...(f ? { film: f } : {}),
      ...(rec.prompt ? { prompt: rec.prompt } : {}),
      ...(full ? { script: { version: 1, pieces: plan.scenes.map((s, i) => ({ id: `s${i + 1}`, start: s.start, end: s.end })) } } : {}),
    };
  };

  const busy = (id) => Object.values(db.drawn).find((r) => r.id !== id && r.client !== 'seed' && ['listening', 'planning', 'drawing'].includes(film(r)?.step) && !r.pace);
  const noChrome = () => process.env.MOCK_NO_CHROME === '1';
  const pass = (key, ctx) => previous[key]?.(ctx) ?? err(404, 'not_found', 'not found');
  const mine = (key, handler) => (ctx) => {
    const rec = own(ctx.params.id);
    return rec ? handler(rec, ctx) : pass(key, ctx);
  };

  /** `look` takes the name of a look, or `any`; `none`, the pieces made in no look, is answered by the handlers that hold them. */
  const badLook = (query) => (query.get('look') === 'any' || LOOKS.some((l) => l.name === query.get('look')) ? null : err(400, 'invalid_request', `look: any, none, or one of ${LOOKS.map((l) => l.name).join(', ')}`));
  const filtered = (query) => query.has('look') && query.get('look') !== 'none';

  const list = (query) => {
    const look = query.get('look');
    const states = query.get('state')?.split(',');
    const clients = clientFilter(query);
    const song = ['project', 'track_id', 'variant'].filter((key) => query.has(key));
    return Object.values(db.drawn)
      .filter((r) => look === 'any' || r.look === look)
      .filter((r) => song.every((key) => String(r.source[key]) === query.get(key)))
      .map((r) => view(r))
      .filter((p) => (!states || states.includes(p.state)) && (clients.error || clients.keep(p)))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  };

  return {
    'GET /api/music-motion/catalog': (ctx) => {
      const [status, body] = pass('GET /api/music-motion/catalog', ctx);
      const vertical = process.env.MOCK_NO_VERTICAL === '1' ? [] : ['vertical-films'];
      return [status, { ...body, looks: LOOKS, features: [...(body.features ?? []), 'film-looks', ...vertical] }];
    },
    'GET /api/music-motion/looks/{name}': ({ params }) => {
      const look = LOOKS.find((l) => l.name === params.name);
      return look ? [200, { ...look, ...VOCABULARY, lettering: lettersOf(look.name) }] : err(404, 'not_found', `there is no look "${params.name}"`);
    },
    'GET /api/music-motion/looks/{name}/still': ({ params }) =>
      LOOKS.some((l) => l.name === params.name) ? [200, readFileSync(asset(`${params.name}.jpg`)), 'image/jpeg'] : err(404, 'not_found', 'no such look'),
    'GET /api/music-motion/pieces': (ctx) => {
      if (!filtered(ctx.query)) return pass('GET /api/music-motion/pieces', ctx);
      const clients = clientFilter(ctx.query);
      return badLook(ctx.query) ?? clients.error ?? ctx.page(list(ctx.query), { natural: !ctx.query.has('sort'), search: ['title'] });
    },
    'POST /api/music-motion/pieces': (ctx) => {
      const b = ctx.body ?? {};
      if (!b.look) return pass('POST /api/music-motion/pieces', ctx);
      if (!LOOKS.some((l) => l.name === b.look)) return err(422, 'validation_failed', `look: one of ${LOOKS.map((l) => l.name).join(', ')}`);
      if (!b.project || !b.track_id) return err(422, 'validation_failed', 'say the project and the track of the song');
      if (String(b.prompt ?? '').length > 2000) return err(422, 'validation_failed', 'prompt: at most 2000 characters');
      if (b.resolution && !RESOLUTIONS.includes(b.resolution)) return err(422, 'validation_failed', `resolution: one of ${RESOLUTIONS.join(', ')}`);
      const [width, height] = (b.resolution ?? RESOLUTIONS[0]).split('x').map(Number);
      const song = songOf(b.project, b.track_id, b.variant ?? 0);
      const id = `api-mm-${randomBytes(6).toString('hex')}`;
      db.drawn[id] = {
        id,
        look: b.look,
        title: song?.title ?? b.track_id,
        source: { project: b.project, track_id: b.track_id, variant: b.variant ?? 0 },
        duration: song?.audio_seconds ?? 136,
        width,
        height,
        created: Date.parse(ts()) || Date.now(),
        film_spent: 0,
        by_person: [],
        client: b.client ?? 'unknown',
        unsung: true,
        // a new film writes its large word behind the figure
        lettering: { big: 'behind' },
        ...(b.prompt ? { prompt: b.prompt } : {}),
      };
      save();
      return [201, view(db.drawn[id], true)];
    },
    'GET /api/music-motion/pieces/{id}': mine('GET /api/music-motion/pieces/{id}', (rec) => [200, view(rec, true)]),
    'DELETE /api/music-motion/pieces/{id}': mine('DELETE /api/music-motion/pieces/{id}', (rec) => {
      if (view(rec).state === 'running') return err(409, 'conflict', `"${rec.title}" is being made: stop it first`);
      delete db.drawn[rec.id];
      save();
      return [204];
    }),
    'POST /api/music-motion/pieces/{id}/film': mine('', (rec) => {
      if (noChrome()) return err(503, 'unavailable', 'there is no Chrome or Chromium to draw with');
      const other = busy(rec.id);
      if (other) return err(409, 'conflict', `"${other.title}" is being made`);
      const step = film(rec)?.step;
      if (step === 'done' && rec.redo?.length) {
        // what did not change is not drawn again: the less changed, the less is left
        rec.film_spent = LISTEN + PLAN + DRAW * (1 - Math.min(1, (3 * rec.redo.length) / planOf(rec).scenes.length));
        rec.film_started = rec.film_running = Date.now();
        rec.redrawing = true;
        rec.drawn_from = printOf(rec);
        save();
      } else if (!['done', 'listening', 'planning', 'drawing'].includes(step)) {
        if (rec.redo?.length) rec.redrawing = true;
        // what was done stays: it goes on from there
        rec.film_started ??= Date.now();
        rec.film_running = Date.now();
        delete rec.fails_at;
        if (rec.film_spent >= 10_000) rec.film_spent = LISTEN + PLAN;
        rec.drawn_from = printOf(rec);
        save();
      }
      return [202, view(rec, true)];
    }),
    'POST /api/music-motion/pieces/{id}/transcribe': mine('POST /api/music-motion/pieces/{id}/transcribe', (rec, { body }) => {
      const language = body?.language ?? '';
      if (language && !/^[a-z]{2,3}$/.test(language)) return [422, { error: { code: 'unprocessable', reason: 'language_format', message: 'language must be two or three lowercase letters' } }];
      if (view(rec).state === 'running') return [409, { error: { code: 'conflict', reason: 'film_busy', message: `"${rec.title}" is being made` } }];
      if (language) rec.language = language;
      // heard in the language said: the doubt is gone
      rec.coded_notes = rec.coded_notes?.filter((n) => n.code !== 'language_unsure');
      save();
      return [200, view(rec, true)];
    }),
    'DELETE /api/music-motion/pieces/{id}/film': mine('', (rec) => {
      if (rec.film_running) rec.film_spent += ((Date.now() - rec.film_running) / 1000) * speed * (rec.pace ?? 1);
      delete rec.film_running;
      save();
      return [202, view(rec, true)];
    }),
    'GET /api/music-motion/pieces/{id}/film-plan': mine('GET /api/music-motion/pieces/{id}/film-plan', (rec) => [200, planAnswer(rec)]),
    'PUT /api/music-motion/pieces/{id}/film-plan': mine('PUT /api/music-motion/pieces/{id}/film-plan', (rec, { body }) => {
      if (isBeingMade(rec) || thought(rec)) return err(409, 'conflict', `"${rec.title}" is being made: stop it first`);
      const { refused, plan, next } = taken(rec, body);
      if (refused) return refused;
      let changed = next.scenes.map((s, i) => i).filter((i) => shownBy(next.scenes[i]) !== shownBy(plan.scenes[i]));
      for (const i of changed) rec.edits = { ...rec.edits, [i]: next.scenes[i] };
      // the piece keeps its own copy: deleting or renaming the movement changes no film
      for (const { does } of next.scenes) {
        const mine = does?.startsWith('mine:') ? db.gestures?.[does.slice(5)] : null;
        if (mine) rec.moves = { ...rec.moves, [does]: rec.moves?.[does] ?? { title: mine.title, yaw: 0, data: 'AAAA' } };
      }
      // what is chosen of the letter of the whole film is drawn in every scene
      if (letterOf(next) !== letterOf(plan)) {
        rec.letter = next.letter !== false;
        rec.lettering = next.lettering;
        changed = next.scenes.map((s, i) => i);
      }
      rec.redo = [...new Set([...(rec.redo ?? []), ...changed])];
      save();
      return [200, planAnswer(rec)];
    }),
    'POST /api/music-motion/pieces/{id}/film-plan/preview': mine('', (rec, { body }) => {
      if (noChrome()) return err(503, 'unavailable', 'there is no Chrome or Chromium to draw with');
      const given = body?.plan ? taken(rec, body.plan) : { next: planOf(rec) };
      if (given.refused) return given.refused;
      const at = Number(body?.t);
      if (!Number.isFinite(at) || at < 0 || at >= given.next.scenes.at(-1).end) return err(422, 'validation_failed', 't: a second of the film');
      return picture(given.next, at, isTall(rec));
    }),
    // a scene told in the person's words, counted from 1; nothing is saved
    'POST /api/music-motion/pieces/{id}/film-plan/scenes/{n}/suggest': mine('', (rec, { params, body }) => {
      if (process.env.MOCK_NO_ASSISTANT === '1') return err(503, 'unavailable', 'there is no assistant');
      const scene = planOf(rec).scenes[Number(params.n) - 1];
      if (!scene) return err(404, 'not_found', 'no such scene');
      const say = String(body?.say ?? '').trim();
      if (!say || say.length > 400) return err(422, 'validation_failed', 'say: 1 to 400 characters');
      return [200, suggestScene(scene, say)];
    }),
    'POST /api/music-motion/pieces/{id}/film-plan': mine('POST /api/music-motion/pieces/{id}/film-plan', (rec, { body }) => {
      if (isBeingMade(rec) || thought(rec)) return err(409, 'conflict', `"${rec.title}" is being made: stop it first`);
      rec.thinking = { until: Date.now() + (THINK * 1000) / speed, all: !!body?.all };
      save();
      return [202, planAnswer(rec)];
    }),
    'GET /api/music-motion/pieces/{id}/excerpts': mine('', (rec, { query }) => {
      const seconds = query.has('seconds') ? Number(query.get('seconds')) : 30;
      if (!(seconds >= SHORTEST && seconds <= LONGEST)) return err(422, 'validation_failed', `an excerpt lasts from ${SHORTEST} to ${LONGEST} seconds`, 'excerpt_length', { min: SHORTEST, max: LONGEST });
      return [200, { excerpts: excerptsOf(planOf(rec), seconds), words_estimated: !!rec.estimated }];
    }),
    // the film made again from its plan, drawn at once: nothing is listened to again and no model is asked
    'POST /api/music-motion/pieces/{id}/version': mine('', (rec, { body }) => {
      if (!body || typeof body !== 'object') return err(400, 'invalid_request', 'invalid JSON body');
      const { format, from, to } = body;
      const excerpt = from !== undefined || to !== undefined;
      const tall = format === 'vertical';
      if (format !== 'vertical' && format !== 'horizontal') return err(422, 'validation_failed', `format must be "vertical" or "horizontal"`, 'version_format');
      if (excerpt && (from === undefined || to === undefined)) return err(422, 'validation_failed', 'from and to go together', 'version_bounds');
      if (!excerpt && isTall(rec) === tall) return err(422, 'validation_failed', `the film is ${format} already`, 'version_same_format');
      if (thought(rec)) return err(409, 'conflict', 'the plan of the film is being written: wait for it', 'film_planning');
      if (!rec.film_started) return err(409, 'conflict', 'the film is not planned yet: ask for the film first', 'film_not_planned');
      if (noChrome()) return err(503, 'unavailable', 'there is no Chrome or Chromium to draw with');
      if (rec.song_missing) return err(409, 'conflict', 'the piece no longer has its song', 'piece_song_missing');
      const plan = planOf(rec);
      let part = null;
      if (excerpt) {
        const duration = plan.scenes.at(-1).end;
        if (!(from >= 0 && from < to && to <= duration)) return err(422, 'validation_failed', 'the excerpt is not inside the song', 'excerpt_out_of_song', { from, to, duration });
        if (to - from < SHORTEST || to - from > LONGEST) return err(422, 'validation_failed', `an excerpt lasts from ${SHORTEST} to ${LONGEST} seconds`, 'excerpt_length', { min: SHORTEST, max: LONGEST, seconds: to - from });
        const [start, end] = [cutAt(plan, from), cutAt(plan, to)];
        const places = {
          ...(start.at === undefined ? { from_before: start.before, from_after: start.after } : {}),
          ...(end.at === undefined ? { to_before: end.before, to_after: end.after } : {}),
        };
        if (Object.keys(places).length) return err(422, 'validation_failed', 'no place to cut is near what was asked without cutting a line', 'excerpt_no_place', places);
        part = { from: start.at, to: end.at };
      }
      const size = isTall(rec) === tall ? [rec.width ?? 1280, rec.height ?? 720] : tall ? [1080, 1920] : rec.height >= 1920 ? [1920, 1080] : [1280, 720];
      const moved = part && (Math.abs(part.from - from) > 0.05 || Math.abs(part.to - to) > 0.05);
      // which part of the whole song: counted from its start, also for a part of a part, and kept by whatever is made again from one
      const whole = rec.excerpt?.from ?? 0;
      const excerptOf = part ? { from: Math.round((whole + part.from) * 100) / 100, to: Math.round((whole + part.to) * 100) / 100 } : rec.excerpt;
      const note = moved && { code: 'excerpt_moved', values: { from: part.from, to: part.to, asked_from: from, asked_to: to }, text: `the excerpt is cut from ${part.from} s to ${part.to} s, where the song allows` };
      const id = `api-mm-${randomBytes(6).toString('hex')}`;
      const made = {
        id,
        look: rec.look,
        title: rec.title,
        source: rec.source,
        duration: part ? Math.round((part.to - part.from) * 100) / 100 : rec.duration,
        width: size[0],
        height: size[1],
        version_of: { id: rec.id, ...part },
        ...(excerptOf ? { excerpt: excerptOf } : {}),
        created: Date.now(),
        // nothing to listen to nor to think: it starts drawing
        film_spent: LISTEN + PLAN,
        film_started: Date.now(),
        film_running: Date.now(),
        by_person: part ? [] : [...rec.by_person],
        client: rec.client,
        unsung: false,
        lettering: rec.lettering,
        ...(rec.letter === false ? { letter: false } : {}),
        ...(!part && rec.edits ? { edits: structuredClone(rec.edits) } : {}),
        ...(rec.moves ? { moves: rec.moves } : {}),
        ...(note ? { notes: [note.text], coded_notes: [note] } : {}),
      };
      made.drawn_from = printOf(made);
      db.drawn[id] = made;
      save();
      return [202, view(made, true)];
    }),
    'GET /api/music-motion/pieces/{id}/frame': mine('GET /api/music-motion/pieces/{id}/frame', (rec, { query }) => {
      if (noChrome()) return err(503, 'unavailable', 'there is no Chrome or Chromium to draw with');
      const at = Number(query.get('t'));
      if (!Number.isFinite(at) || at < 0 || at > rec.duration) return err(422, 'validation_failed', 't: a second of the piece');
      const plan = planOf(rec);
      const n = Math.max(0, plan.scenes.findIndex((s) => at < s.end));
      // a scene the person changed, or a letter chosen, is drawn with what was saved
      if (isTall(rec) || rec.edits?.[n] || rec.letter !== undefined) return picture(plan, at, isTall(rec));
      return [200, readFileSync(asset(`${rec.look}-${n % 4}.png`)), 'image/png'];
    }),
    'GET /api/environment': (ctx) => {
      const [status, body] = pass('GET /api/environment', ctx);
      // `MOCK_CHROME=broken`: on the disk and it does not start (a library is missing), which is not «missing»
      const chrome = process.env.MOCK_CHROME === 'broken'
        ? { name: 'chrome', required: false, present: false, broken: true, path: '/usr/bin/chromium', problem: 'chromium: error while loading shared libraries: libnss3.so: cannot open shared object file', libs: ['libnss3.so'], packages: ['libnss3'], install_command: 'sudo apt install libnss3' }
        : noChrome() ? { name: 'chrome', required: false, present: false, fix: 'install Chrome or Chromium' } : { name: 'chrome', required: false, present: true, path: '/usr/bin/chromium' };
      return [status, { ...body, binaries: [...body.binaries.filter((x) => x.name !== 'chrome'), chrome] }];
    },
  };
}

/** The sample video of a drawn video, when the address is one. */
export function drawnArtifact(pathname) {
  const file = /^\/api\/projects\/[^/]+\/artifacts\/out\/drawn\/((?:comic|diagram|miniature)(?:-vertical)?\.mp4)$/.exec(pathname)?.[1];
  return file ? readFileSync(asset(file)) : null;
}
