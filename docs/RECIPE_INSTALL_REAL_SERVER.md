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
12. **Settings.** *Where a file may download from* lists the three always allowed and the hosts you added; adding saves the whole list at once; `https://x/y`,
    `host:8080` and spaces are refused before sending; remove the last one and the list is `[]`. Do the server's 400 words show when it refuses something the card let through?
13. **Export without metadata.** In a project with pictures, videos and songs of its own sources, *Export*: the plain zip, the one **without the recipe** (`strip=true`)
    and the one **without the recipe or the prompts** (`strip=all`). Open a source picture of each zip with *Open a file*: the first says it carries its prompt but no
    recipe, the second says it carries nothing.

## Questions for the walk

- Does the plan expire in an hour as promised, and is a second *Install* on the same plan harmless (it starts the same downloads again)?
- Does `skipped` always explain itself (licence, address, key, program), or are there reasons the dialog shows badly?
- A `piece` has no recipe to make again: is `refused` always filled?
- Does reading the file again after the install give the same plan minus what was installed (the dialog drops the plan when `install` is absent)?
