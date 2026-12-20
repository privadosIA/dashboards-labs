# Deletions: which ask, and how

The audit of the change `add-generic-delete-confirm` (`@lab/confirm-ui`). **Every** deletion asks through the one shared modal (the owner chose it: no removal is too small, Undo or not). `npm run delete:check` (strict since the last group) fails when a removal action does not: it found 100 when the audit began and finds **0** now. It also fails on the browser's `confirm(` and on a use of a retired confirmation (a kit copy of a Material `ConfirmDialog`, which no longer exist).

## What asks, by place

- `apps/dashboard-full`: every confirmation (about 19 components, the pages inside a project, *Create*, the mix and entry editors, the editor, settings). The **project's message lists everything that goes with it**: its scenes, every video, picture, song and 3D model it made, the clips kept for each scene, its cache.
- The generator template provides the confirmation and `generator:verify` checks it.

## Exceptions (each with its reason, in `scripts/delete-confirm.exceptions.json`)

| File | Action | Why it does not ask |
| --- | --- | --- |
| `apps/dashboard-full/src/app/editor/assist-actions/assist-actions.component.html` | `discard` | Discards an assistant proposal that was never applied: nothing stored is deleted and the proposal can be asked for again. |
| `apps/dashboard-full/src/app/editor/describe-reference/describe-reference.component.html` | `discard` | Discards a description the assistant proposed and the person did not use: nothing stored is deleted and it can be asked for again. |
| `apps/dashboard-full/src/app/music/track-assist/track-assist.component.html` | `discard` | Discards an assistant proposal that was never applied: nothing stored is deleted and the proposal can be asked for again. |
| `apps/dashboard-full/src/app/installation/installation-page/installation-page.component.html` | `remove` | The button is enabled only after the person types the confirming word (flow.wordOk): a stronger confirmation than the modal, kept as it is. |

Judgement calls the owner may want to reverse: the three assistant `discard` buttons (an unapplied proposal), the pictures of a generation form not yet sent, and the chip of a style being built; all of them hold nothing stored.

**Left now: 0.**
