# Mock API server

A copy of the `veritmo serve` API that starts in a second, with no GPU, no models and without the Go server.
It serves to develop and test **any dashboard** of this workspace.

```bash
npm install                      # una vez, en la raíz del repositorio
npm run mock                     # http://127.0.0.1:4667
node mock-api/server.mjs --spec http://servidor:4666/api/openapi.json   # con el contrato de un servidor en marcha
```

An Angular dashboard uses it with a proxy from `/api` to `http://127.0.0.1:4667`.

Options: `--spec <fichero o URL>` (by default, `contract/openapi.yaml` of this repository), `--port`, `--host`,
`--latency <ms>`, `--token <t>`, `--speed <n>` (the simulated runs go n times faster) and
`--persist <fichero.json>` (saves the state between starts; without it everything lives in memory).

## What it does

- **The routes come from the server's OpenAPI contract**: if the API changes, the mock follows it.
- **Stateful** (POST, PUT and DELETE change what the next GET returns): projects and their YAML, duplicating,
  runs (queue one at a time, cancel, delete, simulated SSE events) and settings.
- **Video generation and image retouching** (`generation.mjs`): `GET /api/generation/options`, `POST/GET/DELETE
  /api/generations` and `/api/image-edits`, with the same refusals as the server (duration, aspect ratio, quality,
  audio, model, `strength`, variants; `422`, and `503` for what this simulated machine cannot run: H3 and
  AnimateDiff). The state comes from the clock (queued, running with progress, done; `--speed` speeds it up) and a prompt with
  `[fail]` ends up failing. Its `run_id` is made up: there is no run in `/api/runs`.
- **Video editing and motion library** (`video-edit.mjs`): `GET /api/video-edits/options` (the seven
  tools; `depth` comes out unavailable, with its reason, and gives `503`), `POST/GET/DELETE /api/video-edits` (multipart with
  `request`, `video` and `image`) and `GET/POST/DELETE /api/motions` with their preview. The same refusals as the contract
  (setting out of limits, not a video, missing or surplus image, video and motion at the same time). The state comes from the clock;
  `[fail]` in the prompt of `extend`/`motion-control` or in the title of a motion ends up failing, and a video file
  with `long` or `empty` in its name is rejected when added as a motion. They still do not exist on the real server.
- **Stored motion pages** (`motion-pages.mjs`): `GET`, `PUT` and `POST .../generate` of `/api/projects/{id}/scenes/{scene}/motion`
  (a page per scene and overlay, kept in memory; generate writes a sample page with a timeline block) and
  `POST .../motion/revise`, which changes only that block from a request in words (slower, faster, a bounce on the title, stagger;
  anything else delays the entrances a little) and answers the page with `revised`. Refusals as the contract: `400` for an empty or
  over 1000 characters instruction, `404` for a missing project or page, `422` for a page without a block and for `[fail]` in the
  instruction; the stored page is untouched on a refusal.
