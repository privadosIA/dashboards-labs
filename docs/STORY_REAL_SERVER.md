# The story: walk against the real server

For the changes `add-story-mock-and-treatment`, `add-story-beats` and `add-story-cast` (the first four steps of the story-to-film flow: **Story**, **Treatment**, **Scenes** and **Cast** (the beats), `@lab/story-studio-kit` over `@lab/story-kit`; contract from Veritmo
`c3b5acc5`, 350 operations; the DELETE of the story and the detailed `StoryView` schema come from Veritmo `953752be`, 351 operations). The mock does all of this (`mock-api/story.mjs`; `MOCK_STORY=nomodel` makes it answer `503`, `MOCK_STORY_MS` sets how long a writing lasts, 1500 ms by default), but its
director is a scripted function of the text, so only the real server shows what a model writes and how long it takes. **Not yet walked**: nothing here has run against the real server. Use `dashboard-full` against a
server of that version, with one video project and one music project, and a model that can write (the server's assistant or a local one).

## Path

1. **Start a story.** In *Projects*, press **Story** (next to *Music*), give a name and confirm. A video project is created and `/story/<name>` opens on the step **Story**; the other steps of the bar say
   what they wait for. Open `/story/<a music project>` by hand: the page must say the server's `422` sentence and draw no steps.
2. **Give the story.** Write a few sentences with two named characters, leave the length as *as long as the story needs* and the language on yours, and press *Write the treatment*. Check the request
   (`POST /api/projects/{id}/story`): `text`, `mode: "narrative"`, `language`, and no `seconds`, `idea`, `provider` or `model`. The whole application is veiled with *Stop waiting*. Note **how long it takes**.
3. **Read the treatment.** The page moves to **Treatment**: logline, arc, look, the cast with its descriptions, the places and the costumes. Note who wrote it (`by`) and whether the genders came from
   the story or are empty (the screen never fills one in).
4. **A timed story.** Give the story again with *About N seconds* (90): the request has `mode: "timed"` and `seconds: 90`; with 5 or 700 the form refuses before sending. The question about replacing
   the treatment appears first.
5. **While it writes.** Open the same project in a second tab during a writing: the page says a model is writing, offers no write, and shows the treatment when it ends (it reads the story every two
   seconds). Press the veil's *Stop waiting* and see the page say it stopped and read what the server holds. Try to give a second story during a writing: `409`, with the server's sentence under the form.
6. **Edit and save.** Change the logline, add a character with no gender, rename another, add a place and a costume, remove a place that has a costume (the question names the costume), press **Save**
   and reload: everything is as left (`by: "user"`), and the fields the screen does not draw (`extra`) survive.
7. **Approve.** Empty the arc: *Approve* is off and the page says what is missing. Fill it and approve: `approved: true` and `next` is `beats`; the page shows *not available yet* and the treatment in view,
   and *Back to the treatment* returns.
8. **A fallback.** With the writing model off (or `503`): the sentence of the server is shown under the form. If the server answers with `by: "fallback"`, the treatment says the director could not.
9. **Previous and Next.** Under the open step: *Previous* goes back, *Next* is off (with the title `waits for: …`) until the server has reached the step after, and the first/last step has no Previous/Next.
   After a write ends the page goes down to the buttons. The chip *Story* is next to the title and on the video rows of *Projects*.
10. **Start from zero.** With a story given, press **Start from zero** in the head: the question lists what goes (text, treatment, beats, voices, prompts, score, spoken lines, the pictures of the cast and
    the costumes) and what stays (the project, the scenes of the film already made with their sources, the song of the score). Accept: `DELETE /api/projects/{id}/story` answers `204`, the page shows the
    step **Story** with no text and `next: "story"`. Check what the server really kept against the two lists (they are what its contract says). Press it while a model is writing: `409` with its sentence.
11. **A request that lasts minutes.** With a slow model, check that nothing between the browser and the server (the dev proxy, the nginx in front) cuts the request before the answer.

## Assumptions to confirm (the mock fixes them; each one is a line to check)

- Giving a story **replaces the whole story** (treatment included) and the project keeps one story only.
- A `PUT .../story/treatment` **replaces the treatment** with what is sent (the server told us: it keeps only the pictures of the members and costumes that remain, and `idea`), so the screen sends the whole
  treatment as it read it. The mock keeps what is sent and marks `by: "user"` when something changed.
- **Approving** needs a logline, a palette (`look.palette`), an arc, at least one member with a name and at least one place: the server's own check, as its session told us on 2026-12-16 (a member with
  no name is refused with `422` there too). Two members with the same name are refused by the screen (a costume could not tell them apart), not by the mock: does the server?
