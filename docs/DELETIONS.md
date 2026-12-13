# Deletions: which ask, and how

The audit of the change `add-generic-delete-confirm` (`@lab/confirm-ui`). **Every** deletion asks through the one shared modal (the owner chose it: no removal is too small, Undo or not). `npm run delete:check` (strict since the last group) fails when a removal action does not: it found 100 when the audit began and finds **0** now. It also fails on the browser's `confirm(` and on a use of a retired confirmation (a kit copy of a Material `ConfirmDialog`, which no longer exist).

## What asks, by place

- `apps/dashboard-full`: every confirmation (about 19 components, the pages inside a project, *Create*, the mix and entry editors, the editor, settings). The **project's message lists everything that goes with it**: its scenes, every video, picture, song and 3D model it made, the clips kept for each scene, its cache.
- `@lab/videoclip-kit`: a line of a piece (with its Undo), the cut that starts a piece, a scene, a member of the cast. *Chop reset* and the chop guard stay as inline questions: they replace the cuts, they delete nothing.
- `@lab/music-studio-kit` (a song), `@lab/model-library-kit` (a pack, a made model), `@lab/blender-scene-kit` (a model of the scene).
- `@lab/motion-edit-kit`: a piece or a slot (the button and the Delete key), an item, a layer, a keyframe, every keyframe, every layer, a line, an extra part, an asset of the theme, a clip of the video lane, a draft, a flow; discarding the changes, leaving with changes, writing the code again, loading the proposal over your changes, saving with code errors. The editor has its Undo for each edit, and the message says so. `@lab/motion-editor` only emits the request: the host asks.
- `@lab/music-motion` (a reference, a learning, a piece, an item of the library, a draft, an own part, a style, a character, the changes of the script), `@lab/video-studio-kit` (a generation, an edit, a motion of the library), `@lab/vector-studio-kit` (a part, with the second step *Delete anyway* when pieces use it; the draft; leaving with changes), `@lab/vector-editor` (a parameter, a keyframe), `@lab/dataset-studio-kit` (the draft, an own preset).
- The generator template provides the confirmation and `generator:verify` checks it.

## Exceptions (each with its reason, in `scripts/delete-confirm.exceptions.json`)

| File | Action | Why it does not ask |
| --- | --- | --- |
| `apps/dashboard-full/src/app/editor/assist-actions/assist-actions.component.html` | `discard` | Discards an assistant proposal that was never applied: nothing stored is deleted and the proposal can be asked for again. |
| `apps/dashboard-full/src/app/editor/describe-reference/describe-reference.component.html` | `discard` | Discards a description the assistant proposed and the person did not use: nothing stored is deleted and it can be asked for again. |
| `apps/dashboard-full/src/app/music/track-assist/track-assist.component.html` | `discard` | Discards an assistant proposal that was never applied: nothing stored is deleted and the proposal can be asked for again. |
| `apps/dashboard-full/src/app/installation/installation-page/installation-page.component.html` | `remove` | The button is enabled only after the person types the confirming word (flow.wordOk): a stronger confirmation than the modal, kept as it is. |
| `libs/motion-edit-kit/src/lib/editor/scenes/scenes-strip/scenes-strip.html` | `strip-dirty-discard` | One of the three answers (Save, Discard, Cancel) of a question that already asks what to do with the unsaved changes before approving the batch: the question is the confirmation, and Cancel stays. |
| `libs/motion-edit-kit/src/lib/editor/vector/leave-dialog/leave-dialog.html` | `vector-leave-discard` | One of the three answers (Save, Discard, Stay) of a native modal dialog that already asks before leaving the vector part with unsaved changes; Escape and the backdrop are Stay. |
| `libs/motion-editor/src/lib/layers/layers.html` | `layer-remove` | The component only emits a request for the host to remove it (it deletes nothing); the host, the editor page of motion-edit-kit, asks through the shared confirmation before it edits the script. |
| `libs/motion-editor/src/lib/timeline/timeline.html` | `text-remove` | The component only emits a request for the host to remove it (it deletes nothing); the host, the editor page of motion-edit-kit, asks through the shared confirmation before it edits the script. |
| `libs/motion-editor/src/lib/timeline/timeline.html` | `piece-remove` | The component only emits a request for the host to remove it (it deletes nothing); the host, the editor page of motion-edit-kit, asks through the shared confirmation before it edits the script. |
| `libs/motion-editor/src/lib/timeline/video-lane/video-lane.html` | `removeItem` | The component only emits a request for the host to remove it (it deletes nothing); the host, the editor page of motion-edit-kit, asks through the shared confirmation before it edits the script. |
| `libs/music-motion/src/lib/library/library-card/library-card.html` | `remove` | The card only emits a request for the page to remove it (it deletes nothing); the page that lists the cards asks through the shared confirmation (askConfirm) before it deletes. |
| `libs/music-motion/src/lib/pieces/piece-card/piece-card.html` | `remove` | The card only emits a request for the page to remove it (it deletes nothing); the page that lists the cards asks through the shared confirmation (askConfirm) before it deletes. |
| `libs/music-motion/src/lib/references/reference-card/reference-card.html` | `remove` | The card only emits a request for the page to remove it (it deletes nothing); the page that lists the cards asks through the shared confirmation (askConfirm) before it deletes. |
| `libs/music-motion/src/lib/style-builder/part-picker/part-picker.html` | `remove` | Takes a part off the selection of a style being built in a form (a chip with a cross): nothing is stored until the style is saved, and the part can be added again from the same list. |
| `libs/video-studio-kit/src/lib/create-panel/references/references.html` | `remove` | Takes a picture off the form of a generation that has not been sent: nothing is stored on the server, the file stays where it was and the person can choose it again. |
| `libs/video-studio-kit/src/lib/create-panel/start-image/start-image.html` | `remove` | Takes a picture off the form of a generation that has not been sent: nothing is stored on the server, the file stays where it was and the person can choose it again. |

Judgement calls the owner may want to reverse: the three assistant `discard` buttons (an unapplied proposal), the pictures of a generation form not yet sent, and the chip of a style being built; all of them hold nothing stored.

**Left now: 0.**
