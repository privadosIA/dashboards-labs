// The videoclip of a chopped song, simulated as the contract and the server's own samples say (assets/videoclip/): the chop of a song of the library,
// the director's treatment and prompts, the cast and its pictures, and the project made from the chop with the continuity `look`, `cast`, `continuous` or `keyframes`
// (scenes that `depends_on` the one before, scenes that `retouch` a cast picture), and the cache of a project. Every refusal is a 422 with the server's text.
// The words of a chop come, as on the server, from the newest music-motion piece of the song whose words were heard (`words_piece`); with none the cuts follow the beats and the
// chop says so. The mock invents one rule to let the flow be walked: hearing the words once leaves every fourth piece badged as not sung as written, hearing them again clears them.
// The song is the triple `{project, track_id, variant}` of the library. Nothing here makes a picture: the pictures are the placeholder one.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { load as loadYaml } from 'js-yaml';
import { LIBRARY_SONGS } from './fixtures.mjs';
import { editManifest } from './chop-edit.mjs';
import { editLines } from './chop-lines.mjs';
import { ideogramInstalled, ideogramReady, ideogramState, imageModelsOf as ideogramModelsOf } from './ideogram.mjs';
import { IMAGE_MODELS } from './fixtures.mjs';
import { imageModelsWithLicences } from './licences.mjs';

// `MOCK_CAST_MODELS=none`: a server that does not say which models can draw a person from a text (no `image_models` entry has `text_to_image: true`).
const NO_CAST_MODELS = process.env.MOCK_CAST_MODELS === 'none';

const here = dirname(fileURLToPath(import.meta.url));
const err = (status, code, message) => [status, { error: { code, message } }];
const refuse = (message) => err(422, 'validation_failed', message);
const round = (n) => Math.round(n * 100) / 100;
const PLACEHOLDER = () => readFileSync(resolve(here, 'assets/placeholder.png'));
const PICTURES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_PICTURE = 10 * 1024 * 1024;
const CHAIN_CLIPS = 4; // clips a chain of chained clips may have before the next piece starts again from its own picture
const CLIP_SECONDS = 2; // LTX-2.3: 49 frames at 25 fps, a clip of about two seconds
const FPS = 25;
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';
const letter = (i) => String.fromCharCode(97 + i);
const sceneId = (n, i) => `p${String(n).padStart(3, '0')}${letter(i)}`;

/** The samples the server made: the answer of a dry run and the scenes with `depends_on` and `retouch`. */
export const sample = () => ({
  project: JSON.parse(readFileSync(resolve(here, 'assets/videoclip/chop-project-continuous.json'), 'utf8')),
  scenes: JSON.parse(readFileSync(resolve(here, 'assets/videoclip/scenes-depends-on-retouch.json'), 'utf8')),
});

/**
 * The refusals of a project's config that the server makes on saving it and on a run (`depends_on`, `retouch` and `end_from`), one line per scene, or ''.
 * `scenes` is the parsed list.
 */
export function configProblems(scenes) {
  if (!Array.isArray(scenes)) return '';
  const lines = [];
  const at = (id) => scenes.findIndex((s) => s?.id === id);
  scenes.forEach((s, i) => {
    if (!s || typeof s !== 'object') return;
    const id = s.id;
    const own = ['image', 'clip', 'init_image'].filter((k) => s[k]);
    if (s.motion || s.motion_page) own.push('a motion graphic');
    if (s.blender || s.blender_scene) own.push('a Blender scene');
    if (s.depends_on) {
      if (own.length) lines.push(`config: scene "${id}": depends_on takes the first picture from the scene it goes on from: it cannot have image, clip, init_image, a motion graphic or a Blender scene`);
      if (s.end_image || s.references) lines.push(`config: scene "${id}": depends_on cannot be combined with end_image or references`);
      if (s.retouch) lines.push(`config: scene "${id}": retouch draws the first picture of the scene: it cannot have image, clip, init_image, depends_on, a motion graphic or a Blender scene`);
      const j = at(s.depends_on);
      if (j < 0) lines.push(`config: scene "${id}": depends_on "${s.depends_on}" is not a scene of the project`);
      else if (j >= i) lines.push(`config: scene "${id}": depends_on "${s.depends_on}" must be a scene before this one`);
      else if (scenes[j].animate !== true || scenes[j].clip) lines.push(`config: scene "${id}": depends_on "${s.depends_on}" must be an animated scene (animate: true) made from a picture, not a clip, a motion graphic or a Blender scene`);
    } else if (s.retouch && own.length) {
      lines.push(`config: scene "${id}": retouch draws the first picture of the scene: it cannot have image, clip, init_image, depends_on, a motion graphic or a Blender scene`);
    }
    if (s.end_from) {
      const j = at(s.end_from);
      if (j < 0) lines.push(`config: scene "${id}": end_from "${s.end_from}" is not a scene of the project`);
      else if (j <= i) lines.push(`config: scene "${id}": end_from "${s.end_from}" must be a scene after this one`);
      else if (scenes[j].depends_on || scenes[j].clip || scenes[j].image || scenes[j].init_image || scenes[j].motion || scenes[j].blender) lines.push(`config: scene "${id}": end_from "${s.end_from}" must be a scene that draws its own picture (no image, clip, depends_on, motion graphic or Blender scene)`);
      if (s.animate !== true) lines.push(`config: scene "${id}": end_from needs an animated scene (animate: true)`);
      if (s.end_image || s.references || s.depends_on) lines.push(`config: scene "${id}": end_from cannot be combined with end_image, references or depends_on`);
    }
  });
  return lines.join('\n');
}

