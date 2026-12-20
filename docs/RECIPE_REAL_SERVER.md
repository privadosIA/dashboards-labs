# The recipe in every file: walk against the real server

For the change `add-open-file-recipe` (veritmo request `dashboards-lab-file-recipe.md`, change `embed-generation-recipe` phase 1, contract from veritmo
`dd04af43`, 309 operations). The mock does all of this with marker files (`mock-api/recipe.mjs`); only the real server writes and reads real recipes, so write
down anything that differs. Use `dashboard-full` (a build or `npm start`) against a server of that version.

## What to have at hand

- A PNG and an MP4 **made by this server** (any generation, a clip of a project, a final video) and one made **before** the server wrote recipes.
- A PNG **made by ComfyUI** (its API graph in `prompt`: text to image, image to image, with LoRAs) and, if there is one, an MP4 of Wan 2.2 or LTX 2.3.
- A text file renamed `x.png`, and a file over 512 MB (or any big video).
- For the workflow `.json` (change `add-open-comfyui-workflow-json`, veritmo `e42ca3bf`, contract 320 operations): `workflow-comfyui-api.json` and `comfyui-real-prompt.png` (the same graph in a picture) from `/Volumes/wars/dashboards-labs-pruebas/comfyui-importacion/`, a workflow saved with ComfyUI's plain **Save** (the editor format, with `nodes` and `links`), and any other `.json` (a dataset).

## Path

1. **Open a file.** In the rail, *Open a file* (or drop a PNG on any page: the overlay says it opens its recipe). A PNG of Veritmo: the dialog shows
   *Made by Veritmo: a picture*, the prompt and settings text with Copy, and the list of the recipe's engine, model, seed, steps and size. Write down which
   keys the real `recipe` has that the dialog does not list (the contract does not describe `recipe` field by field).
2. **Models.** Each model the file names shows its state in words: installed; not installed (the link opens *Models* on that entry, marked); not in the
   catalog; needs its licence accepted. For a model in `licence`, check the server really answers that state when the weights are absent **and** when they
   are already on disk: this is the question of the design (a licence is accepted only as part of an install, so the dialog starts that entry's download).
3. **Accept a licence.** On a file made with MiniMax H3 (or Krea 2, Kontext): *Accept the licence* opens the whole terms, one tick; the download carries
   `accept_licence`. *Read it again* sends the same file: the model is installed and *Make it again* is enabled. Cancelling the dialog installs nothing.
4. **Make it again.** Name the project; the project opens in the editor with the same prompt, settings and seed. Check that the picture it makes is the same
   on a server with the same models. A name already used is told beside the name.
5. **Use as a dataset entry.** The import wizard opens on its report (not on the file step); confirm creates the project. With a model whose licence is pending
   this stays enabled while *Make it again* is disabled with the server's `refused`.
6. **A file with less.** Set *What a file carries* (Settings > System) to **Prompts only** and make a picture: its dialog says it carries its prompt but no
   recipe. With **Nothing**: the server answers 422 and the dialog says the file carries no recipe.
7. **A ComfyUI file.** The dialog says it was made by ComfyUI, lists `report` under *What will differ* and `inputs` under *Pictures you have to give*.
8. **Refusals.** The text file renamed `.png` (415), a file with no recipe (422, with the server's reason), a file over 512 MB (the dialog says so before
   sending; if it is sent anyway, 413). None is a toast; each leaves *Open a file* in the dialog to try another.
9. **Settings.** *What a file carries* (Settings > System) shows the level and where it comes from; choosing a level saves at once
   (`PUT /api/settings {metadata}`); *Go back to the default* sends an empty one; the card says a project's own `metadata:` wins (try it with a project
   whose `scenes.yaml` has `metadata: none`).