- A second write while one is running answers `409`; `503` is "no model can write it now"; `422` is a project that is not a video one.
- **Saving** sends the `approved` the treatment already had (saving does not approve, and does not take the approval back); only **Approve** sends `true`.
- A **renamed member** is sent with no picture (`reference`, `reference_model`, `reference_source` empty): the picture belongs to the name. A member that keeps its name, and every costume, are sent back
  with the picture fields as they came. Is that what the server expects, or does it match the pictures by name itself (as the mock does)?
- `cast_approved` is **taken back** by the server when the cast or the costumes change (the mock: when the names or the costumes change). The screen only warns; it does not decide.
- **The places are referred to by position** by the beats. The server takes the approval of the beats back when the places (`sets`) or the names of the cast change; removing a place that is not the last
  one shifts the positions after it and the beats are not rewritten. The Scenes step shows a place that no longer exists as a fault of its scene (*the place does not exist*) and Approve stays off until it is chosen again.
- `from_beat` / `to_beat` of a costume are shown as they come, whether they count from 0 or from 1.
- The real director's **time**, and whether the request survives it (step 9).

## Scenes (the beats): `add-story-beats` — **not walked**

Needs a story with an approved treatment of two or three places and a cast of two or three. The mock does all of this (`[fault]` and `[fallback]` in the text of the story, a timed story of 600 s for the note); the
real director is another matter.

12. **Write the scenes.** From the step **Scenes** press *Write the scenes* (open *The model that writes* to pick a provider and a model: they are sent only when given). Check the request
    (`POST /api/projects/{id}/story/beats`: `{}` or `{provider, model}`) and note **how long it takes**. The whole application is veiled with *Stop waiting*; a second tab shows that a model is writing and
    offers no second write. Without an approved treatment the server answers `409` (the step waits in the bar); with no model, `503`: its sentence is shown under the form.
13. **Read the plan.** A card for each scene: number, what happens, the place (by name), the people in it, what they say and the seconds when nobody speaks. The head says who wrote the plan (`by`), the
    length of the film (`seconds`) and the `note` of the server when it could not bring the length near the one asked (a timed story).
14. **Edit.** Change a line, add a person to a scene and take another out (the line they had stays and becomes a fault: *Approve* goes off and says which scene), add a scene and a line, move a scene,
    remove a line and a scene (each removal asks first, naming it). Press **Save** and reload: it is as left (`by: "user"`), the fields the screen does not draw survive, and the `review` the server sends
    is shown under the scene but never sent back.
15. **Approve.** `PUT .../story/beats` with `approved: true`: `next` becomes `cast`; the page goes to the next step, which says it is not available yet and lists the approved scenes under the treatment.
    *Previous* returns to the scenes. Try a plan the server refuses (a speaker not in the scene, a line over 220 characters): the `422` names every fault and the plan stays as it was.
16. **Change the treatment afterwards.** Rename a place or a member in the treatment and save: the server takes the approval of the scenes back (the page returns to *Scenes*); check that the plan is **kept**
    and what happens to a scene whose place disappeared.
17. **A plan of 20 scenes.** With a long story, check that the page stays usable and that the request is not cut (step 11).

## Cast and costumes: `add-story-cast` — **not walked**

Needs a story with an approved treatment and approved scenes, a cast of two or three and, for the costumes, one or two costumes in the treatment (the mock does all of this; `MOCK_CAST_MODELS=none` makes it answer
`503` to a drawing and `MOCK_STORY_COSTUMES=none` does the same for the costumes). The contract is typed (Veritmo `16a24374`); what follows is what is **assumed** and must be checked.

