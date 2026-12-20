// A song the person already has, added to a music project (`POST /api/projects/{id}/songs/own`): an MP3 or WAV uploaded to the project's `sources/` that a run of
// only that track copies as it is. The mock keeps the uploaded music sources and the songs here, shows them in the project's manifest and in the library once the run
// ends, and appends the track to the project's scenes.yaml as the server does (`own_song`, `rights_confirmed`).

const err = (status, code, message, extra = {}) => [status, { error: { code, message, ...extra } }];

const AUDIO = /\.(mp3|wav|flac|m4a|ogg|opus|aac)$/i;
const VIDEO = /\.(mp4|mov|webm|mkv)$/i;
const TAKEN = /\.(mp3|wav)$/i;
/** How long the mock says a song is: it cannot measure the placeholder bytes. */
export const SECONDS = 31.5;

/** The id a track gets from its title (or the file name): letters, digits, `.`, `_` and `-`, starting with a letter or a digit. */
export function trackIdOf(title, source) {
  const slug = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
  return slug(title) || slug(String(source).replace(/\.[^.]+$/, '')) || 'song';
}

export function ownSongHandlers({ db, save, ts, parse, modeOf, hasActiveRun, previous, launch }) {
  db.ownSong ??= { sources: {}, songs: {} };
  const isMusic = (id) => db.projects[id] !== undefined && modeOf(parse(db.projects[id]).value) === 'music';
  const sourcesOf = (id) => (db.ownSong.sources[id] ??= {});
  const idsIn = (id) => new Set([...(parse(db.projects[id]).value?.tracks ?? []).map((t) => t.id), ...(db.ownSong.songs[id] ?? []).map((s) => s.track_id)]);

  return {
    // The uploads of a music project: an audio file (or a video, whose audio is taken) is kept so that the route can find it; the rest is the mock's usual answer.
    'GET /api/projects/{id}/sources': (ctx) => {
      const [status, base] = previous['GET /api/projects/{id}/sources'](ctx);
      if (!isMusic(ctx.params.id)) return [status, base];
      const mine = Object.entries(sourcesOf(ctx.params.id)).map(([name, f]) => ({ name, kind: 'audio', size: f.size, modified: f.modified }));
      return [status, { ...base, sources: [...(base?.sources ?? []).filter((s) => !(s.name in sourcesOf(ctx.params.id))), ...mine] }];
    },
    'PUT /api/projects/{id}/sources/{name}': (ctx) => {
      const { params, query, body } = ctx;
      if (!isMusic(params.id) || query.get('as') || !(AUDIO.test(params.name) || VIDEO.test(params.name))) return previous['PUT /api/projects/{id}/sources/{name}'](ctx);
      if (hasActiveRun(params.id)) return err(409, 'conflict', `project "${params.id}" has a run queued or active`);
      if (sourcesOf(params.id)[params.name]) return err(409, 'conflict', `the source "${params.name}" already exists`);
      sourcesOf(params.id)[params.name] = { size: body?.buffer?.length ?? 0, modified: ts() };
      save();
      return [201, { name: params.name }];
    },

    'POST /api/projects/{id}/songs/own': ({ params, body }) => {
      const id = params.id;
      if (db.projects[id] === undefined) return err(404, 'not_found', `project "${id}" not found`);
      if (!body || typeof body !== 'object') return err(400, 'invalid_request', 'the body is not valid JSON');
      if (body.rights_confirmed !== true) {
        return err(400, 'invalid_request', 'say that the song and its lyrics are yours or that you may use them: rights_confirmed has to be true', { reason: 'rights_confirmation_required' });
      }
      if (!isMusic(id)) return err(422, 'validation_failed', `project "${id}" is not a music project`);
      const source = typeof body.source === 'string' ? body.source : '';
      if (!source) return err(422, 'validation_failed', 'source: the name of an MP3 or WAV in the sources of the project');
      if (!sourcesOf(id)[source]) return err(422, 'validation_failed', `source: "${source}" is not in the sources of the project: upload it first`);
      if (!TAKEN.test(source)) {
        const named = /\.(flac|m4a|ogg|opus|aac)$/i.exec(source);
        return err(422, 'validation_failed', `source: only an MP3 or a WAV is taken${named ? ` (${named[1].toUpperCase()} is not)` : ''}: convert FLAC, M4A, OGG or Opus first`);
      }
      if (body.title !== undefined && (typeof body.title !== 'string' || body.title.length > 200)) return err(400, 'invalid_request', 'title: up to 200 characters');
      if (hasActiveRun(id)) return err(409, 'conflict', `project "${id}" has a run queued or active`);
      const taken = idsIn(id);
      let trackId = typeof body.track_id === 'string' && body.track_id ? body.track_id : '';
      if (trackId) {
        if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trackId)) return err(422, 'validation_failed', `track_id: "${trackId}" only allows letters, digits, ".", "_" and "-"`);
        if (taken.has(trackId)) return err(409, 'conflict', `track "${trackId}" already exists in project "${id}"`);
      } else {
        const base = trackIdOf(body.title, source);
        trackId = base;
        for (let n = 2; taken.has(trackId); n++) trackId = `${base}-${n}`;
      }
      const title = (body.title ?? '').trim() || source.replace(/\.[^.]+$/, '');
      const lyrics = typeof body.lyrics === 'string' ? body.lyrics : '';
      const instrumental = body.instrumental === true;
      // the track in scenes.yaml, as the server writes it
      const yaml = String(db.projects[id]);
      const block = [
        `  - id: ${trackId}`,
        `    title: ${JSON.stringify(title)}`,
        `    own_song: ${source}`,
        '    rights_confirmed: true',
        ...(instrumental ? ['    instrumental: true'] : []),
        ...(typeof body.vocal_language === 'string' && body.vocal_language ? [`    vocal_language: ${body.vocal_language}`] : []),
        ...(lyrics ? ['    lyrics: |', ...lyrics.split('\n').map((l) => `      ${l}`)] : []),
      ].join('\n');
      db.projects[id] = /^tracks:\s*\[\s*\]\s*$/m.test(yaml) ? yaml.replace(/^tracks:\s*\[\s*\]\s*$/m, `tracks:\n${block}`) : /^tracks:/m.test(yaml) ? `${yaml.replace(/\n*$/, '')}\n${block}\n` : `${yaml.replace(/\n*$/, '')}\ntracks:\n${block}\n`;
      const started = launch(id, trackId);
      if (started[0] !== 202) {
        db.projects[id] = yaml;
        return started;
      }
      const runId = started[1].run.id;
      (db.ownSong.songs[id] ??= []).push({
        key: `${id}/${trackId}/0`, project: id, track_id: trackId, variant: 0, seed: 0, title, ...(lyrics ? { lyrics } : {}), instrumental, ...(body.vocal_language ? { vocal_language: body.vocal_language } : {}),
        audio_seconds: SECONDS, file: `out/${id}/${trackId}.mp3`, favorite: false, generator: '', origin: 'own', generated_at: ts(), client: typeof body.client === 'string' ? body.client : 'unknown', run_id: runId,
        source, rights_confirmed_at: ts(),
      });
      save();
      return [202, { track_id: trackId, variant: 0, run_id: runId }];
    },
  };
}

