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
- **The catalog of animated parts** (`motion-catalog.mjs`): `GET /api/music-motion/catalog` (the parts a scene can name, the typefaces and the modes) and the installed models of the assistant.
- **Stored motion pages** (`motion-pages.mjs`): `GET`, `PUT` and `POST .../generate` of `/api/projects/{id}/scenes/{scene}/motion`
  (a page per scene and overlay, kept in memory; generate writes a sample page with a timeline block) and
  `POST .../motion/revise`, which changes only that block from a request in words (slower, faster, a bounce on the title, stagger;
  anything else delays the entrances a little) and answers the page with `revised`. Refusals as the contract: `400` for an empty or
  over 1000 characters instruction, `404` for a missing project or page, `422` for a page without a block and for `[fail]` in the
  instruction; the stored page is untouched on a refusal.
- **3D models** (`models3d.mjs`): the library `/api/models3d/` (the six CC0 packs of the server's list, a sample
  of each one's models; the catalog with `q`, `pack`, `tag`,
  `has_clips` and its page headers; thumbnails, with `kenney-retro-urban-kit` answering `503` as a pack with no preview does), the `model` kind of a project's sources
  (a `.glb` read as the server reads it: clips, triangles, the pictures it names; `POST .../sources/model` copies one of the library with its pictures as
  `<pack>--<picture>`).
- **The client of an import** (`server.mjs`): `POST /api/import/confirm` takes `client` (`^[a-z0-9-]{1,32}$`, `422` and nothing created otherwise) and writes it as the project's `client:`, replacing the YAML's. There is no import of packages in the mock.

- **Making 3D models** (`models3d-generation.mjs`): the engines `GET /api/models3d/engines` with the server's reasons and, for each, the `backends` (TripoSR and Stable Fast 3D run as a .NET service, the default, or in the
  Docker container, by one saved setting for both; the weights of Stable Fast 3D need the saved Hugging Face key whatever the backend), the setting `model3d_backend` and the block `model3d` of `GET /api/settings` (422 for another value and `no_docker`, 409 for an external service;
  what ran on the old backend stops). `MOCK_MODEL3D` picks the machine: unset (TripoSR's service and weights there, stopped; sf3d without a key), `bare` (no weights, to see the install),
  `noservice` (neither the service nor the weights), `running` (TripoSR up) or `none` (no 3D service: 503); `MOCK_DOCKER=0` is a machine where Docker does not answer, `MOCK_MODEL3D_HOST=1` an external
  service, `MOCK_MODEL3D_SF3D=ready` makes sf3d usable, 
- **A server that refuses by age** (`age-refusal.mjs`): `MOCK_AGE=unconfirmed npm run mock` ends every run of a project with a picture, and every 3D model made from a
  picture, with `age_unconfirmed` and the file, and `POST /api/describe` answers `422 describe_minor`; `MOCK_AGE=model` does the same with `age_model` and
  `503 age_model_unavailable`; `MOCK_AGE=detector` is `age_model` with `detector: missing` (no people detector either).
- **A machine without Blender:** `MOCK_BLENDER=missing npm run mock` reports `blender` as missing in `GET /api/environment` (the default is present, version 4.2.3), so the dashboards show nothing 3D.
- **A library that starts full:** `MOCK_PRELOADED_LIBRARY=1 npm run mock` starts with the packs `kenney-furniture-kit` and `kenney-mini-characters` installed and three models an engine made (`wooden-chest`, `red-sailboat`, `potted-cactus`); the public demo runs this way. Without it the library starts empty.
- **A server that does not serve model files:** `MOCK_MODEL_FILE=missing npm run mock` answers `404` for `GET /api/models3d/models/{pack}/{name}/file` (the default serves a sample `.glb` with the model's clips and about its triangles, with `ETag`, `304` and `Range`).
- **Projects of the mode `models3d`** (`models3d-project.mjs`): `output.mode: models3d` with `models:` and `defaults.models3d` is accepted and refused with the server's words (plain unique id, a prompt or an
  image and not both, 1000 characters, engine, detail, variants 1 to 4, scenes or tracks, the keys in another mode); a run goes through the entries (the phases `render` and `model3d`, `skipped` when not needed),
  leaves `out/<project>/<id>.glb` and `manifest.json` (served as artifacts), remakes only what a key says changed, copies each model into the pack `generated` with the project and the entry, and fails with the
  engine's reason when an engine cannot be used (`MOCK_MODEL3D=running` makes triposr usable). `GET /api/runs` and `GET /api/stats` take `mode` (alone or in a list; a mode that is none is a 400 that lists them).
- **Datasets of 3D models** (`models3d-dataset.mjs`): `POST /api/import/preview` with `mode: "models3d"` reads each tuple's text before the first marker as the prompt of one object and
  `Engine:`, `Detail:`, `Variants:`, `Seed:`, `Image:` and `Adult:` as one field each (ids made plain and unique with a warning, `rejected` naming the line, the prompt dropped for an `Image:` line, `Adult: true` a 422 `content_not_allowed`
  unless `MOCK_ADULT=1`); `POST /api/import/confirm` makes the project in the mode `models3d`.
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
- **A mock with a lot in it:** `MOCK_BULK=170 npm run mock` adds 170 generated projects and songs, so a screen that pages, filters or searches has something to work on. The data is the same
  every time (a seeded generator) and without the variable the sample data is exactly what it was.
- **Client labels** (`clients.mjs`): `GET /api/clients` (the labels in use, their counts per kind and their colour, newest use first), `PUT /api/clients/{name}`
  (the colour kept, `null` for the default one worked out from the name) and the `PATCH {client}` of generations, image edits and 3D generations
  (`409` while the item runs). `MOCK_CLIENT_LABELS=1 npm run mock` labels the seed projects (`dashboard-full`, `other-app`, `claude-test`) and gives `claude-test` a colour.
- It starts with two projects: `demo` (video) and `demo-musica`.

- **Search for a missing file and the installed equivalent.** `POST /api/import/find` answers, for each file of a plan waiting for an address, up to three suggestions (the publisher's own first, a copy,
  a gated one) and a `note` when there are none or none is official; `sources` (`huggingface`; another name is `400`) chooses the site, every suggestion has `source`; `PUT`/`DELETE /api/tokens/{service}` set the keys `GET /api/environment` reports; `MOCK_IMPORT_FIND=offline` is a Hugging Face that cannot be reached and `PUT /api/settings {import_search:false}` turns the lookup off
  (`GET /api/settings` carries `import_search`, true by default). In the `named` case the checkpoint carries `alternatives` and `POST /api/import/plan {use}` takes it out of the plan and answers `again`
  with the installed path (a `use` not offered is `400`); the file answers `notes` and an `again` that names the path of each model. The preview of a `Motion:` dataset writes `defaults.animate`
  and lists each field in `warnings` (`MOCK_ANIMATION_ENGINE=none`: no engine, the draft is left as it was).

## So that it does not lie

`npm test -w mock-api` checks that the sample data meets the contract, and that what the mock answers on each `GET` does too, asked plainly and asked for a page (body and headers). Both tests are strict: an object with declared fields admits no others. Where the contract only says "an object" there is nothing
to check, and the test lists it at the end: describing those fields in `openapi.yaml` is what protects all the
dashboards. Today they are `environment`, `stats` and `runs/{id}/resources`.

It only guarantees the **shape** of the responses and the state flow (projects, runs); it does not validate or time like the real server.
