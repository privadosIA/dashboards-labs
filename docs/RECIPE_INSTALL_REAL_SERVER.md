# Opening any file and installing what it needs: walk against the real server

For the change `add-file-recipe-install` (veritmo request `dashboards-lab-file-recipe.md`, phase 2, veritmo `fe8e8825`, contract of 319 operations). The mock does all
of this with marker files (`mock-api/recipe.mjs`, `mock-api/import-install.mjs`); only the real server reads a real file, plans a real install and downloads. Write
down anything that differs. Use `dashboard-full` against a server of that version, on a machine that lacks at least one model a file names.

## What to have at hand

- A file of each kind **made by this server**: a PNG and a WebP picture, an MP4 (and a MOV, a WebM or an MKV if you have them), a song (MP3, WAV, FLAC or Ogg), a GLB
  and a piece chopped from a song.
- A picture made with a model that this machine does **not** have (a catalog one), with one whose licence nobody accepted (MiniMax H3), with a LoRA that is not in the
  catalog (its address recorded) and with a private LoRA that has no address. A ComfyUI picture with a pickled `.ckpt`/`.pt` helps too.
- A header-less or text file renamed `x.png`, and a PDF.

## Path

1. **Every kind.** Open each file with *Open a file* and by dropping it on a page. The dialog says what it is (picture, clip, video, song, 3D model, graphic, a piece
   chopped from a song), plays a song, and for the piece shows the server's `refused`. A PDF: 415 in words. Note any kind the server answers that the dialog does not name.
2. **A file that needs nothing.** No *What it needs* block, no *Install*, no drop zone.
3. **The plan.** A file with a missing model shows *What it needs*: each item with its size, *Model* or *Program*, *install* or *upgrade* and what of the file it is
   for; what is already here; the disk against what is free; the verdict as an icon and a word (empty: nothing); the notes as written. Compare the sizes and the
   free space with the server's own numbers (`GET /api/install` or the Environment page).
4. **No room.** On a plan whose `fits` is false (fill the disk or choose a huge model) *Install* is disabled and says there is no room.
5. **A licence.** *Read and accept* opens the whole terms; closing the dialog accepts nothing; ticking there marks it *Accepted* (*Take it back* undoes it in the dialog
   only). Press *Install* without it: `skipped` says the licence was not accepted. Then with it: the request has the licence id in `accept_licences`.
   Check on the server that the acceptance was recorded once, with `client: dashboard-full`. Check that `install.licences[].terms` always comes (name, summary, commercial, and territory, policy and request for MiniMax H3) and that the dialog needs no catalog request to show them (the title names what needs the licence).
6. **Outside the catalog.** The file with a recorded address shows the host and the address and a box that is never ticked. Without it nothing from there downloads
   (`skipped`: not confirmed); ticked, `confirm_urls` has the address. A host that is not allowed: what does the server answer and does the plan say so (`unresolved`)?
   Add the host in Settings > System > *Where a file may download from* and open the file again. `unverified` and `hash_from_host` show their words.
7. **Keys.** A model that needs a Hugging Face or Civitai key you have not set: the plan lists the key and the link goes to the models page; *Install* does not wait for it.
8. **Install.** Watch the lines: Waiting, Downloading with a bar, Installed. When all end well the file is read again and the plan goes (and *Make it again* works).
   A download that fails its hash must say *Failed* with the server's text and the file must **not** be read again by itself.
9. **A program.** An item of kind `component` goes to `skipped` and its line links to the Environment page; nothing is installed from the dialog.
10. **Give a model.** A private LoRA with `action: drop`: drop it (or choose it) on the zone. The bar goes up; on success the file is read again and the entry is gone.
    A different file: 422, *That is not the model the file was made with*; the zone stays. After an hour (or restart the server): 404 says to open the file again.
11. **Refused.** An `action: none` entry (a pickled file) is only listed with its reason and has no button.
12. **Settings.** *Where a file may download from* lists the four always allowed (huggingface.co, hf.co, civitai.com, github.com) and the hosts you added; adding saves the whole list at once; `https://x/y`,
    `host:8080` and spaces are refused before sending; remove the last one and the list is `[]`. Do the server's 400 words show when it refuses something the card let through?
13. **Export without metadata.** In a project with pictures, videos and songs of its own sources, *Export*: the plain zip, the one **without the recipe** (`strip=true`)
    and the one **without the recipe or the prompts** (`strip=all`). Open a source picture of each zip with *Open a file*: the first says it carries its prompt but no
    recipe, the second says it carries nothing.
