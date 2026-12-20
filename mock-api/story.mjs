// The story of a video project, simulated as the contract and the server's own samples say (`StoryView`): `GET` and `POST` of
// `/api/projects/{id}/story` and `PUT .../story/treatment`; the voices and the prompts (`story-voices.mjs`); the score (`POST .../story/score`) and the film (`POST .../story/project`, with `dry_run`).
// `MOCK_SCORE=noengine` is a server with no music engine (the score is left out and says why), `MOCK_STORY_LTX=none` one without LTX 2.3 (`speech: "model"` is a `422`). A generated score has a run id that is not a run of the mock.
// The director is a script of the text, deterministic so a test can name what it writes: the cast is the capitalised words that are not a common word (up to three,
// or a narrator), a gender only when the text says it right after the name (`Luna (female)`, `Teo (male)`, `(mujer)`, `(hombre)`), two places, one costume and a look
// and an arc from small tables. `[fallback]` in the text makes it a plainer treatment marked `by: fallback`, as when a model cannot write it.
// Writing takes `MOCK_STORY_MS` ms (1500) over `--speed`, and while it lasts `GET` says `working` and a second `POST` is a `409`. `MOCK_STORY=nomodel` is a server where
// no model can write: `503`. What the mock fixes about the real server (to check against it): giving a story replaces the whole story; a `PUT` of the treatment
// keeps what it does not know; approving needs a logline and an arc and no member without a name.
// The cast and the costumes (as the contract and Veritmo say): a reference picture is drawn (`POST`) or sent (`PUT`) and answers when it is made, taking `MOCK_STORY_DRAW_MS`
// ms (600) over `--speed`; the costumes are made in one call that shows `working` while it lasts, reuse the picture of a costume whose reference and clothes did not change and
// skip the members with no reference (named in `warnings`). A picture is a small portrait whose colours come from its file name, so every member and every drawing looks
// different; the person's own picture is kept as it was sent. `MOCK_CAST_MODELS=none` has no image model (`503`) and `MOCK_STORY_COSTUMES=none` no editing model (`503`).

import { deflateSync, crc32 } from 'node:zlib';
import { IMAGE_MODELS } from './fixtures.mjs';
import { imageModelsOf as ideogramModelsOf } from './ideogram.mjs';
import { MAX_ON_SCREEN, SHOT_SIZES, cutLines, installHints, installedVoices, labelOf, languageOf, lineSeconds, offeredOf, candidatesOf, sceneIdOf, wavOf, writeShotPrompts } from './story-voices.mjs';
import { imageModelsWithLicences } from './licences.mjs';
import { unavailable, cannotSpeak, clonedCandidates, clonedIssue, clonedLabel, isCloned, missingCloned } from './chatbox.mjs';

const err = (status, code, message) => [status, { error: { code, message } }];
const refuse = (message) => err(422, 'validation_failed', message);
const bad = (message) => err(400, 'invalid_request', message);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const STORY_LIMIT = 20000;
export const MIN_SECONDS = 10;
export const MAX_SECONDS = 600;
const NO_MODEL = process.env.MOCK_STORY === 'nomodel';
const WRITE_MS = Number(process.env.MOCK_STORY_MS ?? 1500);
const NO_ENGINE = process.env.MOCK_SCORE === 'noengine';
const NO_LTX = process.env.MOCK_STORY_LTX === 'none';
const DRAW_MS = Number(process.env.MOCK_STORY_DRAW_MS ?? 600);
const NO_DRAW_MODELS = process.env.MOCK_CAST_MODELS === 'none';
const NO_COSTUME_MODEL = process.env.MOCK_STORY_COSTUMES === 'none';
export const MAX_PICTURE = 10 * 1024 * 1024;
const PICTURES = ['image/png', 'image/jpeg', 'image/webp'];
const LANGUAGE = /^[a-z]{2,3}([_-][A-Za-z]{2,4})?$/;

/** Words that start a sentence and are not a name, in the two languages the dashboards have. */
const COMMON = new Set(
  'the a an it he she they we i you in on at when then and but one this that there his her their its as after before with without from for to of is was el la los las un una unos unas ella ellos ellas él y e en cuando luego pero esta este esto eso esa ese pues como después antes con sin de del por para se su sus al lo le les nos yo tú'.split(' '),
);

const TEXTS = {
  en: { places: ['a place at the start of the story', 'a place at the end of the story'], person: 'a character of the story', narrator: 'Narrator', look: 'a coat for the story', arc: 'From the first scene to the last.', plain: 'One scene after another.' },
  es: { places: ['un lugar al principio de la historia', 'un lugar al final de la historia'], person: 'un personaje de la historia', narrator: 'Narrador', look: 'un abrigo para la historia', arc: 'De la primera escena a la última.', plain: 'Una escena tras otra.' },
};
const LOOKS = [
  { palette: 'warm greys', lens: '35 mm', era: 'today', grain: 'film grain' },
  { palette: 'deep blues', lens: '50 mm', era: 'the nineties', grain: 'fine grain' },
  { palette: 'faded greens', lens: '28 mm', era: 'the seventies', grain: 'heavy grain' },
];
const GENDERS = { female: /^\s*\((female|mujer|f)\)/i, male: /^\s*\((male|hombre|m)\)/i };

const textsOf = (language) => TEXTS[String(language).slice(0, 2).toLowerCase()] ?? TEXTS.en;

/** The characters a text names, up to three, each with the gender the text says right after the name. */
export function castOf(text) {
  const found = [];
  const re = /\p{Lu}[\p{L}]{2,}/gu;
  for (let m = re.exec(text); m && found.length < 3; m = re.exec(text)) {
    const name = m[0];
    if (COMMON.has(name.toLowerCase()) || found.some((f) => f.name === name)) continue;
    const after = text.slice(m.index + name.length);
    found.push({ name, gender: Object.entries(GENDERS).find(([, rx]) => rx.test(after))?.[0] ?? '' });
  }
  return found;
}