/** The songs of the person that a run already copied: a song is listed once the run that makes it has succeeded. */
export function ownSongs(db, project) {
  const done = new Set((db.runs ?? []).filter((r) => r.state === 'succeeded').map((r) => r.id));
  const all = project ? db.ownSong?.songs?.[project] ?? [] : Object.values(db.ownSong?.songs ?? {}).flat();
  return all.filter((s) => done.has(s.run_id)).map(({ run_id, source, rights_confirmed_at, ...song }) => song);
}

/** `out/<project>/manifest.json` of a music project that holds songs of the person's: only those (the mock makes no others). Null when there are none. */
export function ownManifest(db, project) {
  const songs = ownSongs(db, project);
  if (songs.length === 0) return null;
  return {
    project,
    mode: 'music',
    generated_at: songs.at(-1).generated_at,
    tracks: songs.map((s) => ({
      track_id: s.track_id, variant: 0, effective_seed: 0, use_lm: false, caption: '', ...(s.lyrics ? { lyrics_requested: s.lyrics, lyrics_sung: s.lyrics } : {}), instrumental: s.instrumental,
      audio_seconds: s.audio_seconds, ...(s.vocal_language ? { vocal_language: s.vocal_language } : {}), synth_model: '', params: {}, file: s.file, title: s.title, origin: 'own',
    })),
  };
}