export function videoclipHandlers({ db, save, ts }) {
  const store = () => (db.videoclip ??= { chops: {}, made: {}, cache: {} });
  const songs = () => LIBRARY_SONGS;

  /** The song a path names, or the refusal the server makes. */
  function songOf(params) {
    const { id, track } = params;
    const variant = Number(params.variant);
    const inProject = songs().filter((s) => s.project === id);
    if (!inProject.length) return db.projects[id] === undefined ? err(404, 'not_found', `project "${id}" not found`) : refuse(`project ${id} is not a music project`);
    const song = inProject.find((s) => s.track_id === track && s.variant === variant);
    if (!song) return refuse(`track ${track} has no version ${variant} among the songs of the project`);
    const key = `${id}/${track}/${variant}`;
    return { song, key, folder: `out/chop/${track}_v${variant + 1}` };
  }
  const bad = (r) => Array.isArray(r);
  const entry = (key) => (store().chops[key] ??= {});

  // ------------------------------------------------------------ the chop
  /** Seconds of silence the library songs end with: the first version of the first song has a quiet tail, to show the choice. */
  const silentTail = (song) => (song.project === 'demo-musica' && song.variant === 0 ? 3.2 : 0);

  /** The newest music-motion piece made from the song whose words were heard, or `null`. */
  const heardPieceOf = (song) =>
    Object.values(db.pieces ?? {})
      .filter((r) => r.source?.project === song.project && r.source.track_id === song.track_id && r.source.variant === song.variant && ['heard', 'heard-voice', 'edited'].includes(r.song_map?.words_source))
      .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))[0] ?? null;

  function makeChop({ song, folder }, body = {}) {
    const way = body.way ?? 'auto';
    if (!['auto', 'line', 'section', 'fixed'].includes(way)) return refuse(`way "${way}" is not auto, line, section or fixed`);
    if (body.audio !== undefined && !['aac', 'pcm'].includes(body.audio)) return refuse(`audio "${body.audio}" is not aac or pcm`);
    if (way === 'fixed' && !(body.every_seconds >= 1 && body.every_seconds <= 600)) return refuse('every_seconds (1 to 600) is required with way fixed');
    const min = body.min_seconds ?? 4;
    const max = body.max_seconds ?? 8;
    if (min <= 0 || max < min) return refuse('min_seconds and max_seconds are not valid limits');
    const tail = body.tail ?? 'trim';
    if (!['trim', 'outro'].includes(tail)) return refuse(`tail "${tail}" is not trim or outro`);
    const fps = body.fps ?? FPS;
    const size = body.size ?? '1280x720';
    if (!/^\d+x\d+$/.test(size) || size.split('x').some((n) => Number(n) % 2)) return refuse(`size ${size}: width and height must be even`);
    const rate = 44100;
    const total = song.audio_seconds;
    const silence = silentTail(song);
    const sound = silence ? total - silence : total;
    const cutTo = silence && tail === 'trim' ? sound : total;
    const target = way === 'fixed' ? body.every_seconds : body.target_seconds ?? (min + max) / 2;
    const count = Math.max(1, Math.round((silence && tail === 'outro' ? sound : cutTo) / target));
    const len = (silence && tail === 'outro' ? sound : cutTo) / count;
    const sections = ['intro', 'verse-1', 'chorus', 'verse-2', 'chorus', 'outro'];
    const words = heardPieceOf(song);
    const badged = (i) => words !== null && (words.hearings ?? 0) < 2 && count >= 4 && i % 4 === 3;
    const pieces = [];
    for (let i = 0; i < count; i++) {
      const start = round(i * len);
      const end = round(i === count - 1 ? (silence && tail === 'outro' ? sound : cutTo) : (i + 1) * len);
      const frames = Math.round((end - start) * fps);
      const section = sections[Math.min(sections.length - 2, Math.floor((i / count) * (sections.length - 1)))];
      pieces.push({
        n: i + 1, file: `${String(i + 1).padStart(3, '0')}.mp4`, audio: `${String(i + 1).padStart(3, '0')}.wav`, start, end, seconds: round(frames / fps), frames,
        from_sample: Math.round(start * rate), to_sample: Math.round(end * rate), section, cut: i === 0 ? 'start' : way === 'fixed' ? 'beat' : 'line',
        lines: words ? [{ text: `Line ${i + 1} of the song`, start, end: round(end - 0.4), heard: badged(i) ? 'doubtful' : 'yes' }] : [], words: [],
        ...(badged(i) ? { doubtful: true } : {}),
      });
    }
    if (silence && tail === 'outro') {
      const start = round(sound);
      const frames = Math.round(silence * fps);
      pieces.push({ n: pieces.length + 1, file: `${String(pieces.length + 1).padStart(3, '0')}.mp4`, audio: `${String(pieces.length + 1).padStart(3, '0')}.wav`, start, end: round(total), seconds: round(frames / fps), frames, from_sample: Math.round(start * rate), to_sample: Math.round(total * rate), section: 'outro', cut: 'silence', outro: true, lines: [], words: [] });
    }
    const trimmed = silence > 0 && tail === 'trim';
    const manifest = {
      version: 1, song: song.title, seconds: trimmed ? round(sound) : total, samples: Math.round((trimmed ? sound : total) * rate), rate, channels: 2, size, fps, container: body.audio === 'pcm' ? 'mov' : 'mp4',
      audio_codec: body.audio === 'pcm' ? 'pcm_s16le' : 'aac', preview: 'preview.mov',
      cut: {
        by: words ? 'song_map' : 'beats', way, min_seconds: way === 'auto' ? min : 0, max_seconds: way === 'auto' ? max : 0, snapped: pieces.length - 1,
        notes: [words ? `The words come from the song's map: ${pieces.length} pieces of about ${round(len)} s.` : `The words of this song were not heard, so the cuts follow the beats and the loudness: hear the words of a music-motion piece of the song first.`, ...(silence ? [`The song ends with ${silence} s of silence: ${trimmed ? 'it is left out' : 'it is kept as the last piece'}.`] : [])],
        ...(silence ? { silence: { tail_seconds: silence, tail_from_sample: Math.round(sound * rate), trimmed, song_samples: Math.round(total * rate), threshold_db: -50 } } : {}),
      },
      checks: { samples: true, wavs: true, mp4s: true, preview: true },
      pieces,
    };
    return { folder, ...(words ? { words_piece: words.id } : {}), manifest };
  }

  // ------------------------------------------------------------ the direction
  const directionOf = (c) => ({ folder: c.chop.folder, direction: { ...(c.treatment ? { treatment: c.treatment } : {}), pieces: c.prompts ?? [] }, written: (c.prompts ?? []).length, pieces: c.chop.manifest.pieces.length });
  const needChop = (key) => (store().chops[key]?.chop ? null : err(404, 'not_found', 'the song has not been chopped'));

  const castChanged = (c) => {
    if (c.treatment) delete c.treatment.cast_approved;
  };
  const memberOf = (c, name) => c.treatment?.cast?.find((m) => m.name === name);

  const makeTreatment = (c, body) => {
    const idea = (body?.idea ?? '').trim();
    return {
      logline: idea ? `A video that follows your idea: ${idea}` : 'A lonely runner crosses a city in the rain, chased by his own memories.',
      look: { palette: 'electric blue, neon pink, silver, black', lens: '35 mm anamorphic', era: '1980s retro future', grain: 'film grain' },
      arc: 'Verses: the runner alone in the rain. Choruses: the crowd of lights joins him.',
      cast: [{ name: 'Evan', description: 'A tall young man with short dark hair and a silver jacket', singer: true }, { name: 'Mara', description: 'A woman with a red coat and an umbrella of light' }],
      by: 'director', approved: false, ...(body?.provider ? { provider: body.provider } : {}), ...(body?.model ? { model: body.model } : {}),
    };
  };

  const writePrompts = (c, only) => {
    const t = c.treatment;
    const style = `${t.look.palette}; ${t.look.era}; ${t.look.grain}; ${t.look.lens}`;
    const have = new Map((c.prompts ?? []).map((p) => [p.from_sample, p]));
    const fallback = process.env.MOCK_VIDEOCLIP_FALLBACK === '1';
    c.prompts = c.chop.manifest.pieces.map((p, i) => {
      const before = have.get(p.from_sample);
      if (only && before) return before;
      const member = t.cast[i % 3 === 0 ? 0 : (i % 3) - 1] ?? t.cast[0];
      const shows = !p.outro && i % 3 !== 2;
      const by = fallback && i % 4 === 3 ? 'fallback' : 'director';
      return {
        from_sample: p.from_sample, to_sample: p.to_sample,
        image_prompt: `${member.name} runs through a neon-lit street, piece ${p.n}. Style: ${style}.`,
        video_prompt: `${member.name} moves through the rain, the camera follows in a slow tracking shot.`,
        camera: i % 2 ? 'slow dolly orbit' : 'slow tracking shot', shot_size: i % 2 ? 'medium' : 'wide', energy: p.section === 'chorus' ? 'high' : 'low',
        cast: shows ? (process.env.MOCK_VIDEOCLIP_GROUP_SHOT === '1' && i === 0 ? t.cast.map((x) => x.name) : [member.name]) : [], singer_on_camera: shows && member.singer === true, continuity_note: i ? `Goes on from piece ${p.n - 1}.` : 'Opens the video.', by,
        ...(by === 'fallback' ? { note: 'the model did not answer in time' } : {}),
      };
    });
    const fb = c.prompts.filter((p) => p.by === 'fallback').length;
    return { ...directionOf(c), ...(fb ? { fallback: fb, review: fb, suggestion: 'Route the assistant task to a larger model.' } : {}) };
  };

  // ------------------------------------------------------------ the project
  /** The scenes of a piece and what the continuity does to them. */
  function plan(c, body, ideogram = false) {
    const continuity = body.continuity ?? 'look';
    const t = c.treatment;
    const pieces = c.chop.manifest.pieces;
    const out = [];
    const scenes = [];
    const limit = body.chain_clips > 0 ? body.chain_clips : CHAIN_CLIPS;
    const warnings = [];
    let chain = 0; // the clips of the chain in course
    let lastClip = null;
    const sections = [];
    pieces.forEach((p, i) => {
      const choice = body.pieces?.[String(p.n)] ?? {};
      const kind = choice.kind ?? (p.outro ? 'black' : 'generated');
      const prompt = c.prompts?.[i];
      const shown = kind === 'generated' && continuity !== 'look' ? (prompt?.cast?.[0] ?? (prompt ? undefined : i % 3 === 0 ? t.cast[0].name : undefined)) : undefined;
      // the members a shot names: Ideogram redraws every one (the first picture is `retouch`, the rest `retouch_refs`), Kontext and Qwen only the first
      const named = shown ? (prompt?.cast?.length ? prompt.cast : [shown]) : [];
      const others = named.slice(1);
      if (others.length && !ideogram) warnings.push(`piece ${p.n} shows ${named.join(', ')} but the editing model redraws one picture: ${others.join(', ')} left out`);
      const count = kind === 'generated' ? Math.max(1, Math.ceil(p.seconds / CLIP_SECONDS)) : kind === 'picture' && p.seconds > 4 ? Math.ceil(p.seconds / 4) : 1;
      const ids = Array.from({ length: count }, (_, k) => sceneId(p.n, k));
      const frames = Math.round(p.seconds * FPS);
      const piece = { n: p.n, kind, lyrics: choice.lyrics ?? body.lyrics ?? (p.outro ? 'none' : 'none'), scenes: ids, ...(kind === 'generated' ? { frames: Math.min(49, Math.ceil(frames / count)), parts: count } : {}), seconds: p.seconds };
      if (prompt?.singer_on_camera || (kind === 'generated' && i % 3 === 2)) piece.singer = true;
      if (p.outro) piece.outro = true;
      const keyframes = continuity === 'keyframes';
      const goesOn = continuity === 'continuous' && kind === 'generated' && !shown && lastClip && !p.outro;
      const continues = goesOn && chain < limit ? lastClip : null;
      if (goesOn && !continues) warnings.push(`piece ${p.n} starts again from its own picture: the chain before it had ${chain} clips (chain_clips ${limit})`);
      if (shown) piece.cast = ideogram ? named.join(', ') : shown;
      if (continues) piece.continues = continues;
      chain = kind !== 'generated' ? 0 : continues ? chain + count : count;
      if (continuity === 'continuous' && kind === 'generated') piece.chain_clips = chain;
      lastClip = kind === 'generated' ? ids[ids.length - 1] : null;
      ids.forEach((id, k) => {
        const s = { id, prompt: shown && (k === 0 || keyframes) ? `Redraw this person, ${shown}, in this scene, keeping exactly the same face, hair, build and clothes: ${prompt?.image_prompt ?? p.section}` : prompt?.image_prompt ?? `A scene for ${p.section}`, animate: kind === 'generated', seed: 1000 + p.n, silence_seconds: round(p.seconds / count) };
        if (kind === 'generated') s.motion_prompt = prompt?.video_prompt ?? 'The camera moves slowly.';
        if (keyframes) {
          // key frames: every clip draws its own first picture (the cast member redrawn) and none depends on another; `end_from` is set below
          if (shown) s.retouch = `cast-${slug(shown)}.png`;
        } else if (k === 0 && shown) s.retouch = `cast-${slug(shown)}.png`;
        else if (k > 0) s.depends_on = ids[k - 1];
        else if (continues) s.depends_on = continues;
        if (ideogram && s.retouch && others.length) s.retouch_refs = others.map((n) => `cast-${slug(n)}.png`);
        if (kind === 'clip') s.clip = choice.clip ?? 'clip.mp4';
        scenes.push(s);
      });
      out.push(piece);
      sections.push({ ids, kind, section: p.section });
    });
    if (continuity === 'continuous' && ideogram) warnings.push('the chained frames are not refreshed: only Kontext and Qwen-Image-Edit refresh them with the reference');
    if (continuity === 'keyframes') {
      // every generated clip of a section ends on the first picture of the next clip of the section, across pieces; the last clip of a section, and a clip before a piece that is not generated, ends on nothing
      const sceneOf = (id) => scenes.find((x) => x.id === id);
      sections.forEach((cur, i) => {
        const next = sections[i + 1];
        cur.ids.forEach((id, k) => {
          const target = k < cur.ids.length - 1 ? cur.ids[k + 1] : cur.kind === 'generated' && next?.kind === 'generated' && next.section === cur.section ? next.ids[0] : null;
          if (target && cur.kind === 'generated') sceneOf(id).end_from = target;
        });
        if (cur.kind === 'generated' && next?.kind === 'generated' && next.section === cur.section) {
          out[i].ends_on = next.ids[0];
          out[i + 1].continues = cur.ids[cur.ids.length - 1];
        }
      });
    }
    return { pieces: out, scenes, warnings };
  }

  // What the server completes in the base of the project when the base leaves it empty (the files of LTX 2.3 installed on the machine); what the base writes itself wins.
  const LTX_FILES = {
    diffusion_model: 'models/video/ltx-2.3-22b-distilled_transformer.safetensors',
    llm: 'models/text/gemma-3-12b-it-qat.safetensors',
    vae: 'models/video/ltx-2.3-22b-distilled_video_vae.safetensors',
    audio_vae: 'models/video/ltx-2.3-22b-distilled_audio_vae.safetensors',
    connectors: 'models/video/ltx-2.3-22b-distilled_embeddings_connectors.safetensors',
  };
  /** The output file and the animation files of the project: the base's own, or the server's completion with one `"<field> was not set: <value>"` warning for each. */
  function completed(base, id) {
    let given = {};
    try {
      const parsed = loadYaml(base);
      if (parsed && typeof parsed === 'object') given = parsed;
    } catch {
      // a base that is not YAML is the validation of the real server's; the mock keeps what it can
    }
    const warnings = [];
    const file = given.output?.file || `out/${id}.mp4`;
    if (!given.output?.file) warnings.push(`output.file was not set: ${file}`);
    const engine = given.defaults?.animate?.engine || 'ltx-2.3';
    const animate = { engine };
    if (engine === 'ltx-2.3') {
      for (const [field, path] of Object.entries(LTX_FILES)) {
        animate[field] = given.defaults?.animate?.[field] || path;
        if (!given.defaults?.animate?.[field]) warnings.push(`defaults.animate.${field} was not set: ${path}`);
      }
    }
    return { file, animate, warnings };
  }

  const yamlOf = (id, scenes, retouch, ideogram = false, base = { file: `out/${id}.mp4`, animate: { engine: 'ltx-2.3' } }, drawn = 'models/krea-2-turbo.safetensors', lyricsIn = false) => {
    const q = (v) => JSON.stringify(v);
    const lines = [`project: ${id}`, 'output:', '  mode: video', `  file: ${base.file}`, 'defaults:', '  resolution: 768x416', '  model_set:', `    diffusion_model: ${drawn}`, '  animate:', ...Object.entries(base.animate).map(([k, v]) => `    ${k}: ${v}`)];
    if (retouch && ideogram) lines.push('  retouch:', '    model_set:', '      ideogram: true', '      edit: true', '      diffusion_model: models/ideogram_4.6-Q4_K_M.gguf', '      llm: models/Qwen3-VL-8B-Instruct-Q4_K_M.gguf', '      vae: models/flux2-vae.safetensors', '      cfg_scale: 1', '    steps: 12');
    else if (retouch) lines.push('  retouch:', '    steps: 20');
    if (lyricsIn) lines.push('subtitles:', '  file: lyrics.ass');
    lines.push('scenes:');
    for (const s of scenes) {
      lines.push(`  - id: ${s.id}`, `    prompt: ${q(s.prompt)}`);
      for (const k of ['seed', 'silence_seconds']) lines.push(`    ${k}: ${s[k]}`);
      lines.push(`    animate: ${s.animate}`);
      for (const k of ['motion_prompt', 'retouch', 'depends_on', 'end_from', 'clip']) if (s[k]) lines.push(`    ${k}: ${q(s[k])}`);
      if (s.retouch_refs?.length) lines.push('    retouch_refs:', ...s.retouch_refs.map((r) => `      - ${q(r)}`));
    }
    return `${lines.join('\n')}\n`;
  };

  function makeProject(ctx, params, body) {
    const found = songOf(params);
    if (bad(found)) return found;
    const missing = needChop(found.key);
    if (missing) return missing;
    const c = entry(found.key);
    const continuity = body?.continuity ?? 'look';
    if (!['look', 'cast', 'continuous', 'keyframes'].includes(continuity)) return refuse(`continuity "${continuity}" is not look, cast, continuous or keyframes`);
    if (typeof body?.yaml !== 'string') return err(400, 'invalid_request', 'yaml is required');
    for (const [n, choice] of Object.entries(body.pieces ?? {})) {
      if (choice.clip_audio && choice.kind !== 'clip') return refuse(`piece ${n}: clip_audio only applies to a piece of kind clip`);
      if (choice.kind && !['generated', 'picture', 'clip', 'motion', 'black'].includes(choice.kind)) return refuse(`piece ${n}: kind "${choice.kind}" is not generated, picture, clip, motion or black`);
      if (choice.lyrics && !['none', 'subtitle', 'karaoke'].includes(choice.lyrics)) return refuse(`piece ${n}: lyrics "${choice.lyrics}" is not none, subtitle or karaoke`);
    }
    if (continuity !== 'look') {
      if (!c.treatment) return refuse(`continuity ${continuity} needs the treatment of the video: write it and its cast first`);
      const lacking = c.treatment.cast.find((m) => !m.reference);
      if (lacking) return refuse(`the cast member "${lacking.name}" has no reference picture yet: generate it or upload yours`);
      if (!c.treatment.cast_approved) return refuse('the reference pictures of the cast are not approved yet: look at them and approve them');
      if (process.env.MOCK_NO_EDIT_MODEL === '1') return refuse('no editing model is installed that fits this machine: add FLUX.1 Kontext or Qwen-Image-Edit in Models');
    }
    const asked = body.retouch_engine ?? '';
    if (!['', 'ideogram', 'kontext'].includes(asked)) return refuse(`retouch_engine "${asked}" is not empty, ideogram or kontext`);
    if (continuity !== 'look' && asked === 'ideogram') {
      if (!ideogramInstalled(db)) return refuse('Ideogram 4.6 is not installed: add it in Models');
      if (!ideogramState(db).accepted) return refuse('Ideogram 4.6 cannot be used: its licence is not accepted on this server (accept_licence when its catalog entry is downloaded)');
    }
    // Ideogram when asked for or, left to the server, when it is ready (but `continuous` keeps Kontext, which is the one that refreshes the chained frames)
    const ideogram = continuity !== 'look' && (asked === 'ideogram' || (asked === '' && ideogramReady(db) && continuity !== 'continuous'));
    if (body.chain_clips !== undefined && !(Number.isInteger(body.chain_clips) && body.chain_clips >= 0)) return refuse('chain_clips must be a whole number, zero or more');
    const { pieces, scenes, warnings: chainWarnings } = plan(c, body, ideogram);
    const problems = configProblems(scenes);
    if (problems) return refuse(problems);
    const base = completed(body.yaml, body.id ?? 'preview');
    const warnings = [...chainWarnings, ...base.warnings];
    for (const p of pieces) if (p.kind === 'picture' && p.seconds > 4) warnings.push(`piece ${p.n}: a picture of ${p.seconds} s is cut into shots of at most 4 s`);
    const unwritten = pieces.filter((p) => p.kind === 'generated' && !c.prompts?.[p.n - 1]);
    if (unwritten.length && !c.treatment?.approved) warnings.push(`the treatment is not approved: ${unwritten.length} piece(s) were made from the fallback`);
    let shotStart = 0;
    const shots = [];
    for (const p of pieces) {
      if (p.kind !== 'generated') {
        shotStart = round(shotStart + p.seconds);
        continue;
      }
      const each = p.seconds / p.scenes.length;
      p.scenes.forEach((id, k) => {
        shots.push({ scene: id, piece: p.n, start: round(shotStart + k * each), end: round(shotStart + (k + 1) * each), ...(p.singer ? { singer: true } : {}) });
      });
      shotStart = round(shotStart + p.seconds);
    }
    const yaml = yamlOf(body.id ?? 'preview', scenes, continuity !== 'look', ideogram, base, body.image_model ? `models/${body.image_model}.safetensors` : undefined, pieces.some((q) => q.lyrics && q.lyrics !== 'none'));
    const answer = { yaml, pieces, ...(warnings.length ? { warnings } : {}), lyrics_file: false, shots };
    if (body.dry_run) return [200, answer];
    if (!body.id || !/^[a-z0-9-]{1,64}$/.test(body.id)) return err(400, 'invalid_request', 'invalid project id');
    if (db.projects[body.id]) return err(409, 'conflict', `project "${body.id}" already exists`);
    db.projects[body.id] = yaml;
    db.updated[body.id] = ts();
    store().made[body.id] = { song: found.key, pieces: pieces.map((p) => ({ n: p.n, scenes: p.scenes, kind: p.kind, seconds: p.seconds })), shots };
    store().cache[body.id] = 480_000_000 + scenes.length * 1_500_000;
    save();
    return [201, { ...answer, id: body.id }];
  }

  // ------------------------------------------------------------ the cache
  const hasRun = (id) => db.runs.some((r) => r.project === id && ['queued', 'running'].includes(r.state));
  const cacheOf = (id) => store().cache[id];
  const clean = (id, unused) => {
    const had = store().cache[id] ?? 0;
    const freed = unused ? Math.round(had * 0.3) : had;
    store().cache[id] = had - freed;
    return { files: freed ? Math.ceil(freed / 4_000_000) : 0, freed_bytes: freed, cache_bytes: store().cache[id] };
  };

  const base = '/api/projects/{id}/songs/{track}/{variant}/chop';
  const handlers = {
    [`POST ${base}`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      // A chop that keeps the cuts and the lines made by hand answers the chop as it is (the mock cuts one way only); without `keep_edits` the new chop starts from the lines as heard.
      if (body?.keep_edits && (c.chop?.manifest.cut.edited || c.chop?.manifest.cut.lines_edited)) return [200, c.chop];
      const made = makeChop(found, body ?? {});
      if (bad(made)) return made;
      const keepPrompts = c.chop && c.prompts ? c.prompts.filter((p) => made.manifest.pieces.some((q) => q.from_sample === p.from_sample && q.to_sample === p.to_sample)) : [];
      c.chop = made;
      c.prompts = keepPrompts.length ? keepPrompts : undefined;
      save();
      return [200, made];
    },
    [`POST ${base}/edit`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const missing = needChop(found.key);
      if (missing) return missing;
      const c = entry(found.key);
      const done = editManifest(c.chop.manifest, body);
      if (bad(done)) return done;
      // The prompts of the pieces whose limits did not change are kept, as the server does.
      const keep = (c.prompts ?? []).filter((p) => done.manifest.pieces.some((q) => q.from_sample === p.from_sample && q.to_sample === p.to_sample));
      c.chop = { folder: c.chop.folder, manifest: done.manifest };
      c.prompts = keep.length ? keep : undefined;
      save();
      return [200, { folder: c.chop.folder, wrote: done.wrote, manifest: done.manifest }];
    },
    [`POST ${base}/lines`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const missing = needChop(found.key);
      if (missing) return missing;
      const c = entry(found.key);
      const done = editLines(c.chop.manifest, body);
      if (bad(done)) return done;
      c.chop = { folder: c.chop.folder, manifest: done.manifest };
      save();
      return [200, { folder: c.chop.folder, wrote: done.wrote, manifest: done.manifest }];
    },
    [`GET ${base}/direction`]: ({ params }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      return needChop(found.key) ?? [200, directionOf(entry(found.key))];
    },
    [`POST ${base}/treatment`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const missing = needChop(found.key);
      if (missing) return missing;
      const c = entry(found.key);
      c.treatment = makeTreatment(c, body);
      c.prompts = undefined;
      save();
      return [200, directionOf(c)];
    },
    [`PUT ${base}/treatment`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const missing = needChop(found.key);
      if (missing) return missing;
      if (!body?.logline?.trim() || !body?.look?.palette?.trim() || !body?.arc?.trim()) return refuse('a treatment needs a logline, a palette and an arc');
      const c = entry(found.key);
      const before = c.treatment?.cast ?? [];
      const cast = (body.cast ?? []).map((m) => {
        const kept = before.find((b) => b.name === m.name);
        return { name: m.name, description: m.description ?? '', ...(m.singer ? { singer: true } : {}), ...(kept?.reference ? { reference: kept.reference, reference_source: kept.reference_source, ...(kept.reference_model ? { reference_model: kept.reference_model } : {}), ...(kept.reference_prompt ? { reference_prompt: kept.reference_prompt } : {}) } : {}) };
      });
      const same = cast.length === before.length && cast.every((m, i) => m.name === before[i].name && m.description === before[i].description);
      const changed = ['logline', 'arc'].some((k) => body[k] !== c.treatment?.[k]) || JSON.stringify(body.look) !== JSON.stringify(c.treatment?.look);
      c.treatment = { ...(c.treatment ?? {}), logline: body.logline, look: body.look, arc: body.arc, cast, by: changed ? 'user' : (c.treatment?.by ?? 'user'), approved: body.approved === true, ...(same && c.treatment?.cast_approved ? { cast_approved: true } : {}) };
      save();
      return [200, directionOf(c)];
    },
    [`POST ${base}/cast/{name}/reference`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      const member = memberOf(c, params.name);
      if (!member) return err(404, 'not_found', `the cast has no member "${params.name}"`);
      if (!c.treatment) return err(409, 'conflict', 'the song has no treatment yet');
      // `prompt` replaces the description, is kept in the member, an absent one starts from the kept one and `""` forgets it
      const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : undefined;
      const text = prompt === undefined ? (member.reference_prompt ?? '') : prompt;
      if (!text && !(member.description ?? '').trim()) return refuse('the member has no description and no text to draw from');
      // `model` is the id of an image model that can draw from a text; empty or absent is the best one installed (the kept model is not reused)
      const models = imageModelsWithLicences(db, ideogramModelsOf(db, IMAGE_MODELS));
      const drawing = NO_CAST_MODELS ? [] : models.filter((m) => m.text_to_image === true);
      const asked = typeof body?.model === 'string' ? body.model : '';
      const chosen = asked ? models.find((m) => m.id === asked) : (drawing.find((m) => m.default && m.available) ?? drawing.find((m) => m.available));
      if (asked && !chosen) return refuse(`"${asked}" is not an image model: use one of the identifiers of GET /api/generation/options`);
      if (chosen && asked && !drawing.includes(chosen)) return refuse(`${chosen.name} cannot draw a picture from a text alone`);
      if (!chosen) return err(503, 'unavailable', 'no image model can draw it now');
      if (!chosen.available) return refuse(`${chosen.name} cannot draw now: ${chosen.reason ?? 'it is not ready'}`);
      member.reference = `cast-${slug(member.name)}.png`;
      member.reference_source = 'generated';
      member.reference_model = chosen.id;
      if (text) member.reference_prompt = text;
      else delete member.reference_prompt;
      castChanged(c);
      save();
      return [200, directionOf(c)];
    },
    [`PUT ${base}/cast/{name}/reference`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      const member = memberOf(c, params.name);
      if (!member) return err(404, 'not_found', `the cast has no member "${params.name}"`);
      const type = (body?.type ?? '').split(';')[0];
      if (!PICTURES.includes(type)) return refuse('the picture must be a png, jpeg or webp');
      if (!body?.buffer?.length) return err(400, 'invalid_request', 'the body is empty');
      if (body.buffer.length > MAX_PICTURE) return err(413, 'payload_too_large', 'the picture is over 10 MB');
      member.reference = `cast-${slug(member.name)}.${type.split('/')[1]}`;
      member.reference_source = 'own';
      delete member.reference_model;
      castChanged(c);
      save();
      return [200, directionOf(c)];
    },
    [`GET ${base}/cast/{name}/reference`]: ({ params }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const member = memberOf(entry(found.key), params.name);
      if (!member?.reference) return err(404, 'not_found', `"${params.name}" has no reference picture`);
      return [200, PLACEHOLDER(), 'image/png', { 'Cache-Control': 'no-store' }];
    },
    [`POST ${base}/cast/approve`]: ({ params }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      if (!c.treatment) return refuse('continuity cast needs the treatment of the video: write it and its cast first');
      const lacking = c.treatment.cast.find((m) => !m.reference);
      if (lacking) return refuse(`the cast member "${lacking.name}" has no reference picture yet: generate it or upload yours`);
      c.treatment.cast_approved = true;
      save();
      return [200, directionOf(c)];
    },
    [`POST ${base}/prompts`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const missing = needChop(found.key);
      if (missing) return missing;
      const c = entry(found.key);
      if (!c.treatment?.approved) return refuse('the treatment is not approved yet: approve it before the prompts are written');
      const answer = writePrompts(c, body?.only_missing === true);
      save();
      return [200, answer];
    },
    [`PUT ${base}/prompts/{n}`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      const i = Number(params.n) - 1;
      if (!c.prompts?.[i]) return err(404, 'not_found', `the chop has no piece ${params.n}`);
      const next = { ...c.prompts[i], ...Object.fromEntries(['image_prompt', 'video_prompt', 'camera', 'singer_on_camera', 'continuity_note'].filter((k) => body?.[k] !== undefined).map((k) => [k, body[k]])), by: 'user' };
      if (!next.image_prompt?.trim() || !next.video_prompt?.trim()) return refuse('a piece needs an image prompt and a video prompt');
      c.prompts[i] = next;
      save();
      return [200, directionOf(c)];
    },
    [`POST ${base}/prompts/{n}/rewrite`]: ({ params, body }) => {
      const found = songOf(params);
      if (bad(found)) return found;
      const c = entry(found.key);
      const i = Number(params.n) - 1;
      if (!c.prompts?.[i]) return err(404, 'not_found', `the chop has no piece ${params.n}`);
      if ((body?.instruction ?? '').length > 600) return err(400, 'invalid_request', 'instruction: up to 600 characters');
      if (process.env.MOCK_VIDEOCLIP_REWRITE_502 === '1') return err(502, 'bad_gateway', 'the model could not write the piece');
      const said = (body?.instruction ?? '').trim();
      c.prompts[i] = { ...c.prompts[i], image_prompt: `${c.prompts[i].image_prompt}${said ? ` (${said})` : ''}`, by: 'director' };
      save();
      return [200, directionOf(c)];
    },
    [`POST ${base}/project`]: ({ params, body }) => makeProject(null, params, body ?? {}),
    // An estimate of a draft: about forty seconds a scene, less what the project's cache reuses.
    'POST /api/estimate': ({ body }) => {
      if (typeof body?.yaml !== 'string') return err(400, 'invalid_request', 'yaml is required');
      let doc;
      try {
        doc = yaml.load(body.yaml);
      } catch (e) {
        return refuse(`config: ${e.message}`);
      }
      const scenes = Array.isArray(doc?.scenes) ? doc.scenes.length : 0;
      const cached = body.project && db.runs.some((r) => r.project === body.project && r.state === 'succeeded') ? scenes : 0;
      return [200, { seconds: (scenes - cached) * 40, source: 'table', table_phases: scenes * 2, history_phases: 0, cached_phases: cached }];
    },
    'POST /api/projects/{id}/cache/clean': ({ params, body }) => {
      if (db.projects[params.id] === undefined) return err(404, 'not_found', `project "${params.id}" not found`);
      if (hasRun(params.id)) return err(409, 'conflict', 'the project has a run active or queued');
      return [200, { id: params.id, ...clean(params.id, body?.unused === true) }];
    },
    'POST /api/cache/clean': ({ body }) => {
      if (body?.all !== true) return err(400, 'invalid_request', 'all must be true');
      const projects = [];
      const skipped = [];
      let files = 0;
      let freed = 0;
      for (const id of Object.keys(store().cache)) {
        if (hasRun(id)) {
          skipped.push({ id, reason: 'the project has a run active or queued' });
          continue;
        }
        const r = clean(id, body.unused === true);
        if (r.freed_bytes) projects.push({ id, files: r.files, freed_bytes: r.freed_bytes });
        files += r.files;
        freed += r.freed_bytes;
      }
      return [200, { files, freed_bytes: freed, projects, skipped }];
    },
  };

  /** The pieces.json of a chop, as the artifacts route serves it: the manifest with the treatment and the prompts, or `null`. */
  const piecesJson = (project, folder) => {
    const key = Object.keys(store().chops).find((k) => k.startsWith(`${project}/`) && `out/chop/${k.split('/')[1]}_v${Number(k.split('/')[2]) + 1}` === folder);
    const c = key && store().chops[key];
    if (!c?.chop) return null;
    return { ...c.chop.manifest, ...(c.treatment ? { treatment: c.treatment } : {}), ...(c.prompts ? { prompts: c.prompts } : {}) };
  };

  // The song a project was made from (`song` of the project row, from `song_source` in the server), none for any other project.
  const songOfProject = (id) => {
    const made = store().made[id];
    if (!made) return undefined;
    const [project, ...rest] = made.song.split('/');
    const variant = Number(rest.pop());
    return { project, track: rest.join('/'), variant };
  };
  // A project that is thrown away takes with it what was kept of how it was made (the kind goes with it).
  const forget = (id) => {
    delete store().made[id];
    delete store().cache[id];
  };
  return { handlers, cacheOf, piecesJson, songOfProject, forget, made: (id) => store().made[id] };
}