14. **An address for a model the file only names** (change `add-install-by-address`, veritmo `763020f1`; the server has to be restarted on that commit, contract 324 operations). Open an
    **API-format** ComfyUI workflow that names models with no address (the owner's LTX 2.3 file `ai-on-the-lot-2026-ltx-2-3-i2v-…-api.json`, a checkpoint and a LoRA). *What cannot be downloaded*
    lists each with a **Where is it?** box, the hosts the server follows, and (because the recipe recorded no hash) the line saying no hash is compared.
    a. Type `models/x.safetensors`: nothing is sent and the box says the address has to start with http:// or https://.
    b. Give the Hugging Face **page** of the checkpoint (`https://huggingface.co/<owner>/<repo>/blob/main/<file>`): the network panel shows `POST /api/import/plan` with `install_id` and `urls`;
       the model moves to *Files from outside the catalog* with the `/resolve/` address (not the page you typed, which stays in *You gave this address*), host `huggingface.co`, its licence
       (`hf:<owner>/<repo>`, read from its page: *Read and accept*, terms in the dialog) and **no** unverified warning (Hugging Face gives the hash). Write down what the licence says for the real repo.
    c. Give the LoRA an address on `files.example.net` (not allowed): it stays under *What cannot be downloaded* with the server's reason below it; the checkpoint stays outside. Add that host in
       Settings and give it again: it moves, *unverified*, licence `outside:files.example.net`.
    d. The second address: the request has only that one (the server keeps the first in the plan). **Take the address back** (change `add-take-back-address`, veritmo `fe5e0498`, `:4666` restarted on it): `POST /api/import/plan` with `{<file>: ""}`, the model is under *What cannot be downloaded* again with its box (and with the address the recipe brought, if it had one), its tick is gone and the other address stays. Give another address to change it. After the checkpoint was downloaded, taking back its address is a `400` under the model with the server's sentence (*already on this server… delete it first*); a download still running is not detected by the server. Write down anything that differs.
    e. Tick the licence and the address of the checkpoint and press *Install*: the request carries `confirm_urls` (the `/resolve/` address) and `accept_licences`, and no `urls`; the download is
       followed to the end and the file is read again without that model. A key missing for a gated model is listed under *Download keys*.
    f. Answered by the server: the install needs no `urls` after `/plan`; it keeps the plan made again under the same `install_id`.
15. **The file by its name.** On the other model (no hash recorded) drop a whole `.safetensors`: `POST /api/import/drop?install_id=…&name=<file>`, answer `200` with `unverified: true`, the file is read
    again and the entry is gone. Drop the same file cut in two: `422` with the server's reason under the zone (not the text about the hash). Drop a `.gguf`, and a text file renamed `.safetensors` (422).
    A model whose recipe **did** record a hash is dropped without `name`, as in step 10.

16. **Search for a missing file** (change `add-import-find-and-installed-alternative`; the server on its commit `import-complete-animation-and-find-models`, contract 352 operations). Open the same
    API-format LTX 2.3 workflow. Each file under *What cannot be downloaded* has **Search for it** and, with two or more, **Search for all of them** sits above the list.
    a. Nothing is asked when the file opens: the network panel has no `POST /api/import/find`.
    b. Press *Search for all of them*: `POST /api/import/find` with `{install_id}`; note **how long it takes** (it goes to Hugging Face; the buttons are off meanwhile). Each file lists up to three
       suggestions: repository, **Official** (or *A copy by someone else*), licence, size and a lock with *Needs access* when gated. For a file with no official suggestion check the `note` is shown.
    c. A file nobody has: its `note` is shown and the box, the drop zone and the way to give the file stay. Check the wording of the real `note` (nobody has it / no connection / search off).
    d. Choose a suggestion: the request is `POST /api/import/plan` with `urls` of that file only (the same as an address typed), the model moves to *Files from outside the catalog*
       unconfirmed with its licence, and **nothing is downloaded** until the licence is read and the address confirmed (step 14e).
    e. Settings → System → *Look for a missing file on Hugging Face*: turn it off (`PUT /api/settings {"import_search":false}`, nothing else in the body), open the file again and press Search: no
       suggestions and the note says the search is off. Turn it on again.
    f. Confirmed by the server: `find` answers `200` with `suggestions: []` and a `note` when there is no network, nobody has the name or `import_search` is off (`404` only when the plan expired); a file that is not `.safetensors` or `.gguf` is not looked for and the `note` says so. Check it by switching the network off and pressing Search.
17. **The installed equivalent.** For the checkpoint of LTX 2.3, MiniMax H3 or Wan 2.2 that the plan cannot get, the entry lists `alternatives`: **Use the one you have: <name>** with its `note`
    (what differs) under it. Nothing is chosen by itself: with no press, no request carries `use`.
    a. Press it: `POST /api/import/plan` with `{install_id, use:{"<file>":"<catalog_id>"}}` and no `urls`; the file leaves *What cannot be downloaded*; the answer has `again` (the scenes.yaml with the
       installed path). *Create the project* from the file sends **that** `again` (check the `yaml` of `POST /api/import/confirm` names the installed path) and the project opens.
    b. Confirmed by the server (2026-12-17): `alternatives` come only on files with role `checkpoint` or `diffusion_model`, never on LoRAs or encoders; `again` is in the answer of `/api/import/plan` only when `use` was sent and the plan keeps the scenes.yaml (otherwise the field is absent, and the dialog keeps the `again` of `/api/import/file`); with several choices `again` is rewritten at once. Check it on the real file.
    c. A `use` the server refuses (`400`): its message is shown under the file.
18. **What an import brings now.**
    a. Open an API-format ComfyUI workflow: *What Veritmo did for this machine* lists `notes` as written (the paths given to the models, the files of the animation engine, or that the engine is not
       installed). *Create the project* sends `again` exactly as it came: **no** `models/` is added by the dashboard (this was the `does not exist: stat …/projects/<id>/<file>` of the owner).
    b. Projects → Import dataset with the owner's story dataset `/mnt/backups/deploy/story-to-film/importar-nuevos/historia-prompts-nuevos-dataset.json` (and any dataset with `Motion:`), in
       the video mode: the report step lists, under *What the server also says*, `defaults.animate.<field> was not set: <path>` for each field it wrote, and the scenes.yaml has `defaults.animate`.
       Create the project: it must no longer fail for `defaults.animate`. With no animation engine installed the list is empty and the example stays as a comment.

19. **Search on Civitai** (change `add-import-find-civitai`; the server on its commit `b93960b4` or later, `find-models-on-civitai`, restarted). In the dialog of the LTX 2.3 workflow of step 14 a selector
    **Automatic · Hugging Face · Civitai · Both** sits above *Search for all of them*, one choice for the whole list.
    a. *Automatic*: the request has no `sources`. Hugging Face answers for what it has; for a file it has nothing for, the suggestions are Civitai's (each with the site named).
    b. *Civitai*: `sources: ["civitai"]`. Each suggestion names Civitai, its type (Checkpoint, LORA…), a **+18** tag when it is for adults, the link *See the model and its licence* (it opens the model's
       page in a new tab: read what its licence says there; the server confirmed its `licence` is always the same fixed text, "unknown licence (civitai.com): read it on the page of the model before you accept", so the dashboard does not draw it, and the licence that is really accepted is `outside:civitai.com` in `install.licences` of the plan, with its terms) and the SHA-256 (short). *Both*: `["huggingface", "civitai"]`,
       Hugging Face's list first.
    c. A suggestion with `needs_key`: *Needs your Civitai key*, with *Set it in Models* when no key is set (the link closes the dialog and opens Models); put the key there (Download keys),
       open the file again and the line says the key is set. Confirmed by the server: the item keeps `token: "civitai"` after you choose it, `install.tokens` lists `civitai` only while the key is not set.
    d. Choose a Civitai suggestion: `POST /api/import/plan` with its `url` as `urls`; the model moves to *Files from outside the catalog* with its host `civitai.com`; **nothing is downloaded** until the
       licence is read and the address confirmed. Install it without the key: it is skipped with the server's reason under it, which the dialog shows. With the key: it downloads.
    e. A `note` that holds both sites' notes joined by `;` is shown as it comes.
    f. **Censored server** (`content_mode` censored or strict, confirmed by the server): no suggestion has `adult: true`; when all were for adults the list is empty and the `note` says so. Check
       it by turning the server's content mode, or on a server that shows everything check that the +18 ones are marked.
    g. **Public edition** (confirmed by the server): *Civitai* and *Both* are not in the selector (`GET /api/environment` says `edition: "public"`), and nothing is sent to Civitai. **Assumed, to check:** with the edition not
       read yet (the report slow) the selector shows them for a moment and the server answers an empty list with a note.

## Questions for the walk

- Does the plan expire in an hour as promised, and is a second *Install* on the same plan harmless (it starts the same downloads again)?
- Does `skipped` always explain itself (licence, address, key, program), or are there reasons the dialog shows badly?
- A `piece` has no recipe to make again: is `refused` always filled?
- Does reading the file again after the install give the same plan minus what was installed (the dialog drops the plan when `install` is absent)?