/** What the director writes from the story: the whole treatment, unapproved. */
export function writeTreatment(input, text) {
  const t = textsOf(input.language);
  const fallback = text.includes('[fallback]');
  const first = (text.replace('[fallback]', '').split(/(?<=[.!?])\s+/)[0] ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const cast = castOf(text);
  const members = (cast.length ? cast : [{ name: t.narrator, gender: '' }]).map((c) => ({ name: c.name, description: t.person }));
  const genders = Object.fromEntries(cast.filter((c) => c.gender).map((c) => [c.name, c.gender]));
  return {
    approved: false,
    arc: fallback ? t.plain : t.arc,
    by: fallback ? 'fallback' : 'director',
    cast: members,
    costumes: fallback ? [] : [{ member: members[0].name, look: t.look, place: t.places[1] }],
    genders,
    logline: first || t.plain,
    look: fallback ? { palette: 'neutral', lens: '35 mm', era: 'today', grain: 'none' } : LOOKS[text.length % LOOKS.length],
    sets: t.places,
  };
}

export const MAX_LINE = 220;
export const MAX_WHO = 4;
const LINE_SECONDS = 3;
const SILENT_SECONDS = 4;
const MIN_LAST = 2;
const MAX_LAST = 120;

const BEAT_TEXTS = {
  en: { lines: ['Look at this.', 'I did not expect it.', 'Let us go.', 'Wait for me.'], scene: (place) => `Something happens at ${place}.`, last: (place) => `The scene closes in silence at ${place}.`, plain: 'The whole story in one scene.', noted: 'The director could not write the beats: this is a plain plan to edit.', short: (got, asked) => `The plan lasts ${got} s and the story asked for ${asked} s: it could not be brought closer.` },
  es: { lines: ['Mira esto.', 'No lo esperaba.', 'Vámonos.', 'Espérame.'], scene: (place) => `Algo pasa en ${place}.`, last: (place) => `La escena se cierra en silencio en ${place}.`, plain: 'Toda la historia en una escena.', noted: 'El director no pudo escribir las escenas: este es un plan sencillo para editar.', short: (got, asked) => `El plan dura ${got} s y la historia pedía ${asked} s: no se pudo acercar más.` },
};
const beatTextsOf = (language) => BEAT_TEXTS[String(language).slice(0, 2).toLowerCase()] ?? BEAT_TEXTS.en;
const sceneId = (i) => `b${String(i + 1).padStart(2, '0')}`;
const secondsOf = (b) => ((b.lines ?? []).length ? b.lines.length * LINE_SECONDS : b.seconds > 0 ? b.seconds : SILENT_SECONDS);

/** What the checks find wrong in each beat of a plan (the sentences go in the beat's `review`): the same for the director's beats and the person's. */
export function reviewOf(beats, sets) {
  return beats.map((b) => {
    const out = [];
    const who = Array.isArray(b?.who) ? b.who : [];
    if (!String(b?.action ?? '').trim()) out.push('it has no action');
    if (!Number.isInteger(b?.place) || b.place < 0 || b.place >= sets.length) out.push('its place does not exist in the treatment');
    if (who.length > MAX_WHO) out.push(`it has more than ${MAX_WHO} people`);
    for (const l of Array.isArray(b?.lines) ? b.lines : []) {
      if (!who.includes(l?.who)) out.push(`${l?.who ?? 'someone'} speaks but is not in it`);
      if (!String(l?.text ?? '').trim()) out.push('a line has no text');
      else if (String(l.text).length > MAX_LINE) out.push(`a line is over ${MAX_LINE} characters`);
    }
    return out;
  });
}

/** What the director writes from the approved treatment: a beat for each place, the cast speaking in the first, and a last one in silence that has seconds. */
export function writePlan(input, treatment) {
  const t = beatTextsOf(input.language);
  const sets = treatment.sets?.length ? treatment.sets : [''];
  const names = (treatment.cast ?? []).map((m) => m.name);
  const lead = names[0] ?? '';
  const fallback = input.text.includes('[fallback]');
  const fault = input.text.includes('[fault]');
  if (fallback) {
    return { approved: false, by: 'fallback', note: t.noted, beats: [{ place: 0, who: lead ? [lead] : [], action: t.plain, lines: [], seconds: 5 }] };
  }
  const beats = sets.map((place, i) => {
    const who = i === 0 ? names.slice(0, MAX_WHO) : lead ? [lead] : [];
    const lines = who.map((w, k) => ({ who: w, text: t.lines[(i + k) % t.lines.length] }));
    return { place: i, who, action: t.scene(place), lines };
  });
  if (fault && beats[0].lines.length) beats[0].lines[0] = { who: 'Nobody', text: beats[0].lines[0].text };
  const spoken = beats.reduce((n, b) => n + b.lines.length * LINE_SECONDS, 0);
  const asked = input.mode === 'timed' ? input.seconds : null;
  const seconds = asked === null ? 5 : Math.min(MAX_LAST, Math.max(MIN_LAST, Math.round(asked - spoken)));
  beats.push({ place: sets.length - 1, who: lead ? [lead] : [], action: t.last(sets[sets.length - 1]), lines: [], seconds });
  const got = spoken + seconds;
  const note = asked !== null && Math.abs(got - asked) / asked > 0.15 ? t.short(got, asked) : '';
  return { approved: false, by: 'director', note, beats };
}

const slug = (text) => String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';
const hashOf = (text) => [...String(text)].reduce((n, c) => (Math.imul(n, 31) + c.codePointAt(0)) >>> 0, 7);

/** A small portrait (a head over shoulders on a coloured ground) whose colours come from `key`: the same key is the same picture, another key another one. */
export function portrait(key) {
  const h = hashOf(key);
  const hue = h % 360;
  const rgb = (hDeg, sat, light) => {
    const a = sat * Math.min(light, 1 - light);
    const f = (n) => Math.round(255 * (light - a * Math.max(-1, Math.min((n + hDeg / 30) % 12 - 3, 9 - ((n + hDeg / 30) % 12), 1))));
    return [f(0), f(8), f(4)];
  };
  const ground = rgb(hue, 0.45, 0.28);
  const body = rgb((hue + 40) % 360, 0.5, 0.55);
  const face = rgb((h >> 9) % 40 + 10, 0.55, 0.72);
  const W = 96;
  const H = 128;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const head = (x - 48) ** 2 + (y - 46) ** 2 < 22 ** 2;
      const shoulders = y > 78 && ((x - 48) / 40) ** 2 + ((y - 128) / 50) ** 2 < 1;
      const c = head ? face : shoulders ? body : ground;
      raw.set(c, y * (W * 3 + 1) + 1 + x * 3);
    }
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'latin1');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const costumeOf = (c) => [c?.member, c?.place, c?.from_beat, c?.to_beat, c?.look];

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const castNames = (t) => (t?.cast ?? []).map((m) => m?.name);
const costumeKey = (t) => (t?.costumes ?? []).map((c) => [c?.member, c?.look, c?.place, c?.from_beat, c?.to_beat]);