22. **Draw.** In the step **Cast** press *Draw* on a person (open nothing: the form is on the card). Check `POST /api/projects/{id}/story/cast/{name}/reference` and that the body carries **only what was filled in**
    (`prompt`, `model`, `seed`); an empty body draws from the description. The answer is the whole story and is **synchronous** (the application is veiled while it lasts: note **how long it takes**); `working` is not
    expected. The picture is read with `GET .../cast/{name}/reference?v=<n>` **with the token** (it is read as a blob: an `<img src>` would not carry it). Without a model that draws, `503` (`cannot draw the reference
    picture: …`): its sentence is shown. A person with no description and no text: `422` with its sentence.
23. **The model.** With two or more image models the card offers *Image model* (the ones that cannot run now are listed and cannot be picked); with one, it does not. `GET /api/models` is read once per visit.
24. **Your own picture.** *Use my own picture* with a PNG, JPEG or WebP: `PUT .../cast/{name}/reference`. A file over 10 MB or of another type is refused by the page **before** any request (check there is none);
    check the server's `413` and `422` sentences with a file the page lets through (a corrupt one).
25. **Costumes.** *Make the costumes*: `POST .../story/costumes` (synchronous; it stops at the first failure and keeps what it did). A person with no picture yet is skipped and the `warnings` of the story say so (**assumed:
    the page shows them as the server wrote them**). A costume picture is read with `GET .../story/costumes/{file}` (**assumed: a file name with spaces or accents is read as the server sent it**).
26. **Approve.** `POST .../story/cast/approve`: `next` becomes `voices`; the page goes to the step **Voices**. With a person or a costume lacking a picture the page keeps
    *Approve* off and says what lacks; check the `422` sentence of the server as well (only the first failure is named) and the `409` with no treatment.
27. **Draw again after approving.** On a person with costumes or with the cast approved the page asks first; after it the costumes of that person are empty and the approval is gone (`castApproved: false`). Check the
    server really does so (the mock does); a drawing that keeps the same file name must still show the new picture.
28. **Change the treatment afterwards.** Rename a person or change a costume: check which pictures and approvals the server keeps.

## Voices and prompts: `add-story-voices-and-prompts` — **not walked**

Needs a story with approved scenes and an approved cast (the mock does all of this; `MOCK_VOICES=none` installs no voice, `MOCK_STORY=nomodel` answers `503` to writing the prompts, and the marks `[prompts-fault]` and
`[prompts-fallback]` in the story's text give a shot with a `review` and one written by the fallback). The contract is typed (Veritmo `2017a4b5`); what follows is what is **assumed** and must be checked.

29. **Read the voices.** Opening the step does `GET .../story/voices`. Each card shows the member, their gender **as the story says it** (or that it says none), their first line (`sample`) and a select of the voices of
    their gender first, then the voices with no gender, then the rest under *other voices*. A voice that holds several speakers lists each as an option (`speaker` in the answer, none for the first). Someone with no line
    says they do not speak and has no select. Veritmo confirmed (2026-12-17): `GET`/`PUT` name in `missing` the members who speak and have no voice chosen even while voices are installed, so the page lists **voices to install** only when no installed voice is on offer (`offered` empty) and somebody needs one; `install` can travel with `missing` empty.
30. **Give the voices.** *Give each one a voice*: `POST .../story/voices` (needs approved scenes: `409`). The notes (`notes`) are shown as written; the story is read again afterwards and the step **stays open** with the
    next step enabled. Check that `shots` after the `POST` are cut by how long the lines take (a shot over 10 s is cut between lines: `b02a`, `b02b`), and that the prompts of a beat cut differently are gone.
31. **Choose a voice.** Change a select: `PUT .../story/voices {voices: {member: {voice, speaker?}}}`. The body **replaces the whole map** (Veritmo confirmed: a member left out has no voice), so the page sends every member's voice with the change. `422` for a member not in the cast, a voice not installed or a speaker it does not have: the sentence is shown and the cards are read again. Two members with the same voice: `faults` (shown as
    written) and `next` stays `voices`.
