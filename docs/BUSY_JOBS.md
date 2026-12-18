# Busy jobs: which block, which are background, which can be cancelled

The audit of the change `add-busy-overlay` (`@lab/busy-ui`). **Blocking** means using the screen meanwhile would corrupt or contradict what is running, so the part of the screen the job owns is veiled; **background** work keeps its own card and never veils. **Cancel** is for what the server can stop (its contract has a `…/cancel` route); **Stop waiting** is for a long call the server cannot stop (it abandons the request, says the server may still finish it and reads what the server holds again).

A job goes through `BusyService` (`busy.run(...)`) or it does not block anything: declaring it is the classification.

## videoclip-kit

| Job | Store call | Class | Scope | Label (en) | Ends with |
| --- | --- | --- | --- | --- | --- |
| Chop, chop again, back to the automatic cuts | `chopSong`, `resetCuts` | blocking | page (the whole application) | Chopping the song… | Stop waiting |
| Hear the words again (and chop again; makes the piece of the song when it has none) | `hearWords` | blocking, **one job for both calls** | page | Hearing the words and chopping again… | Stop waiting (stops both calls) |
| Hand edit of the cuts (move, split, join, delete a cut) and its Undo/Redo | `editChop`, `undoChop`, `redoChop` | blocking | the window *Adjust this piece* when it is open, else the page | Changing the cuts… | Stop waiting |
| Undo all the edits of the cuts | `undoAll` | blocking, **one job for the run** (each step is a job on top of it) | the window or the page | Undoing every edit of the cuts… | the inner step's Stop waiting; the run ends when it stops |
| Correct, delete, add a line, give it new times, and Undo/Redo of the lines | `editLines`, `retimeLine`, `undoLines`, `redoLines` | blocking, **one job for the two calls of new times** | the window | Changing the lines… | Stop waiting (stops the run of calls) |
| Write or save the treatment | `writeTreatment`, `saveTreatment` | blocking | page | Writing the treatment… | Stop waiting |
| Write, edit or rewrite the prompts | `writePrompts`, `editPrompts`, `rewritePrompts` | blocking | page | Writing the prompts… / Rewriting the prompts of piece n… | Stop waiting |
| Draw or upload the picture of a member of the cast, approve the cast | `drawPicture`, `uploadPicture`, `approveCast` | blocking | page | Drawing {member}… / Saving the picture of {member}… / Approving the cast… | Stop waiting |
| Make the project from the chop | `makeProject` | blocking | page | Making the project… | Stop waiting |
| Estimate the project (dry run) | `dryRun` | not a job: it answers at once and shows its own estimate | — | — | — |
| Render the project | `RenderStore` | **background**: a run with its own progress, scenes and Cancel in the step | — | — | the run's own cancel |

After **Stop waiting** the store sets `busy` to null, says the server may still finish it (`store.stopped`) and reads what the server holds (`load`). A second start while the server is still at it answers `409` and the page shows the server's words.

## story-studio-kit