10. **Download without metadata.** In the gallery (a picture's menu, the final video), the viewer, the result of *Create* and the run monitor: *Download
    without metadata* saves a copy; open it with *Open a file*: it must say it carries no recipe (422). *Download* still carries it. Songs keep their plain link.
11. **Share.** The share button of a picture or a video is a menu. *Share without its recipe* hands the copy with `?strip=true` (check in the network panel and open the
    result with *Open a file*: 422, no recipe); *Share with its recipe* hands the original, which does open. A song is shared as it is.
12. **A ComfyUI workflow in `.json`.** *Open a file* and choose `workflow-comfyui-api.json` (the chooser offers `.json`; dropping it on any page does the same): the dialog says *Made by ComfyUI*, with an icon (no thumbnail), `report` under *What will differ*, `inputs` under *Pictures you have to give* and the same models and plan as `comfyui-real-prompt.png`. *Make it again* makes a project. The editor-format file **that names no model with an address** (`properties.models` with `url`): the dialog shows the server's 422 sentence (use *Save (API format)*) and not "carries no recipe". The dataset JSON: the server's 415 sentence, not the text about pictures and songs. Write down any case where the server's answer differs from `docs/server-request-comfyui-json.md`.

   **Walked in the browser on the 180 on 2026-12-18 (read only, *Make it again* not pressed):** the chooser offers `.json` (`accept` ends in `.json`); `workflow-comfyui-api.json` goes as `application/octet-stream` → 200 and the dialog says *Made by ComfyUI: a picture*, with the icon and no thumbnail, `sd_xl_base_1.0.safetensors` (checkpoint) *Installed*, *What will differ* with the one line `scheduler "normal" is not applied…`, *Make it again* and *Use as a dataset entry* (no *Pictures you have to give*: the graph has no inputs).
   A bare file of the editor format (`nodes`, `links`, one KSampler, no models) came back **200** read as a picture (3 report lines: the node's settings could not be read, no output node, no prompt text), not the `422` this step expects: the server reads such a graph; the `422` with the *Save (API format)* sentence was not seen. A dataset-like JSON → **415** and the dialog shows the server's sentence as it comes ("this JSON file is not a ComfyUI workflow: Veritmo opens a workflow saved from ComfyUI, either in the editor format … or in the API format …"), with the *Open a file* button.
13. **A ComfyUI workflow in the editor format, with models** (change `add-comfyui-workflow-models-ui`, contract 321 operations). *Open a file* and choose the owner's editor-format `.json` (the one that names its models, subgraphs included): the dialog says *Made by ComfyUI: a workflow* and, in place of *Make it again*, the server's `refused` sentence (it cannot be made again as a project: save it with *Save (API format)*); there is no dataset entry. *What it needs* lists each model once with *Used as:* its role (checkpoint, LoRA, VAE, text encoder, diffusion model) and *Licence:* its name linked to the page (a word and an icon, never only colour). Check: (a) an item under a permissive licence (e.g. Apache-2.0) shows the licence and asks for no tick; (b) an `hf:<owner/repo>` licence appears under the licences with *Read and accept*: its terms open in the dialog and only the tick inside it accepts; (c) a model on a host that is not Hugging Face has the licence `outside:<host>`: the dialog says the server could not read it and shows the id; the tick is still the person's; (d) a model Hugging Face gates, with no key, lists `huggingface` among the keys and says the key must be of an account that agreed to its terms; (e) *Install* sends `accept_licences` with exactly the ids ticked and `confirm_urls` with the addresses confirmed; what was not ticked comes back in `skipped` with its reason; (f) a LoRA ends in its folder (`GET /api/assets` shows its `origin`); (g) a file with no model address is still the 422 sentence. Write down any answer that differs from `docs/server-request-comfyui-models.md` (if it exists) or from the server's note.

14. **An API-format workflow whose models carry no address** (change `add-install-by-address`, veritmo `763020f1`, contract 324 operations): the dialog lists them as *What cannot be downloaded*; giving an address (or the file by its name) is steps 14 and 15 of `docs/RECIPE_INSTALL_REAL_SERVER.md`. The mock's marker is `VERITMO-MOCK:named`.

## What the mock simulates (`mock-api/recipe.mjs`)

A ComfyUI workflow `.json` is read by its content (API graph → the `comfyui` answer; editor format → 200 `kind: workflow` with `refused`, `models` and the plan when it names models with an address (`properties.models`, in a subgraph too), 422 when it names none; other JSON → 415; over 4 MiB → 422; in the plan a name starting `open-` is Apache-2.0 with nothing to accept, a Hugging Face repo is `hf:<repo>`, another host `outside:<host>`, a name with `gated` asks for the huggingface key). Otherwise a file answers by a marker `VERITMO-MOCK:<case>` in its bytes: `picture`, `states` (the four model states), `licence` (MiniMax H3 not accepted), `clip`
(with a first frame in `inputs`), `video`, `comfyui` (report and inputs), `lowlevel` (prompt only). The pictures and videos the mock serves carry `picture` and
`clip`; their copy with `?strip=true` carries nothing. To try a case: `printf '\x89PNG\r\n\x1a\nVERITMO-MOCK:states' > states.png` and drop it.

## Answered by the server (veritmo, 2026-12-12)

- `state: licence` does **not** mean the weights are absent: a licence not accepted wins over `present`, so a model already on disk is `licence` too.
- `catalog_id` and `name` come in every state but `unknown`: the dialog prefers the entry named by `catalog_id`.
- A licence is accepted without installing with `POST /api/licences/{id}/accept` (`accept_licence` repeats the id; `404` for an id no entry asks for, `400`
  `licence_acceptance_required` without it; repeating keeps the first record). The dialog uses it for a model whose catalog entry is installed (try it with
  `MOCK_LICENCES=pending` in the mock, or with a model on disk and a fresh database on the real server): *Accept the licence* shows the terms, one tick, and
  nothing is downloaded; *Read it again* then shows the model as installed and *Make it again* enabled. For a model that is not installed it still installs.

## Open

- Nothing: Share was decided by the owner (2026-12-12): it goes out **without** the recipe, and *Share with its recipe* sends the original.

## What the server's session answered (2026-12-12, read in its code, not run against a long MP4)

- **`?strip=true` on an MP4 does not re-encode, but it does not answer at once either.** The route copies the whole file to a temporary one and then, if it carries a recipe, `ffmpeg`
  remuxes it with `-c copy` and `+faststart`; the first bytes do not go out until all of that is done, and the cost grows with the size of the file (disk, not video CPU). A file with
  neither recipe nor `parameters` is only copied. There is no `Range` until the temporary file is ready, and then there is. If it fails the answer is `500`, never the file with its recipe.
  So on the walk, time *Download without metadata* on a long clip: the browser waits for the first byte. `?strip=all` also exists in the server; the dashboard does not use it.
- **`POST /api/licences/{id}/accept` is idempotent.** Repeating it keeps the first record (date and client) and answers `200` with `licence: {id, accepted: true, acceptance}`. A `404` is an id that
  is not a licence this server asks to accept; a `400` with `reason: licence_acceptance_required` is an `accept_licence` that is not equal to the id. The server never accepts for anybody.