32. **Listen.** *Listen* does `POST /api/tts/preview {text, voice, speaker?}` with the token and plays the WAV (the line is cut at 600 characters before sending). `404` voice not installed, `400` speaker out of range, `502`
    Piper failed: the sentence is shown on the card. Only one voice plays at a time. Playing needs the click (it is always one).
33. **Install a voice.** With no installed voice of the language: `POST /api/downloads {id}` (the `id` of an `install[]` entry) and then `GET /api/downloads/{id}` every 2 s (bytes of total) until `succeeded`; the cards
    are read again and offer the voice. **Assumed: an install of a Piper voice needs no licence.** A failed download shows its `error` and the button again.
34. **Change the voices with prompts written.** The page asks first. After the change compare `shots` and `prompts` with what they were: only the beats whose cutting changed lose their prompts.
35. **Write the prompts.** *Write the prompts* (`POST .../story/prompts {}`): **assumed to be one request that lasts as long as the model takes** (note how long it takes and whether a proxy cuts it); `working.of`/`done`
    may show. Each shot gets `image_prompt` ending with the look of the treatment, never `wide` where someone speaks, at most four people. *Write the missing ones* sends `only_missing: true`, *Write again those with faults*
    `only_review: true`; the provider and the model are sent only when written. Writing the whole film over prompts the person wrote asks first.
36. **Edit and rewrite.** *Save this shot*: `PUT .../prompts/{scene}` with the fields (`422` with an empty image prompt: the page refuses before sending); the shot becomes `by: user`. *Rewrite this shot*:
    `POST .../prompts/{scene}/rewrite {instruction}` (`409` with no prompts yet, `422` when the model gives nothing usable, `400` over 500 characters); only that shot changes.