| Job | Store call | Class | Scope | Label (en) | Ends with |
| --- | --- | --- | --- | --- | --- |
| Give the story (the director writes the treatment), or write it again | `give` | blocking | page (the whole application) | The director is writing the treatment… | Stop waiting |
| Save the treatment | `saveTreatment` | blocking | page | Saving the treatment… | Stop waiting |
| Approve the treatment | `approveTreatment` | blocking | page | Approving the treatment… | Stop waiting |
| Write the scenes (the director cuts the approved treatment), or write them again | `beats` (`writeBeats`) | blocking | page | The director is writing the scenes… | Stop waiting |
| Save the scenes | `saveBeats` | blocking | page | Saving the scenes… | Stop waiting |
| Approve the scenes | `approveBeats` | blocking | page | Approving the scenes… | Stop waiting |
| Draw the picture of a person of the cast (or draw it again) | `drawReference` (`draw`) | blocking | page | Drawing the picture… | Stop waiting |
| Send the person's own picture | `useOwnPicture` (`own`) | blocking | page | Saving the picture… | Stop waiting |
| Make the costumes | `makeCostumes` (`costumes`) | blocking | page | Making the costumes… | Stop waiting |
| Approve the cast | `approveCast` | blocking | page | Approving the cast… | Stop waiting |
| Have the server choose the voices | `giveVoices` (`voices`) | blocking | page | Choosing the voices… | Stop waiting |
| Save the voices the person chose | `saveVoices` | blocking | page | Saving the voices… | Stop waiting |
| Write the prompts of the shots (all, the missing ones, those with faults) | `writePrompts` (`prompts`) | blocking | page | The director is writing the prompts… | Stop waiting |
| Save the prompts of one shot | `savePrompt` | blocking | page | Saving the prompts… | Stop waiting |
| Rewrite one shot | `rewritePrompt` (`rewrite`) | blocking | page | The director is rewriting the shot… | Stop waiting |
| Install a voice | `installVoice` | background | the card of the voice | Downloading: {bytes} of {total} | none (the card follows `GET /api/downloads/{id}` every 2 s; no veil) |
| Listen to a voice | `listen` | none | the card | — | Stop (the button of the card) |
| Choose the music (a song, a file, none, or a new one) | `score` | blocking | page | Choosing the music… | Stop waiting |
| Check the film (dry run) | `check` | blocking | page | Checking the film… | Stop waiting |
| Make the film | `film` | blocking | page | Making the film… | Stop waiting |
| Send the film to the Run | `sendRun` | blocking | page | Sending the film to the Run… | Stop waiting |
| Start from zero (throw the story away and read what the server holds) | `startOver` | blocking | page | Leaving the story as new… | Stop waiting |

The server cannot stop a writing, so the veil offers **Stop waiting**, never Cancel: the request is abandoned, the store says so (`stopped`) and reads the story again; while the story says `working` the store reads it again every
two seconds until it ends, so a writing that outlives the wait (or a page opened during it) ends up showing its result. A second write is not offered while `working` is set. Choosing a generated score takes as long as a writing (the model writes its prompt) and shows the `working` note of the story; the run that makes the song is not followed here (the Runs screen shows it). Writing the prompts works like writing the scenes (the same wait; `working.task` is `prompts`); choosing voices and writing prompts keep their step open afterwards so the result can be read. Writing the scenes works like writing the treatment: the same wait, the same polling while `working.task` is `beats`. The cast calls answer the whole story at once (a picture is not a job of the server: `working` is only read for the costumes, and the same polling covers it);
one person is drawn at a time.

## apps/dashboard-full

All of these go through `ApiService` (the one place the app talks to the server), so the app's components did not change: the call itself is the job. Every one is **blocking**, **page** scope (the whole application, navigation included), and ends with **Stop waiting**; stopping the wait makes the call fail with `BusyAbandoned` ("You stopped waiting: the server may still finish it."), which the caller shows like any failure because it did not get its answer.

| Job | `ApiService` call | Label (en) |
| --- | --- | --- |
| Delete a project, an animation or a generation item | `deleteProject` | Deleting the project… |
| Restore a version of a project | `restoreProjectVersion` | Restoring the version… |
| Save the project (scenes, music, 3D) | `saveConfig` | Saving the project… |
| Upload a source, a picture or a clip | `uploadSource`, `uploadPicture`, `uploadClip` | Uploading the file… |
| Delete a song, a source file, a model file | `deleteSong`, `deleteSource`, `deleteAsset` | Deleting the song… / the file… |
| Delete or import a model pack, delete a 3D generation | `deleteModelPack`, `importModelPack`, `deleteModelGeneration` | Deleting the pack… / Importing the pack… / Deleting the model… |
| Send or delete a reference voice (a clip as multipart) | `putChatboxVoice`, `deleteChatboxVoice` | Sending the voice… / Deleting the voice… |
| Delete a provider, save or remove a token | `deleteProvider`, `saveToken`, `removeToken` | Deleting the provider… / Saving the token… / Removing the token… |
| Import data, clean the old data | `importData`, `cleanLegacyData` | Importing the data… / Cleaning the old data… |
| Delete a run or many | `deleteRun`, `deleteRuns` | Deleting from the history… |
| Clean the storage of a project | `cleanProjectStorage` | Cleaning the storage of the project… |
| Delete a review or many | `deleteReview`, `deleteReviews` | Deleting the review… |
| Rescan the library, delete a playlist | `rescanLibrary`, `deletePlaylist` | Scanning the library… / Deleting the list… |