/** The step of the cast the server asks for: a member with no picture, then a costume with none, then the approval of all of them; after it the voices. */
const castNext = (t) =>
  (t.cast ?? []).some((m) => !m?.reference) ? 'cast' : (t.costumes ?? []).some((c) => !c?.reference) ? 'costumes' : t.cast_approved ? 'voices' : 'cast';

export function storyHandlers({ db, save, ts, parse, modeOf, hasActiveRun = () => false, speed = 1 }) {
  db.story ??= {};
  /** Projects a model is writing in now (not saved: a restart ends the writing). */
  const writing = new Map();

  const video = (id) => db.projects[id] !== undefined && modeOf(parse(db.projects[id]).value) === 'video';
  const nextOf = (s) =>
    !s?.input
      ? 'story'
      : !s.treatment
        ? 'treatment'
        : !s.treatment.approved
          ? 'approve-treatment'
          : !s.plan
            ? 'beats'
            : !s.plan.approved
              ? 'approve-beats'
              : castNext(s.treatment) !== 'voices'
                ? castNext(s.treatment)
                : voiceReport(s).unvoiced.length || voiceReport(s).faults.length
                  ? 'voices'
                  : shotsOf(s, s.plan.beats).some((x) => !s.prompts?.[x.scene])
                    ? 'prompts'
                    : 'project';
  /** The shots the beats make: one for each beat while no voice is given, and cut by how long the lines take once the voices are. */
  const shotsOf = (s, beats) =>
    beats.flatMap((b, i) => {
      const base = { beat: i, place: b.place, place_name: s.treatment?.sets?.[b.place] ?? '', who: b.who ?? [], action: b.action ?? '' };
      const lines = b.lines ?? [];
      if (!s.voices || lines.length === 0) {
        return [{ scene: sceneId(i), part: 0, ...base, ...(lines.length ? { lines } : {}), seconds: secondsOf(b) }];
      }
      const parts = cutLines(lines);
      return parts.map((part, k) => ({
        scene: sceneIdOf(i, k + 1, parts.length),
        part: parts.length > 1 ? k + 1 : 0,
        ...base,
        lines: part,
        seconds: Math.round(part.reduce((n, l) => n + lineSeconds(l?.text) + 0.3, 0) * 10) / 10,
      }));
    });
  /** Who speaks, with their voice: the members of the cast, whether they have a line, the voice they have and whether it is installed; what stops the step. */
  const voiceReport = (s) => {
    const language = languageOf(s?.input?.language);
    const installed = installedVoices(db);
    const cast = s?.treatment?.cast ?? [];
    const lines = (s?.plan?.beats ?? []).flatMap((b) => b.lines ?? []);
    const members = cast.map((m) => {
      const mine = lines.filter((l) => l?.who === m.name);
      const voice = s.voices?.[m.name];
      const gender = s.treatment.genders?.[m.name];
      return {
        name: m.name,
        ...(gender ? { gender } : {}),
        speaks: mine.length > 0,
        ...(voice ? { voice, label: isCloned(voice.voice) ? clonedLabel(db, voice.voice) : labelOf(installed, voice) } : {}),
        ...(mine.length ? { sample: String(mine[0].text ?? '') } : {}),
      };
    });
    const usable = (v) => v && (isCloned(v.voice) ? clonedIssue(db, v.voice) === null : installed.some((i) => i.voice === v.voice));
    const unvoiced = members.filter((m) => m.speaks && !usable(m.voice)).map((m) => m.name);
    // `missing` is what the server says when the language has no installed voice at all (a member with no voice yet is only waiting to be given one)
    const offered = offeredOf(installed, language);
    const missing = Object.values(offered).some((list) => list.length) ? [] : members.filter((m) => m.speaks).map((m) => m.name);
    const faults = [];
    for (const m of members) if (m.voice && !usable(m.voice)) faults.push(isCloned(m.voice.voice) ? `the voice of ${m.name} is not available: ${clonedIssue(db, m.voice.voice)?.message}` : `the voice of ${m.name} is not installed: ${m.voice}`);
    const used = new Map();
    for (const m of members.filter((x) => x.speaks && x.voice)) {
      const key = `${m.voice.voice}#${m.voice.speaker ?? 0}`;
      if (used.has(key)) faults.push(`${used.get(key)} and ${m.name} have the same voice`);
      else used.set(key, m.name);
    }
    return { language, installed, members, missing, unvoiced, faults };
  };
  /** What the voices step answers (`GET`, `POST` and `PUT .../story/voices`). */
  const voicesView = (s, notes) => {
    const r = voiceReport(s);
    return {
      language: r.language,
      members: r.members,
      offered: { ...offeredOf(r.installed, r.language), chatbox: clonedCandidates(db, r.language) },
      ...(r.missing.length ? { missing: r.missing, install: installHints(r.installed, r.language) } : {}),
      ...(notes ? { notes } : {}),
      ...(r.faults.length ? { faults: r.faults } : {}),
    };
  };
  /** The prompts of the shots that exist: those of a shot that is gone (cut differently) are not kept. */
  const dropGone = (s, before) => {
    if (!s.prompts) return;
    const now = shotsOf(s, s.plan.beats);
    const sig = (list) => Object.fromEntries([...new Set(list.map((x) => x.beat))].map((b) => [b, list.filter((x) => x.beat === b).map((x) => `${x.scene}:${(x.lines ?? []).length}`).join('|')]));
    const was = sig(before);
    const is = sig(now);
    const changed = new Set(Object.keys(is).filter((b) => was[b] !== is[b]));
    const keep = new Set(now.filter((x) => !changed.has(String(x.beat))).map((x) => x.scene));
    for (const scene of Object.keys(s.prompts)) if (!keep.has(scene)) delete s.prompts[scene];
  };
  /** The plan as it answers: each beat with the review of the checks, the shots the beats make, the length of the film and the faults of the whole. */
  const planView = (s) => {
    const reviews = reviewOf(s.plan.beats, s.treatment?.sets ?? []);
    const beats = s.plan.beats.map((b, i) => ({ ...b, review: reviews[i] }));
    const shots = shotsOf(s, beats);
    return {
      plan: { ...s.plan, beats },
      shots,
      seconds: shots.reduce((n, x) => n + x.seconds, 0),
      faults: reviews.flatMap((r, i) => r.map((sentence) => `beat ${i + 1}: ${sentence}`)),
      warnings: [],
    };
  };
  const viewOf = (id, warnings = []) => {
    const s = db.story[id];
    const w = writing.get(id);
    const plan = s?.plan ? planView(s) : null;
    return {
      ...(s?.input ? { input: s.input } : {}),
      ...(s?.treatment ? { treatment: s.treatment } : {}),
      ...(plan ?? {}),
      ...(s?.voices && Object.keys(s.voices).length ? { voices: s.voices } : {}),
      ...(missingCloned(db, s?.voices).length ? { missing_voices: missingCloned(db, s.voices) } : {}),
      ...(s?.score ? { score: s.score } : {}),
      ...(plan && s?.prompts ? { prompts: Object.fromEntries(Object.entries(s.prompts).filter(([scene]) => plan.shots.some((x) => x.scene === scene))) } : {}),
      ...(warnings.length || plan ? { warnings: [...(plan?.warnings ?? []), ...warnings] } : {}),
      next: nextOf(s),
      ...(w ? { working: { task: w.task, done: 0, of: w.of ?? 0, seconds: Math.round((Date.now() - w.at) / 10) / 100 } } : {}),
    };
  };
  const check = (id) => {
    if (db.projects[id] === undefined) return err(404, 'not_found', `project "${id}" not found`);
    if (!video(id)) return refuse(`project "${id}" is not a video project: a story is made in a video project`);
    return null;
  };

  /** A picture the person sent is kept as it came; a drawn one is made again from its file name. */
  const pictureOf = (s, file) => {
    const own = s.art?.[file];
    return own ? [200, Buffer.from(own.data, 'base64'), own.type, { 'Cache-Control': 'no-store' }] : [200, portrait(file), 'image/png', { 'Cache-Control': 'no-store' }];
  };
  const forget = (s, file) => {
    if (file && s.art?.[file]) delete s.art[file];
  };
  /** A new picture of a member: the pictures of its costumes were drawn from the old one, and the approval of the cast goes. */
  const pictureChanged = (s, member) => {
    for (const c of s.treatment.costumes ?? []) {
      if (c.member !== member.name) continue;
      forget(s, c.reference);
      delete c.reference;
      delete c.reference_source;
    }
    delete s.treatment.cast_approved;
  };

  return {
    'GET /api/projects/{id}/story': ({ params }) => check(params.id) ?? [200, viewOf(params.id)],

    'DELETE /api/projects/{id}/story': ({ params }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (writing.has(id)) return err(409, 'conflict', 'this story is being written: wait for it to end');
      if (db.story[id] !== undefined) {
        delete db.story[id];
        db.updated[id] = ts();
        save();
      }
      return [204];
    },

    'POST /api/projects/{id}/story/beats': async ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) return bad('the body is not valid JSON');
      for (const key of ['provider', 'model']) if (body?.[key] !== undefined && typeof body[key] !== 'string') return bad(`${key}: a string`);
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      if (NO_MODEL) return [503, { error: { code: 'unavailable', message: 'no model can write the beats now: connect one in Settings' } }];
      const s = db.story[id];
      if (!s?.treatment?.approved) return err(409, 'conflict', 'the treatment is not approved: approve it before the beats are written');
      writing.set(id, { at: Date.now(), task: 'beats' });
      try {
        await sleep(WRITE_MS / speed);
        s.plan = writePlan(s.input, s.treatment);
        db.updated[id] = ts();
        save();
      } finally {
        writing.delete(id);
      }
      return [200, viewOf(id)];
    },

    'PUT /api/projects/{id}/story/beats': ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body is not valid JSON');
      if (!Array.isArray(body.beats)) return bad('beats: a list');
      if (body.beats.some((b) => !b || typeof b !== 'object' || Array.isArray(b))) return bad('beats: every beat is an object');
      const s = db.story[id];
      if (!s?.plan || writing.has(id)) return err(409, 'conflict', writing.has(id) ? 'a model is writing in this project: wait for it to end' : 'the project has no beats yet: write them first');
      const beats = body.beats.map(({ review, ...b }) => ({ ...b, lines: Array.isArray(b.lines) ? b.lines : [] }));
      const faults = reviewOf(beats, s.treatment?.sets ?? []).flatMap((r, i) => r.map((sentence) => `beat ${i + 1}: ${sentence}`));
      if (body.approved === true) {
        if (beats.length === 0) return refuse('the beats cannot be approved: there are none');
        if (faults.length) return refuse(`the beats cannot be approved: ${faults.join('; ')}`);
      }
      const content = (list) => list.map((b) => [b.action, b.place, b.who, (b.lines ?? []).map((l) => [l?.who, l?.text]), b.seconds]);
      const by = sameJson(content(s.plan.beats), content(beats)) ? s.plan.by : 'user';
      s.plan = { ...s.plan, beats, approved: body.approved === true, by };
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    'POST /api/projects/{id}/story': async ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body is not valid JSON');
      const { text, mode, seconds, language } = body;
      if (typeof text !== 'string' || !text.trim()) return bad('text: the story is empty');
      if (text.length > STORY_LIMIT) return bad(`text: the story is over ${STORY_LIMIT} characters`);
      if (mode !== 'narrative' && mode !== 'timed') return bad('mode: narrative or timed');
      if (mode === 'timed' && !(typeof seconds === 'number' && seconds >= MIN_SECONDS && seconds <= MAX_SECONDS)) return bad(`seconds: a number between ${MIN_SECONDS} and ${MAX_SECONDS} with the mode timed`);
      if (typeof language !== 'string' || !LANGUAGE.test(language)) return bad('language: a language code of the voices (es, es_ES, en, en_US...)');
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      if (NO_MODEL) return [503, { error: { code: 'unavailable', message: 'no model can write the treatment now: connect one in Settings' } }];
      writing.set(id, { at: Date.now(), task: 'treatment' });
      try {
        await sleep(WRITE_MS / speed);
        const input = { text, mode, ...(mode === 'timed' ? { seconds } : {}), language };
        db.story[id] = { input, treatment: writeTreatment(input, text) };
        db.updated[id] = ts();
        save();
      } finally {
        writing.delete(id);
      }
      return [200, viewOf(id)];
    },

    'PUT /api/projects/{id}/story/treatment': ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body is not a treatment');
      if (body.cast !== undefined && !Array.isArray(body.cast)) return bad('cast: a list');
      if (body.costumes !== undefined && !Array.isArray(body.costumes)) return bad('costumes: a list');
      const s = db.story[id];
      if (!s?.treatment || writing.has(id)) return err(409, 'conflict', writing.has(id) ? 'a model is writing in this project: wait for it to end' : 'the project has no treatment yet: give the story first');
      const before = s.treatment;
      const cast = (body.cast ?? []).map((m) => {
        const kept = before.cast?.find((b) => b.name === m?.name);
        return m && typeof m === 'object' && !m.reference && kept?.reference ? { ...m, reference: kept.reference, ...(kept.reference_model ? { reference_model: kept.reference_model } : {}), ...(kept.reference_source ? { reference_source: kept.reference_source } : {}) } : m;
      });
      if (body.approved === true) {
        if (!String(body.logline ?? '').trim()) return refuse('the treatment cannot be approved: it has no logline');
        if (!String(body.look?.palette ?? '').trim()) return refuse('the treatment cannot be approved: the look has no palette');
        if (!String(body.arc ?? '').trim()) return refuse('the treatment cannot be approved: it has no arc');
        if (cast.length === 0) return refuse('the treatment cannot be approved: it has no cast');
        if (!(body.sets ?? []).some((p) => String(p ?? '').trim())) return refuse('the treatment cannot be approved: it has no place');
        if (cast.some((m) => !String(m?.name ?? '').trim())) return refuse('the treatment cannot be approved: a member of the cast has no name');
      }
      const costumes = (body.costumes ?? []).map((c) => {
        const kept = (before.costumes ?? []).find((b) => sameJson(costumeOf(b), costumeOf(c)));
        return c && typeof c === 'object' && !c.reference && kept?.reference ? { ...c, reference: kept.reference, ...(kept.reference_source ? { reference_source: kept.reference_source } : {}) } : c;
      });
      const next = { ...body, cast, costumes, sets: body.sets ?? [], genders: body.genders ?? {}, approved: body.approved === true };
      const content = (t) => ({ logline: t.logline, arc: t.arc, look: t.look, cast: (t.cast ?? []).map((m) => [m?.name, m?.description]), sets: t.sets, costumes: costumeKey(t), genders: t.genders });
      next.by = sameJson(content(before), content(next)) ? before.by : 'user';
      // The beats refer to the places by position and to the people by name: other places or other names take the approval of the plan back (the beats are kept).
      if (s.plan?.approved && !(sameJson(before.sets, next.sets) && sameJson(castNames(before), castNames(next)))) s.plan = { ...s.plan, approved: false };
      const sameCast = sameJson(castNames(before), castNames(next)) && sameJson(costumeKey(before), costumeKey(next));
      if (sameCast && before.cast_approved) next.cast_approved = true;
      else delete next.cast_approved;
      s.treatment = next;
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    'POST /api/projects/{id}/story/cast/{name}/reference': async ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) return bad('the body is not valid JSON');
      if (body?.seed !== undefined && !Number.isInteger(body.seed)) return bad('seed: an integer');
      for (const key of ['prompt', 'model']) if (body?.[key] !== undefined && typeof body[key] !== 'string') return bad(`${key}: a string`);
      const s = db.story[id];
      const member = s?.treatment?.cast?.find((m) => m?.name === params.name);
      if (!member) return s?.treatment ? err(404, 'not_found', `the cast has no member "${params.name}"`) : err(409, 'conflict', 'this story has no treatment yet: write it first, its cast is where the references come from');
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      // `prompt` replaces the description and is kept in the member; an absent one starts from the kept one and `""` forgets it
      const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : undefined;
      const text = prompt === undefined ? (member.reference_prompt ?? '') : prompt;
      if (!text && !String(member.description ?? '').trim()) return refuse(`${params.name} has no description to draw and no text was sent`);
      const models = imageModelsWithLicences(db, ideogramModelsOf(db, IMAGE_MODELS));
      const drawing = NO_DRAW_MODELS ? [] : models.filter((m) => m.text_to_image === true);
      const asked = typeof body?.model === 'string' ? body.model : '';
      const chosen = asked ? models.find((m) => m.id === asked) : (drawing.find((m) => m.default && m.available) ?? drawing.find((m) => m.available));
      if (asked && !chosen) return refuse(`cannot draw with that model: "${asked}" is not an image model, use one of the identifiers of GET /api/generation/options`);
      if (chosen && asked && !drawing.includes(chosen)) return refuse(`cannot draw with that model: ${chosen.name} cannot draw a picture from a text alone`);
      if (!chosen) return err(503, 'unavailable', 'cannot draw the reference picture: no image model is installed that can draw it');
      if (!chosen.available) return refuse(`cannot draw with that model: ${chosen.name} is not ready (${chosen.reason ?? 'not installed'})`);
      await sleep(DRAW_MS / speed);
      const seed = Number.isInteger(body?.seed) ? body.seed : Math.floor(Math.random() * 1e6);
      forget(s, member.reference);
      member.reference = `cast-${slug(member.name)}-${seed}.png`;
      member.reference_source = 'generated';
      member.reference_model = chosen.id;
      if (text) member.reference_prompt = text;
      else delete member.reference_prompt;
      pictureChanged(s, member);
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    'PUT /api/projects/{id}/story/cast/{name}/reference': ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      const s = db.story[id];
      const member = s?.treatment?.cast?.find((m) => m?.name === params.name);
      if (!member) return s?.treatment ? err(404, 'not_found', `the cast has no member "${params.name}"`) : err(409, 'conflict', 'this story has no treatment yet: write it first');
      const type = String(body?.type ?? '').split(';')[0];
      if (!PICTURES.includes(type)) return refuse('the reference must be a png, jpeg or webp picture');
      if (body.buffer.length > MAX_PICTURE) return err(413, 'payload_too_large', 'the picture is bigger than 10 MB or could not be read');
      forget(s, member.reference);
      member.reference = `cast-${slug(member.name)}-own-${hashOf(body.buffer.toString('latin1').slice(0, 4096))}.${type.split('/')[1]}`;
      member.reference_source = 'own';
      delete member.reference_model;
      delete member.reference_prompt;
      (s.art ??= {})[member.reference] = { type, data: body.buffer.toString('base64') };
      pictureChanged(s, member);
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    'GET /api/projects/{id}/story/cast/{name}/reference': ({ params }) => {
      const refused = check(params.id);
      if (refused) return refused;
      const s = db.story[params.id];
      const member = s?.treatment?.cast?.find((m) => m?.name === params.name);
      if (!member?.reference) return err(404, 'not_found', `"${params.name}" has no reference picture`);
      return pictureOf(s, member.reference);
    },

    'POST /api/projects/{id}/story/costumes': async ({ params }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      const s = db.story[id];
      if (!s?.treatment?.approved) return err(409, 'conflict', 'the treatment is not approved yet: the costumes are part of it');
      if (!(s.treatment.costumes ?? []).length) return refuse('the treatment has no costumes: add one to the treatment first');
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      if (NO_COSTUME_MODEL) return err(503, 'unavailable', 'the editing model cannot run: no editing model is installed (FLUX.1 Kontext or Qwen-Image-Edit)');
      const warnings = [];
      const todo = [];
      for (const c of s.treatment.costumes) {
        const member = s.treatment.cast.find((m) => m?.name === c.member);
        if (!member?.reference) {
          if (!warnings.some((w) => w.startsWith(`${c.member} `))) warnings.push(`${c.member} has no reference picture yet: its costumes were skipped, draw it first`);
          continue;
        }
        const file = `costume-${slug(c.member)}-${hashOf(JSON.stringify([member.reference, c.look]))}.png`;
        if (c.reference !== file) todo.push([c, file]);
      }
      if (todo.length) {
        writing.set(id, { at: Date.now(), task: 'costumes' });
        try {
          await sleep((DRAW_MS * todo.length) / speed);
          for (const [c, file] of todo) {
            forget(s, c.reference);
            c.reference = file;
            c.reference_source = 'generated';
          }
        } finally {
          writing.delete(id);
        }
        delete s.treatment.cast_approved;
        db.updated[id] = ts();
        save();
      }
      return [200, viewOf(id, warnings)];
    },

    'GET /api/projects/{id}/story/costumes/{file}': ({ params }) => {
      const refused = check(params.id);
      if (refused) return refused;
      const s = db.story[params.id];
      if (!(s?.treatment?.costumes ?? []).some((c) => c.reference && c.reference === params.file)) return err(404, 'not_found', 'no such costume picture');
      return pictureOf(s, params.file);
    },

    'POST /api/projects/{id}/story/cast/approve': ({ params }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      const t = db.story[id]?.treatment;
      if (!t) return err(409, 'conflict', 'this story has no treatment yet: write it first');
      if ((t.cast ?? []).length === 0) return refuse('the treatment has no cast: continuity cast needs at least one character with a reference picture');
      const lacking = t.cast.find((m) => !m?.reference);
      if (lacking) return refuse(`the cast member "${lacking.name}" has no reference picture yet: generate it or upload yours`);
      const bare = (t.costumes ?? []).find((c) => !c?.reference);
      if (bare) return refuse(`the costume of ${bare.member} (${bare.look}) has no picture yet: make the costumes`);
      t.cast_approved = true;
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    // ---- the voices ----
    'GET /api/projects/{id}/story/voices': ({ params }) => check(params.id) ?? [200, voicesView(db.story[params.id])],

    'POST /api/projects/{id}/story/voices': ({ params }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      const s = db.story[id];
      if (!s?.plan?.approved) return err(409, 'conflict', 'the beats are not approved: approve them before the voices are chosen');
      const before = shotsOf(s, s.plan.beats);
      const r = voiceReport(s);
      const taken = new Set();
      const notes = [];
      const voices = {};
      for (const m of r.members.filter((x) => x.speaks)) {
        const all = candidatesOf(r.installed, r.language);
        const fits = all.filter((c) => !m.gender || c.gender === m.gender);
        const pool = fits.length ? fits : all;
        const key = (c) => `${c.voice}#${c.speaker ?? 0}`;
        const pick = pool.find((c) => !taken.has(key(c))) ?? all.find((c) => !taken.has(key(c))) ?? pool[0];
        if (!pick) continue;
        taken.add(key(pick));
        voices[m.name] = { voice: pick.voice, ...(pick.speaker ? { speaker: pick.speaker } : {}) };
        notes.push(`${m.name}: ${pick.label}${m.gender ? ` (${m.gender})` : ''}`);
      }
      s.voices = voices;
      dropGone(s, before);
      db.updated[id] = ts();
      save();
      return [200, voicesView(s, notes)];
    },

    'PUT /api/projects/{id}/story/voices': ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body) || !body.voices || typeof body.voices !== 'object' || Array.isArray(body.voices)) return bad('voices: an object {"<member>": {voice, speaker}}');
      const s = db.story[id];
      if (!s?.plan?.approved) return err(409, 'conflict', 'the beats are not approved: approve them before the voices are chosen');
      const installed = installedVoices(db);
      const names = new Set((s.treatment?.cast ?? []).map((m) => m.name));
      const voices = {};
      for (const [name, v] of Object.entries(body.voices)) {
        if (!names.has(name)) return refuse(`the cast has no member "${name}"`);
        if (!v || typeof v !== 'object' || typeof v.voice !== 'string') return bad(`voices.${name}: {voice, speaker?}`);
        if (isCloned(v.voice)) {
          const issue = clonedIssue(db, v.voice);
          if (issue) return refuse(issue.message);
          if (v.speaker !== undefined && v.speaker !== 0) return refuse(`the voice ${v.voice} has no speaker ${v.speaker}`);
          voices[name] = { voice: v.voice };
          continue;
        }
        const have = installed.find((i) => i.voice === v.voice);
        if (!have) return refuse(`the voice ${v.voice} is not installed`);
        if (v.speaker !== undefined && !(Number.isInteger(v.speaker) && v.speaker >= 0 && v.speaker < have.speakers.length)) return refuse(`the voice ${v.voice} has no speaker ${v.speaker}`);
        voices[name] = { voice: v.voice, ...(v.speaker ? { speaker: v.speaker } : {}) };
      }
      const before = shotsOf(s, s.plan.beats);
      s.voices = voices;
      dropGone(s, before);
      db.updated[id] = ts();
      save();
      return [200, voicesView(s)];
    },

    // ---- the prompts ----
    'POST /api/projects/{id}/story/prompts': async ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) return bad('the body is not valid JSON');
      for (const key of ['only_missing', 'only_review']) if (body?.[key] !== undefined && typeof body[key] !== 'boolean') return bad(`${key}: true or false`);
      for (const key of ['provider', 'model']) if (body?.[key] !== undefined && typeof body[key] !== 'string') return bad(`${key}: a string`);
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      const s = db.story[id];
      if (!s?.treatment?.approved || !s.plan?.approved) return err(409, 'conflict', 'the treatment and the beats are not approved: approve them before the prompts are written');
      if (NO_MODEL) return [503, { error: { code: 'unavailable', message: 'no model can write the prompts now: connect one in Settings' } }];
      const shots = shotsOf(s, s.plan.beats);
      const wanted = shots.filter((x) => {
        const p = s.prompts?.[x.scene];
        if (body?.only_missing) return !p;
        if (body?.only_review) return !!p && ((p.review ?? []).length > 0 || p.by === 'fallback');
        return true;
      });
      writing.set(id, { at: Date.now(), task: 'prompts', of: wanted.length });
      try {
        await sleep(WRITE_MS / speed);
        s.prompts ??= {};
        const ctx = { look: s.treatment.look, text: s.input?.text ?? '' };
        for (const shot of wanted) {
          const ordinal = shots.indexOf(shot);
          s.prompts[shot.scene] = { ...writeShotPrompts(shot, ctx, ordinal), ...(body?.provider ? { provider: body.provider } : {}), ...(body?.model ? { model: body.model } : {}) };
        }
        db.updated[id] = ts();
        save();
      } finally {
        writing.delete(id);
      }
      return [200, viewOf(id)];
    },

    'PUT /api/projects/{id}/story/prompts/{scene}': ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body is not valid JSON');
      for (const key of ['image_prompt', 'video_prompt', 'camera', 'shot_size']) if (body[key] !== undefined && typeof body[key] !== 'string') return bad(`${key}: a string`);
      if (body.cast !== undefined && (!Array.isArray(body.cast) || body.cast.some((x) => typeof x !== 'string'))) return bad('cast: a list of names');
      const s = db.story[id];
      if (!s?.plan || !shotsOf(s, s.plan.beats).some((x) => x.scene === params.scene)) return err(404, 'not_found', `the film has no shot "${params.scene}"`);
      const merged = { ...(s.prompts?.[params.scene] ?? { video_prompt: '', camera: '', singer_on_camera: false, continuity_note: '' }) };
      for (const key of ['image_prompt', 'video_prompt', 'camera', 'shot_size', 'cast']) if (body[key] !== undefined) merged[key] = body[key];
      if (!String(merged.image_prompt ?? '').trim()) return refuse('a shot needs an image prompt');
      if (merged.shot_size && !SHOT_SIZES.includes(merged.shot_size)) return refuse(`shot_size: one of ${SHOT_SIZES.join(', ')}`);
      if ((merged.cast ?? []).length > MAX_ON_SCREEN) return refuse(`a shot shows at most ${MAX_ON_SCREEN} people`);
      s.prompts ??= {};
      s.prompts[params.scene] = { ...merged, by: 'user', review: [] };
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    'POST /api/projects/{id}/story/prompts/{scene}/rewrite': async ({ params, body }) => {
      const id = params.id;
      const refused = check(id);
      if (refused) return refused;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('the body is not valid JSON');
      if (typeof body.instruction !== 'string' || !body.instruction.trim()) return bad('instruction: what to change');
      if (body.instruction.length > 500) return bad('instruction: up to 500 characters');
      for (const key of ['provider', 'model']) if (body[key] !== undefined && typeof body[key] !== 'string') return bad(`${key}: a string`);
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      const s = db.story[id];
      const shot = s?.plan ? shotsOf(s, s.plan.beats).find((x) => x.scene === params.scene) : null;
      if (!shot) return err(404, 'not_found', `the film has no shot "${params.scene}"`);
      const old = s.prompts?.[params.scene];
      if (!old) return err(409, 'conflict', 'this shot has no prompts yet: write them first');
      if (NO_MODEL) return [503, { error: { code: 'unavailable', message: 'no model can write the prompts now: connect one in Settings' } }];
      if (body.instruction.includes('[unusable]')) return refuse('the answer could not be used: it did not keep the shot as it was');
      writing.set(id, { at: Date.now(), task: 'rewrite', of: 1 });
      try {
        await sleep(WRITE_MS / speed);
        const look = writeShotPrompts(shot, { look: s.treatment.look, text: '' }, 1).image_prompt;
        s.prompts[params.scene] = { ...old, image_prompt: look.replace(/\. /, `, ${body.instruction.trim()}. `), by: 'director', review: [], ...(body.provider ? { provider: body.provider } : {}), ...(body.model ? { model: body.model } : {}) };
        db.updated[id] = ts();
        save();
      } finally {
        writing.delete(id);
      }
      return [200, viewOf(id)];
    },

    // the music under the dialogue: one choice, kept in the story (a generated one has the run that makes it, and no engine leaves it out with its reason)
    'POST /api/projects/{id}/story/score': async ({ params, body }) => {
      const id = params.id;
      const checked = check(id);
      if (checked) return checked;
      const s = db.story[id];
      if (!s?.treatment?.approved) return err(409, 'conflict', 'the treatment is not approved: the score is written from its look and its arc');
      if (writing.has(id)) return err(409, 'conflict', 'a model is writing in this project: wait for it to end');
      const given = ['generate', 'project', 'file', 'none'].filter((k) => body?.[k] !== undefined && body[k] !== false);
      if (given.length !== 1) return bad('give one of generate, project and track, file or none');
      if (body.project !== undefined && !(typeof body.track === 'string' && body.track)) return bad('track: the track of the song');
      if (body.file !== undefined && !(typeof body.file === 'string' && body.file.trim())) return bad('file: a music file of the sources');
      if (body.generate) {
        if (NO_MODEL) return [503, { error: { code: 'unavailable', message: 'no model can write the prompt of the score now: connect one in Settings' } }];
        if (NO_ENGINE) {
          s.score = { generate: true, left: 'no music engine is installed here: the film is made without music' };
        } else {
          writing.set(id, { at: Date.now(), task: 'score', of: 1 });
          try {
            await sleep(WRITE_MS / speed);
          } finally {
            writing.delete(id);
          }
          const n = (s.scoreCount = (s.scoreCount ?? 0) + 1);
          s.score = { generate: true, project: `${id}-score${n > 1 ? `-${n}` : ''}`, track: 'score', variant: 0, prompt: `${s.treatment.look?.style ?? 'cinematic'} instrumental, ${String(s.treatment.arc ?? 'slow build').slice(0, 80)}, about ${Math.round(planView(s).seconds ?? 60)} seconds`, run_id: `sc${String(Date.now()).slice(-6)}` };
        }
      } else if (body.project !== undefined) {
        s.score = { project: body.project, track: body.track, variant: body.variant ?? 0 };
      } else if (body.file !== undefined) {
        s.score = { file: body.file.trim() };
      } else {
        s.score = { none: true };
      }
      delete s.film;
      db.updated[id] = ts();
      save();
      return [200, viewOf(id)];
    },

    // the film: one scene for each shot; `dry_run` answers it without making it. `409` for what is not ready or a run in the project, `422` for what this server cannot do
    'POST /api/projects/{id}/story/project': ({ params, body }) => {
      const id = params.id;
      const checked = check(id);
      if (checked) return checked;
      const s = db.story[id];
      if (nextOf(s) !== 'project') return err(409, 'conflict', 'the story is not ready: every step before the film must be approved and every shot must have its prompts');
      if (writing.has(id) || hasActiveRun(id)) return err(409, 'conflict', 'a run is queued or active in this project (or a model is writing): wait for it to end');
      for (const [k, t] of [['dry_run', 'boolean'], ['subtitles', 'boolean'], ['lipsync', 'boolean'], ['speech', 'string'], ['image_model', 'string'], ['retouch_engine', 'string']]) {
        if (body?.[k] !== undefined && typeof body[k] !== t) return bad(`${k}: a ${t}`);
      }
      const speech = body?.speech ?? 'voices';
      if (!['voices', 'model'].includes(speech)) return bad('speech: voices or model');
      if (body?.retouch_engine && !['kontext', 'qwen', 'ideogram'].includes(body.retouch_engine)) return bad('retouch_engine: kontext, qwen or ideogram');
      if (body?.image_model && !IMAGE_MODELS.some((m) => m.id === body.image_model)) return refuse(`image_model "${body.image_model}" is not an image model of this server`);
      if (speech === 'model' && NO_LTX) return refuse('speech "model" needs LTX 2.3 and it is not installed: install it in Models');
      const plan = planView(s);
      const warnings = [];
      let at = 0;
      const shots = plan.shots.map((x) => {
        const start = Math.round(at * 10) / 10;
        at += x.seconds;
        return { scene: x.scene, beat: x.beat, place: x.place_name, who: x.who, start, end: Math.round(at * 10) / 10, ...(x.lines ? { lines: x.lines } : {}) };
      });
      const lip = speech === 'voices' && body?.lipsync === true;
      if (speech === 'model' && body?.lipsync === true) warnings.push('lipsync is ignored: with speech "model" the voice and the mouth come out of the same clip');
      if (lip) for (const x of shots) if (x.who.length > 1) warnings.push(`shot ${x.scene}: two people on screen, it is left without lip sync`);
      if ((body?.image_model ?? '') === '' && shots.some((x) => x.who.length > 1)) warnings.push('the editing model takes one reference: the second person of a shot with two is left out of its picture');
      const left = s.score?.left ?? '';
      if (left) warnings.push(`the film has no music: ${left}`);
      const score = !s.score || s.score.none || left ? '' : (s.score.file ?? `sources/score-${id}.wav`);
      const film = {
        id,
        scenes: shots.length,
        seconds: Math.round(at * 10) / 10,
        yaml: `project: ${id}\nscenes: ${shots.length}\n`,
        shots,
        warnings,
        subtitles: body?.subtitles === true,
        score,
        ...(left ? { score_left_out: left } : {}),
        ...(body?.dry_run === true ? { dry_run: true } : {}),
      };
      if (body?.dry_run !== true) {
        s.film = { scenes: shots.length, seconds: film.seconds };
        db.updated[id] = ts();
        save();
      }
      return [200, film];
    },

    // listening to a voice: a short tone whose pitch is the voice's (a voice that is not installed is `404`)
    'POST /api/tts/preview': ({ body }) => {
      if (!body || typeof body.text !== 'string' || !body.text.trim()) return bad('text: what to read');
      if (body.text.length > 600) return bad('text: up to 600 characters');
      if (typeof body.voice !== 'string') return bad('voice: an installed voice');
      if (isCloned(body.voice)) {
        const issue = clonedIssue(db, body.voice);
        if (issue?.kind === 'missing') return err(404, 'not_found', issue.message);
        if (issue) return unavailable(503, 'unavailable', issue.message, 'no_weights');
        if (body.speaker !== undefined && body.speaker !== 0) return bad('speaker: 0 (a cloned voice has one)');
        const stopped = cannotSpeak(db);
        if (stopped) return stopped;
        return [200, wavOf(body.voice, 0), 'audio/wav', { 'Cache-Control': 'no-store' }];
      }
      const have = installedVoices(db).find((v) => v.voice === body.voice);
      if (!have) return err(404, 'not_found', `the voice ${body.voice} is not installed`);
      if (body.speaker !== undefined && !(Number.isInteger(body.speaker) && body.speaker >= 0 && body.speaker < have.speakers.length)) return bad(`speaker: 0 to ${have.speakers.length - 1}`);
      return [200, wavOf(body.voice, body.speaker ?? 0), 'audio/wav', { 'Cache-Control': 'no-store' }];
    },
  };
}