37. **The film.** With every shot written `next` is `project`: the page offers going on and the step **Film** opens (`add-story-score-and-film`, **not walked against the real server**).
40. **Music.** *What plays under the dialogue*: **A new song** (`POST .../story/score {generate: true}`, with `provider`/`model` when who writes was chosen) answers the story with `score` (`project`, `track`, `prompt`, `run_id`); the film uses the song once that run has ended (the step shows the run id and links it). *With no music engine* `score.left` says why and the step says the film goes on without music (to check: the real server's sentence). **A song of the library** (`{project, track, variant}`; the list is `GET /api/library/songs?sort=title&limit=200`, so a library of more than 200 songs shows only the first), **a file** (`{file}`, a music file of the project's sources) and **no music** (`{none: true}`).
41. **How it is made.** Subtitles, *Who says the lines* (`speech: "voices"` or `"model"`, the second labelled *LTX 2.3*), lip sync (off and not sent with `"model"`), image model (`GET /api/generation/options`), **animation engine** and retouch engine (`kontext`, `qwen`, `ideogram`): only what is not the server's own choice goes in the body. The animation engine is not in the body (the story call has no field for it): it lists the engines of `video` in `GET /api/generation/options` that are LTX 2.3 or MiniMax H3 and usable, and when one is chosen it is written as `defaults.animate.engine` with `PUT /api/projects/{id}/config` **after the film is made and before the run**. **Assumed:** the film call keeps `defaults`, and the engine written afterwards is the one the run uses (check: the run's `animate` engine). With `"model"` and no LTX 2.3 the answer is `422` with its name; the page shows it in the server's words.
42. **Check and make.** *Check the film* sends `POST .../story/project` with `dry_run: true`; the window shows scenes, seconds, everything the film uses (the cast's pictures and their model, the image model, the retouch engine, the animation engine, the voices, the music, subtitles, lip sync) and `warnings`; accepting repeats the call without `dry_run` **and then starts the run** (43). `409` (a speaker has no voice, a run is queued or active in the project) is shown in the server's words. **Assumed:** the answer to the real call carries the same fields as the dry run.
43. **The Run.** Accepting the window sends, after the film and the engine, `POST /api/projects/{id}/runs` with no body (the server chooses the cards) and shows the run id; in dashboard-full it links to `/runs/<id>`. **Assumed:** a run with no body is accepted for a project that came out of the story (the GPU plan and the estimate of the videoclip are not offered here). If the run is refused (a `409`) the film stays made and the step offers *Send to the Run again*.
44. **The voice service.** With a cloned voice in use the step shows the state of the voice service (as the step Voices does) and, while it is stopped and the cast's voices speak, does not offer making the film: start it first (`POST /api/music/engines/chatbox/start`).

The kind of a project and the client of an import (`add-story-kind-filter-and-import-client`; the server needs `veritmo data migrate` and a restart first):

18. **The kind.** `GET /api/projects` and `GET /api/storage`: a project that has a story carries `kind: "story"`; one with none carries no `kind`. In **Projects** the *Story* chip appears only on the first, and *Kind* → *Stories* lists only
    those (also in **Gallery** and in **Runs**, launcher and history; **Statistics** has no selector). Reload: the choice is kept.
19. **Kind and client together.** Choose a kind and a client chip: the rows are the ones of both. Choose a kind with no rows: the page says how many rows the kinds hide and *Show every kind* brings them back.
20. **Open question: a story that is also a managed item.** Ask `GET /api/projects?kind=story` and `?kind=generation`: the screens do not use `?kind=`, so only check that a story is never counted as a managed kind (the design assumes
    it keeps its `mode: video` and its `client`).
21. **The client of an import.** Import a dataset, a full project file and a package from `dashboard-full`: the new project is listed with the chip `dashboard-full` (not `embedded`). Check the body (`client`) of
    `POST /api/import/confirm` and the query (`client=`) of `POST /api/import/package/confirm`; a refusal (`422`) is shown as a normal refusal and creates nothing.

Who writes (`add-story-writer-choice`, **not walked**): in the steps Story, Scenes and Prompts the provider and the model are two combos, not text. 38. **The catalog.** Opening a step reads `GET /api/providers` and `GET /api/assist/models` once: *Provider* lists *The one the assistant is routed to* and each provider that is not `blocked`; *Model* (off while the provider is automatic) lists the installed models of the built-in provider (size, whether it fits the memory, slow on the CPU, the default) and the `text_model` of the others. Choosing a provider chooses its default model. 39. **What is sent.** `provider` and `model` only when chosen (Automatic sends neither) in `POST .../story`, `.../beats` and `.../prompts` (and the writer of a rewrite). **Assumed: a remote provider is marked *sends the words to another address* and can be chosen; if the leave to send words away is missing the server must refuse in words (the step shows the refusal).**

Cloned voices in the step Voices (`add-chatbox-voices-ui`, **not walked**; the steps are in `VOICE_LIBRARY_REAL_SERVER.md`, 8 to 10): the cloned voices are a last group of every select, the step offers to start the voice service (the server never starts it) and lists the cloned voices a story names that this machine lacks.

Assumptions the mock fixes (each one is a line to check):

- **A plan with no scenes cannot be approved** (the mock answers `422`; the screen keeps Approve off).
- **The speakers are checked by name**: a line whose speaker is not among the people of its scene is a fault. The limits of four people in a scene and 220 characters in a line are the ones the plan was designed with: does the server refuse the same ones?
- **`shots`** are one for each scene (`b01-1`, `b02-1`…) and `seconds` is their sum; a line counts three seconds in the mock. The screen shows what the server sends and computes none of it.
- The wording of the **faults** (`faults` of the plan, `review` of each scene) is the server's: the screen shows it as it comes, with the number of the scene. The mock's sentences are its own.
- **The plan survives an edit of the treatment** (only its approval is taken back), and **a place that disappears** makes its scene fault: the mock checks the places only when the scenes are saved. Does the server check it earlier?
- **A timed story** gets a `note` when the length cannot be reached; a story with no `timed` mode gets none.
- With `by: "fallback"` the plan is one scene the user can edit; the screen says the director could not write them.
- The `provider` and `model` of the writer are taken as the same kind of thing the treatment's writer takes: does the server accept the same names for the scenes?
