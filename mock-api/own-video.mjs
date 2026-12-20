// A lyric video over a video of the person's (`POST /api/projects/{id}/songs/own-video`): one request that keeps the video's sound as a song of the project (through
// the own-song route), makes a music-motion piece over it and gives its script the video as one locked item. The mock cannot read a video: how long it is, whether it has
// sound and whether the words can be heard come from the file's name (`mudo*`: no sound; `noisy*`: the words cannot be heard) and `MOCK_OWN_VIDEO=noffmpeg` says there is no ffmpeg.

import { randomBytes } from 'node:crypto';
import { SECONDS } from './own-song.mjs';
import { PALETTES, PARTS, scriptOf, songMapOf } from './music-motion.mjs';

const err = (status, code, message, extra = {}) => [status, { error: { code, message, ...extra } }];
const VIDEO = /\.(mp4|mov|webm|mkv)$/i;
const STYLES = ['plain', 'highlight', 'karaoke'];
export const OWN_SCRIM = 0.15;

export function ownVideoHandlers({ db, save, ts, parse, modeOf, previous }) {
  db.ownVideo ??= { clips: {} };
  const isMusic = (id) => db.projects[id] !== undefined && modeOf(parse(db.projects[id]).value) === 'music';
  const clipsOf = (id) => (db.ownVideo.clips[id] ??= {});
  const newId = () => `api-mm-${ts().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomBytes(3).toString('hex')}`;

  return {
    'GET /api/projects/{id}/sources': (ctx) => {
      const [status, base] = previous['GET /api/projects/{id}/sources'](ctx);
      const mine = Object.entries(clipsOf(ctx.params.id)).map(([name, f]) => ({ name, kind: 'video', size: f.size, modified: f.modified }));
      if (!isMusic(ctx.params.id) || mine.length === 0) return [status, base];
      return [status, { ...base, sources: [...(base?.sources ?? []).filter((s) => !mine.some((m) => m.name === s.name)), ...mine] }];
    },
    // A video kept as a clip in a music project: the mock remembers it so the route can find it.
    'PUT /api/projects/{id}/sources/{name}': (ctx) => {
      const { params, query, body } = ctx;
      if (!isMusic(params.id) || query.get('as') !== 'clip' || !VIDEO.test(params.name)) return previous['PUT /api/projects/{id}/sources/{name}'](ctx);
      if (clipsOf(params.id)[params.name]) return err(409, 'conflict', `the source "${params.name}" already exists`);
      clipsOf(params.id)[params.name] = { size: body?.buffer?.length ?? 0, modified: ts() };
      save();
      return [201, { name: params.name }];
    },

    'POST /api/projects/{id}/songs/own-video': (ctx) => {
      const { params, body } = ctx;
      const id = params.id;
      if (db.projects[id] === undefined) return err(404, 'not_found', `project "${id}" not found`);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'invalid_request', 'the body is not valid JSON');
      if (body.rights_confirmed !== true) {
        return err(400, 'invalid_request', 'say that the video, its music and its lyrics are yours or that you may use them: rights_confirmed has to be true', { reason: 'rights_confirmation_required' });
      }
      if (!isMusic(id)) return err(422, 'validation_failed', `project "${id}" is not a music project`);
      const clip = typeof body.clip === 'string' ? body.clip : '';
      if (!clip || !clipsOf(id)[clip]) return err(422, 'validation_failed', `clip: "${clip}" is not a video kept in the sources of the project: upload it first`);
      if (body.verse_style !== undefined && !STYLES.includes(body.verse_style)) return err(422, 'validation_failed', `verse_style: "${body.verse_style}" is not one of ${STYLES.join(', ')}`);
      if (body.scrim !== undefined && !(typeof body.scrim === 'number' && body.scrim >= 0 && body.scrim <= 0.8)) return err(422, 'validation_failed', 'scrim: a number between 0 and 0.8');
      if (body.title !== undefined && (typeof body.title !== 'string' || body.title.length > 200)) return err(400, 'invalid_request', 'title: up to 200 characters');
      let preset;
      if (body.preset !== undefined) {
        preset = typeof body.preset === 'string' ? db.presets?.[body.preset] : undefined;
        if (!preset) return err(422, 'validation_failed', `preset ${JSON.stringify(body.preset)} does not exist: pick one of GET /api/music-motion/presets`);
      }
      if (process.env.MOCK_OWN_VIDEO === 'noffmpeg') return err(503, 'unavailable', 'ffmpeg is not installed on this machine: the sound of the video cannot be taken');
      if (/^mudo/i.test(clip)) return err(422, 'validation_failed', `clip "${clip}" has no sound: there is nothing to time the words on`);

      // the sound is kept as a WAV source named after the clip, with a number when the name is taken
      const taken = (name) => Object.hasOwn((db.ownSong.sources[id] ??= {}), name);
      const stem = clip.replace(/\.[^.]+$/, '');
      let wav = `${stem}.wav`;
      for (let n = 2; taken(wav); n++) wav = `${stem}-${n}.wav`;
      db.ownSong.sources[id][wav] = { size: clipsOf(id)[clip].size, modified: ts() };
      const title = (body.title ?? '').trim() || stem;
      const song = previous['POST /api/projects/{id}/songs/own']({
        params,
        body: { source: wav, title, ...(body.lyrics !== undefined ? { lyrics: body.lyrics } : {}), ...(body.instrumental ? { instrumental: true } : {}), ...(body.vocal_language ? { vocal_language: body.vocal_language } : {}), ...(body.track_id ? { track_id: body.track_id } : {}), rights_confirmed: true, ...(body.client ? { client: body.client } : {}) },
      });
      if (song[0] !== 202) {
        delete db.ownSong.sources[id][wav];
        return song;
      }
      const { track_id: trackId, run_id: runId } = song[1];
      const entry = (db.ownSong.songs[id] ?? []).find((s) => s.run_id === runId);
      if (entry) entry.own_video = clip;

      const seconds = SECONDS;
      const map = songMapOf({ key: `${id}/${trackId}/0`, audio_seconds: seconds, bpm: 100, lyrics: typeof body.lyrics === 'string' ? body.lyrics : '', instrumental: body.instrumental === true });
      const hear = body.transcribe !== false;
      let words_note;
      if (hear) {
        if (/^noisy/i.test(clip)) words_note = 'no words were heard in the song: the words keep their estimated times';
        else {
          map.words = map.words.map((w) => ({ ...w, heard: true, confidence: 0.8 }));
          map.words_estimated = false;
          map.words_source = 'heard';
        }
      }
      const design = preset ? preset.design : PALETTES[0];
      const over = PARTS.filter((p) => p.over_video && !p.manual).map((p) => p.name);
      const script = scriptOf(map, 'simple', design, over);
      script.video = [{ id: 'own-video', clip, start: 0, end: seconds, clip_start: 0, clip_speed: 1, scrim: body.scrim ?? OWN_SCRIM, locked: true }];
      const rec = {
        id: newId(),
        created_at: ts(),
        title,
        source: { project: id, track_id: trackId, variant: 0 },
        style: 'typographic',
        level: 'simple',
        fps: 30,
        width: 1280,
        height: 720,
        client: typeof body.client === 'string' ? body.client : 'unknown',
        adult: false,
        design: { design, source: preset ? 'preset' : 'fallback', edited: false },
        script,
        script_source: 'fallback',
        song_map: map,
        ...(preset ? { preset: preset.id } : {}),
        own_video: clip,
        backgrounds: { [clip]: { seconds, width: 1280, height: 720, fps: 30, size: clipsOf(id)[clip].size, source: 'own-video' } },
        verse_style: body.verse_style ?? 'karaoke',
      };
      db.pieces[rec.id] = rec;
      save();
      return [202, { track_id: trackId, piece_id: rec.id, run_id: runId, ...(words_note ? { words_note } : {}) }];
    },
  };
}