- **3D models** (`models3d.mjs`, and the piece's own routes in `music-motion.mjs`): the library `/api/models3d/` (the six CC0 packs of the server's list, a sample
  of each one's models; an install is `installing` with a growing `progress` for `MOCK_MODELS_MS` ms (2000), then `installed`, and `MOCK_MODELS_FAIL=<pack>` makes
  that pack fail once; cancel, remove, import of a zip with its required licence: `422` with no `.glb`, `409` for an id in use; the catalog with `q`, `pack`, `tag`,
  `has_clips` and its page headers; thumbnails, with `kenney-retro-urban-kit` answering `503` as a pack with no preview does), the `model` kind of a project's sources
  (a `.glb` read as the server reads it: clips, triangles, the pictures it names; `POST .../sources/model` copies one of the library with its pictures as
  `<pack>--<picture>`) and the models of a piece (`GET`, `PUT`, `DELETE`, `POST .../models`, with `blender-models` in the catalog's features). A description that places a
  model is refused by its place: no project, a file that is not there, a clip it does not have, a picture it misses.
- **Video behind a piece** (`music-backgrounds.mjs`, with `video-background` in the catalog's features): each part says `over_video` (`sunburst` and `nebula` fill the frame and say `false`), a piece keeps backgrounds
  (`GET`/`POST .../backgrounds`, `PUT`/`DELETE .../backgrounds/{name}`, `GET .../{name}/file` with `Range`, `ETag` and `?ticket=`; every background plays the one placeholder video) copied from a `done` generation
  of this mock (`from: "generation:<id>"`) or uploaded (an MP4 or WebM by its first bytes), the script's `background` is checked like the server checks it (a clip the piece keeps, the part of it, `clip_speed` 0.25 to 4,
  `scrim` 0 to 0.8, no 3D piece, only `over_video` parts), `used_by` says which pieces of the saved script play a clip and deleting one that is played is `409`. A piece says `adult`; `adult: true` in the request or
  `?adult=true` on an upload is `422 content_not_allowed` unless `MOCK_ADULT=1`. What it does not do: a new proposal does not keep the videos (it writes a script without them), and the preview scenes carry no `background` (the contract does not describe it).
- **The kind `story` and the client of an import** (`server.mjs`): a project that has a story is listed with `kind: "story"` in `GET /api/projects` and `GET /api/storage` (derived: it goes with
  `DELETE .../story` and with the project, and a duplicate does not carry it); `GET /api/projects?kind=` takes a comma list of `story`, `videoclip`, `generation`, `image_edit`, `video_edit` and
  `model_generation` (OR between them, AND with `client`, `q` and the paging; another value is a `400` that names them; a managed kind lists the managed projects without
  `managed=include`; the animations of the music mode are not a kind, so none is listed with `?kind=`). `POST /api/import/confirm` takes `client` (`^[a-z0-9-]{1,32}$`, `422` and nothing created
  otherwise) and writes it as the project's `client:`, replacing the YAML's. There is no import of packages in the mock.
- **The kind `videoclip`** (`server.mjs`, `videoclip.mjs`): a project made from a chopped song (`POST …/chop/project`) is listed with `kind: "videoclip"` and `song` (`project`, `track`, `variant`) in `GET /api/projects` and with the kind in `GET /api/storage`; a project that also has a story is a `story` and keeps the `song`; it goes with the project (a new project with the same id is ordinary); `?kind=videoclip` works alone and in a list.
- **The story of a video project, up to its beats** (`story.mjs`): `GET`, `POST` and `DELETE /api/projects/{id}/story`, `PUT .../story/treatment` and `POST`/`PUT .../story/beats` with the state kept per project (and by `--persist`; `DELETE` is `204` with or without a story and takes the whole story away).
  `404`, `422` for a project that is not a video project, `400` for an empty text or one over 20000 characters, a mode that is not `narrative`/`timed`, a `timed` story without 10 to 600 seconds
  or a language that is not a code, `409` while a model writes in the project, and `503` with `MOCK_STORY=nomodel`. The director is a script of the text, deterministic: the cast is the
  capitalised words that are not common words (up to three, or a narrator), a gender only when the text says it right after the name (`Luna (female)`, `Teo (male)`, `(mujer)`, `(hombre)`), two
  places, a costume, a look and an arc; `[fallback]` in the text gives a plainer treatment marked `by: fallback`. Writing takes `MOCK_STORY_MS` ms (1500) over `--speed`; while it lasts `GET`
  says `working`. The treatment is saved as given (unknown fields too), with `by: user` when its content changed; approving needs a logline, a palette, an arc, a cast with a name for every member and a place (`422`);
  `cast_approved` is taken back when the cast or the costumes change, and a member kept by name keeps its picture. **Beats:** `POST .../story/beats` (`{provider?, model?}`) needs the approved treatment (`409`, also
  while a model writes) and a model (`503` with `MOCK_STORY=nomodel`), and the scripted director writes a beat for each place (the cast speaks in the first, the first member in the others, a line each) and a
  last one in silence with its `seconds`; for a `timed` story those seconds bring the plan near the asked length (2 to 120 s) and `plan.note` says when it still is more than 15 % off; `[fallback]` in the
  story gives a one-beat plan `by: fallback`, `[fault]` a beat whose speaker is not in it. `PUT .../story/beats` (`{beats, approved?}`) keeps the beats as given (unknown fields too), puts what the checks find
  (no action, a place that does not exist, more than four people, a speaker who is not in the beat, a line with no text or over 220 characters) in each beat's `review` and in `faults`, marks `by: user` when
  the content changed, and refuses `approved: true` with faults (or no beats) with a `422` that names them. Every answer carries `plan`, `shots` (a scene `b01`, `b02`… for each beat), `seconds`, `faults` and
  `warnings`; `next` is `beats`, `approve-beats` and `cast`; other places or other names in the cast take the approval of the beats back. The routes of the later steps are not simulated yet.
- **The cast and the costumes of the story** (`story.mjs`): `POST`, `PUT` and `GET .../story/cast/{name}/reference`, `POST .../story/costumes`, `GET .../story/costumes/{file}` and `POST .../story/cast/approve`, as the contract and Veritmo
  say. A drawing answers when it is made (`MOCK_STORY_DRAW_MS`, 600 ms, over `--speed`); `prompt` is kept in the member (`""` forgets it) and `model` is an `image_models` id (`422` with the server's sentence for another; `MOCK_CAST_MODELS=none`: `503`).
  A picture is a small generated portrait whose colours come from its file name (`cast-<name>-<seed>.png`), so every member and every drawing looks different; an own picture (`PUT`, png, jpeg or webp, up to 10 MB: `422`/`413`) is
  kept as it was sent. A new picture takes `cast_approved` back and forgets the costume pictures of that member. `POST .../costumes` needs the approved treatment (`409`) and a costume (`422`), skips the members with no reference and names them in `warnings`,
  reuses the picture of a costume whose reference and clothes did not change, shows `working` (task `costumes`) while it lasts and answers `503` with `MOCK_STORY_COSTUMES=none`; there is no route to delete a costume. `POST .../cast/approve` answers
  `422` with the first thing that lacks a picture, in the server's three sentences. `next` goes `cast` (a member has no picture, or the cast is not approved), `costumes` (a costume has none) and `voices` once approved; saving the treatment keeps the
  pictures of the members and costumes that are still there. The voices and the prompts (`story-voices.mjs`): `GET`/`POST`/`PUT .../story/voices` give each member who speaks an installed Piper voice of the story's language (the gender their card says; `missing` and `install` when the language has none; `MOCK_VOICES=none` installs none, a `POST /api/downloads` of `piper-es_ES-davefx-medium` or `piper-en_US-amy-medium` installs one; `PUT` replaces the whole map and refuses a member that is not in the cast, a voice that is not installed and a speaker it does not have with `422`), and once voices are given the shots are cut by how long the lines take (a shot over ten seconds is cut between lines, `b02a`, `b02b`…) and the prompts of a beat cut differently are taken away. `POST .../story/prompts` (`only_missing`, `only_review`, `provider`, `model`; `409` without approved beats, `503` with no model) writes each shot with the look at the end, never wide where someone speaks, by the director (`[prompts-fault]` in the story's text leaves the look out of the first shot: its `review`; `[prompts-fallback]` has the fallback write it), `PUT .../prompts/{scene}` marks `by: user` (`422` with no image prompt, `404` no shot) and `POST .../prompts/{scene}/rewrite` takes an instruction (`409` with no prompts, `422` for `[unusable]`); `POST /api/tts/preview` answers a short WAV (`404` for a voice that is not installed). `next` goes `voices` → `prompts` → `project`. The routes of the score and the film are not simulated yet.
- **The score and the film of the story** (`story.mjs`): `POST .../story/score` takes one of `{generate: true}` (a run id and a prompt, kept in the story as `score`), `{project, track, variant?}`, `{file}` or `{none: true}` (`409` before the treatment is approved, `400` for none or several); `MOCK_SCORE=noengine` leaves a generated score out with `score.left`. `POST .../story/project` (`dry_run`, `subtitles`, `lipsync`, `speech`, `image_model`, `retouch_engine`) answers the film (scenes, seconds, shots with their start and end, `warnings`, `score`, `score_left_out`) and `dry_run: true` makes nothing; `409` when the story is not ready or a run is queued or active, `422` for `speech: "model"` with `MOCK_STORY_LTX=none` and for an image model that is not one, `400` for a bad body. With `speech: "model"` lip sync is ignored and `warnings` says so. The film is then run with the ordinary `POST /api/projects/{id}/runs`; the run id of a generated score is not a run of the mock.
- **The reference voices** (`chatbox.mjs`): the library `GET /api/voices/chatbox` (the engines that have models, the service, the voices without their clip), `PUT /api/voices/chatbox/{id}` as `multipart/form-data` (`201` new, `200` replaced; `422` with no consent, a bad id, language or engine, a clip that is not audio or that lasts less than 3 or more than 30 seconds, said with its length; `413` over 32 MB; `503` when no engine has models or the service is stopped) and `DELETE`. The mock keeps no audio: a clip under 32 bytes is "not audio", the length is the `LEN=<seconds>` in its first bytes (ten seconds without it). `MOCK_CHATBOX=none|noservice|chatterbox|qwen3` chooses the engines with models (`noservice`: the service is not installed, `reason: no_service`), `MOCK_CHATBOX_GPU=cpu` makes the service run on the processor; the server never starts the service by itself: an upload or a preview with it stopped is `503` with `reason: not_running`, and only `POST /api/music/engines/chatbox/start` (and `stop`) change it (`GET /api/music/engines` has the entry `chatbox`). The voices view of a story has `offered.chatbox` (one for each engine with models, for the voices in the story's language), `PUT .../story/voices` takes `chatbox:<id>@<engine>` for any member (`422` if it is not in the library, its engine has no models or the speaker is not 0), the automatic choice never picks one, `POST /api/tts/preview` speaks one (`404`, `503`, `400`) and a story naming a voice that was deleted lists it in `missing_voices`.
- **Making 3D models** (`models3d-generation.mjs`): the engines `GET /api/models3d/engines` with the server's reasons and, for each, the `backends` (TripoSR and Stable Fast 3D run as a .NET service, the default, or in the
  Docker container, by one saved setting for both; the weights of Stable Fast 3D need the saved Hugging Face key whatever the backend), the setting `model3d_backend` and the block `model3d` of `GET /api/settings` (422 for another value and `no_docker`, 409 for an external service;
  what ran on the old backend stops), start and stop of each engine's own service (`starting` for `MOCK_MODEL3D_START_MS` ms), the install by backend and parts (`POST .../install` answers the plan with
  `backend` and `parts` (`service`, `image`, `weights`), `{confirm: true}` starts a job that runs its parts one after the other in about 1.5 x `MOCK_MODELS_MS` ms naming the one that runs, and
  `.../installs/{id}` with its cancel) and the generations `/api/models3d/generations` (a text as JSON or a picture as multipart: queued, running with the step `picture` and then `model`, done with the
  model in the pack `generated`; a text with the word `fail` ends failed; the refusals 400 naming the field, 413, 422, 503 with the engine's reason). The catalog also takes `source`, `engine` and
  `project` and its `q` looks in the text. `MOCK_MODEL3D` picks the machine: unset (TripoSR's service and weights there, stopped; sf3d without a key), `bare` (no weights, to see the install),
  `noservice` (neither the service nor the weights), `running` (TripoSR up) or `none` (no 3D service: 503); `MOCK_DOCKER=0` is a machine where Docker does not answer, `MOCK_MODEL3D_HOST=1` an external
  service, `MOCK_INSTALL_FAIL=<part>` makes that part fail once, `MOCK_MODEL3D_SF3D=ready` makes sf3d usable, `MOCK_NO_IMAGE_MODEL=1` is a machine with no image model and `MOCK_ADULT=1` a server that
  keeps adult content.
- **A machine without Blender:** `MOCK_BLENDER=missing npm run mock` reports `blender` as missing in `GET /api/environment` (the default is present, version 4.2.3), so the dashboards show nothing 3D.
- **A library that starts full:** `MOCK_PRELOADED_LIBRARY=1 npm run mock` starts with the packs `kenney-furniture-kit` and `kenney-mini-characters` installed and three models an engine made (`wooden-chest`, `red-sailboat`, `potted-cactus`); the public demo runs this way. Without it the library starts empty.
- **A server that does not serve model files:** `MOCK_MODEL_FILE=missing npm run mock` answers `404` for `GET /api/models3d/models/{pack}/{name}/file` (the default serves a sample `.glb` with the model's clips and about its triangles, with `ETag`, `304` and `Range`).
- **Projects of the mode `models3d`** (`models3d-project.mjs`): `output.mode: models3d` with `models:` and `defaults.models3d` is accepted and refused with the server's words (plain unique id, a prompt or an
  image and not both, 1000 characters, engine, detail, variants 1 to 4, scenes or tracks, the keys in another mode); a run goes through the entries (the phases `render` and `model3d`, `skipped` when not needed),
  leaves `out/<project>/<id>.glb` and `manifest.json` (served as artifacts), remakes only what a key says changed, copies each model into the pack `generated` with the project and the entry, and fails with the
  engine's reason when an engine cannot be used (`MOCK_MODEL3D=running` makes triposr usable). `GET /api/runs` and `GET /api/stats` take `mode` (alone or in a list; a mode that is none is a 400 that lists them).
- **Datasets of 3D models** (`models3d-dataset.mjs`, the assistant in `dataset-assist.mjs`): `POST /api/import/preview` with `mode: "models3d"` reads each tuple's text before the first marker as the prompt of one object and
  `Engine:`, `Detail:`, `Variants:`, `Seed:`, `Image:` and `Adult:` as one field each (ids made plain and unique with a warning, `rejected` naming the line, the prompt dropped for an `Image:` line, `Adult: true` a 422 `content_not_allowed`
  unless `MOCK_ADULT=1`); `POST /api/import/confirm` makes the project in the mode `models3d`; `POST /api/assist/dataset` with `mode: "models3d"` writes up to 12 objects alone (the sentence's objects, or three finishes of a single one;
  `picture` and `project` are a 400) and the prompt presets accept the kind `model3d`.
- **3D scene descriptions** (`blender-descriptions.mjs`): `POST /api/projects/{id}/blender/descriptions` (the "model" writes the example
  description of the server's tests, kept as `assets/titulo.scene.json`; with `revise` it adjusts the camera's lens by what the request says),
  `GET` and `PUT .../descriptions/{name}` (a save names each fault by its place in the JSON, for example `objects[1].keys[1].t: 7 is outside
  the scene (0 to 5 s)`) and `POST .../preview` (a placeholder PNG). Refusals as the contract: `400` for a bad name, an empty or over 2000
  characters idea, seconds outside 0.5 to 600 or a description that does not pass, `404` for a missing project or description, `422` for
  `[fail]` in the idea; a refused request leaves the stored description untouched. Kept in memory per project.
- **Realistic sample data** in `fixtures.mjs` for what a dashboard reads field by field and the contract does not detail:
  environment, settings, models and catalog, statistics, music engines, model paths, storage and resources
  of a run. If a screen comes out empty or broken, this is the place to add data.
- **The rest of the endpoints** answer with an example generated from their schema (lists, empty) and accept writes
  without effect.
- **Filler files:** the images, videos and songs of a project (`.../artifacts/...`) are a small PNG, MP4 and
  MP3, from `assets/`. Any other file gives 404.
- **Lists in pages** (`listing.mjs`): every list that declares `limit`, `offset`, `sort` and `q` answers them as the contract says, with
  `X-Total-Count` and `Link` (exposed to a browser through CORS) and a `400` that names the accepted sort fields. The sort fields are
  read from the contract's own text. Without any of the parameters a list answers every item as it always did.
- **What the server keeps in its database** (`database.mjs`, `data.mjs`, `catalog.mjs`): the version history of a project's definition
  (every save that changes it keeps the text it replaces; list, read and restore) and `PATCH` of its name, client and adult label; the song
  library with stars, `rescan` and playlists; the prompt presets (a bundled one is `403`), the providers with the routing of the tasks
  (`409` naming the task that still uses one, `consent_required` for a remote one), and the blocks of HyperFrames; and **`/api/data/*`**:
  the status, the import (`MOCK_DATA_FAIL=<entity>` makes the first import of that entity fail, `MOCK_IMPORT_MS` holds it so a second
  request meets the `409`; the entity `prompts` skips a file the first time, so cleaning it is refused until it is imported again), the
  cleaning of the files left behind and an export that is a real `.zip` (`zip.mjs`, with its own CRC-32).
- **The animation library** (`music-motion.mjs`): characters and backgrounds of the user's (CRUD; the program's are `403`; the drawings pass
  the library's checks: no script, `foreignObject`, event handler or outside link), parts of the user's made without a draft, what was learned
  from a reference, the details of a piece (`PATCH`), and the new optional fields (`repairs`, `fixed_copy`, `fallback_pieces`).
- **A mock with a lot in it:** `MOCK_BULK=170 npm run mock` adds 170 generated projects, songs and part drafts (a third of the drafts failed
  and every fourth is a scene written for a piece), so a screen that pages, filters or searches has something to work on. The data is the same
  every time (a seeded generator) and without the variable the sample data is exactly what it was.
- **Client labels** (`clients.mjs`): `GET /api/clients` (the labels in use, their counts per kind and their colour, newest use first), `PUT /api/clients/{name}`
- **`managed=all`** (`server.mjs`, `managed.test.mjs`): `include` and `all` on `/api/projects`, `/api/storage`, `/api/clips` and the library; `all` adds the pieces as rows (`kind: music_motion`, `project_kind` in the clips, a size in the storage), `include` never lists one and any other value is a `400` that names both. `PATCH` of a piece's `client` answers `409` while it is being drawn.
  (the colour kept, `null` for the default one worked out from the name) and the `PATCH {client}` of generations, image edits, video edits and 3D generations
  (`409` while the item runs). `MOCK_CLIENT_LABELS=1 npm run mock` labels the seed projects (`dashboard-full`, `other-app`, `claude-test`) and gives `claude-test` a colour.
- It starts with two projects: `demo` (video) and `demo-musica`.

- **Search for a missing file and the installed equivalent.** `POST /api/import/find` answers, for each file of a plan waiting for an address, up to three suggestions (the publisher's own first, a copy,
  a gated one) and a `note` when there are none or none is official; `sources` (`huggingface`, `civitai`; another name is `400`) chooses the site, every suggestion has `source` and a Civitai one `page`, `type`, `adult`, `sha256` and `needs_key` (with no `sources` Civitai is asked only for the files Hugging Face has nothing for; `MOCK_EDITION=public` is the edition that does not download from Civitai, and `PUT`/`DELETE /api/tokens/{service}` set the keys `GET /api/environment` reports); `MOCK_IMPORT_FIND=offline` is a Hugging Face that cannot be reached and `PUT /api/settings {import_search:false}` turns the lookup off
  (`GET /api/settings` carries `import_search`, true by default). In the `named` case the checkpoint carries `alternatives` and `POST /api/import/plan {use}` takes it out of the plan and answers `again`
  with the installed path (a `use` not offered is `400`); the file answers `notes` and an `again` that names the path of each model. The preview of a `Motion:` dataset writes `defaults.animate`
  and lists each field in `warnings` (`MOCK_ANIMATION_ENGINE=none`: no engine, the draft is left as it was).

## So that it does not lie

`npm test -w mock-api` checks that the sample data meets the contract, and that what the mock answers on each `GET` does too, asked plainly and asked for a page (body and headers). Both tests are strict: an object with declared fields admits no others. Where the contract only says "an object" there is nothing
to check, and the test lists it at the end: describing those fields in `openapi.yaml` is what protects all the
dashboards. Today they are `environment`, `stats` and `runs/{id}/resources`.

It only guarantees the **shape** of the responses and the state flow (projects, runs); it does not validate or time like the real server.