**Not jobs (kept as they are):** a song being generated, a render in the queue, the run monitor, a review being made (runs: their own cards and progress); the installs and downloads of models and engines (runs with a window of their own: progress and Cancel through the server's `…/cancel`); plain reads (lists, lookups); the export of a project (a download the person can leave); the upload with its own progress bar (`uploadWithProgress`).

## The other kits

A kit whose server calls all go through a port declares its blocking jobs **once, at the port** (a wrapper that lists the calls); a kit with separate screens declares them where the screen makes the call. In both, only a call that leaves nothing else to do is a job; a **Material dialog** that holds its own `working` state (retouch, video tools, writing lyrics, importing a dataset, the assistant picker) is already a modal window with its own progress, so it keeps it.

| Kit | Blocking (page scope, Stop waiting) | Left as it is, and why |
| --- | --- | --- |
| `music-studio-kit` | Delete a song (`SongsPanel.remove`): *Deleting the song…* | Generating a song and its Cancel (a run: its own card); retry; the engines dialog and the lyrics writer (a window with its own state) |
| `model-library-kit` | Remove a pack (`PacksStore.remove`): *Removing the pack…*; delete a 3D generation (`MakingStore.removeGeneration`): *Deleting the model…* | Install a pack, make a model, their progress and Cancel (runs: their own card); the picker (a dialog with its own state) |
| `blender-scene-kit` | Write the scene's description, save it, draw a frame (`BlenderScene`): *Writing the description of the scene…* / *Saving the description…* / *Drawing the frame…* | Reading the description when the block opens |
| `dataset-studio-kit` | Import a bundle of presets (`PresetsPage`): *Importing the presets…* | Reads and exports |
| `vector-studio-kit` | Delete a part of the catalog (`CatalogPage.removePart`): *Deleting the part…* (a stopped wait is a refusal, never a deletion) | The part editor's pending-change prompt (a choice, not a call) |
| `video-studio-kit` | Delete a video or an edit from the studio and the gallery: *Deleting…* | Generating, retouching and editing a video (runs and dialogs with their own state); the lists are live and show what the server holds after a stopped wait |
| `music-motion` | The animation port's mutating calls, declared once in `animation/blocking-port.ts` (35 calls: saves of the design and script, create and delete a piece, edit a piece, move words, hear the words, models and backgrounds of a piece, split and join clips, drafts, parts, presets, references, library items, what it learned); the server's port only (the in-memory one answers at once) | Reads, polls, `render`, `propose`, `proposeAll`, `writeScenes` and their `follow…` (runs the page follows with their own progress) |
| `motion-edit-kit` | Inherits the animation port above (its editor saves, word moves and drafts go through it) | The guided flow's cards (song, parts, map, render: runs and proposals with their own progress and cancel); dialogs with their own state |
| `motion-editor`, `motion-parts`, `animation-core`, `animation-dataset` | none: pure editors and calculations with no server call of their own | — |
| `vector-editor`, `dataset-import`, `assist-kit` | none beyond their dialogs' own state | the describe dialog, the import dialog and the assistant picker are windows with their own working state |
| `videoclip-kit`, `story-studio-kit`, `dashboard-full` | see their sections above | — |
