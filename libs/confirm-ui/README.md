# @lab/confirm-ui

The one confirmation every dashboard shows **before anything is deleted**: a modal in the dashboard's own look (only its `--lab-*` tokens), in Spanish and English, with a message of one shape for every deletion. Spec `confirm-ui-kit`.

**Every deletion asks, with no exception by size** (the owner's rule): a project, a song, a run, and also a line, a layer or a keyframe of an editor, even where there is an Undo (the closing line then says so).

## Use it

```ts
// app.config.ts, once
provideConfirmUi({ lang: 'es' })
```

```html
<!-- the common case: a button that deletes -->
<button type="button" [labConfirmDelete]="{ thing: song.title, noun: 'canción', lost: ['sus portadas'] }" (confirmed)="remove(song)">Borrar</button>
```

Use `(confirmed)` for the deletion and **never** `(click)` on the same element (the directive stops the click, so nothing runs before the answer).

```ts
// from code
const { confirmed, option } = await this.confirm.ask({
  thing: project.name,
  noun: 'proyecto',
  lost: ['sus escenas', 'cada vídeo, imagen, canción y modelo 3D que hizo', 'sus clips y su caché'],
  option: 'Borrar también los archivos que generó',
});
if (confirmed) await this.delete(project, option);
```

## The request (`ConfirmRequest`)

| Field | What it says |
| --- | --- |
| `thing` | The name in the question: «¿Seguro que quieres borrar “thing”?» |
| `noun` | The word of the button: "Borrar canción" |
| `lost` | Everything that goes with it, one line each (the list under "También se borra:") |
| `kept` | What is **not** deleted and might be thought to be ("No se borra:") |
| `undo` | The dashboard keeps an Undo: the last line says "Puedes deshacerlo con Deshacer." instead of "No se puede deshacer." |
| `option` | An optional extra, unchecked by default; the answer says whether it was checked |
| `question`, `confirmLabel`, `detail` | For a destructive ask that is not a deletion (replace the cuts, throw away what was corrected) |

The library composes the sentences from these facts, so the **shape of the message is the library's**.

## How it behaves

- A native `<dialog>` opened with `showModal()` (the top layer): it comes out above anything, another dialog (native or Material) included.
- **Cancel has the focus** when it opens, so Enter does not delete. The confirm button is the colour of danger and apart from Cancel; Escape, Cancel and a press-and-release on the dark area answer no (a drag that ends over the dark area does not).
- `aria-labelledby` the question, `aria-describedby` the message; the focus goes back to the opener (the nearest control of its container when it is gone because the thing was deleted).
- A confirmed delete is a **blocking job** of `@lab/busy-ui`: the modal closes first.

## Tests

```ts
import { answerConfirm } from '@lab/confirm-ui/testing';

button.click();
await answerConfirm('yes');            // or 'no'; { option: true } ticks the optional box
```

`@lab/confirm-ui/testing` also installs a jsdom stand-in for `showModal()`.

## The check

`npm run delete:check` fails when a removal action (a handler or test id named delete, remove, borrar, quitar, eliminar, discard) does not go through the modal, or the browser's `confirm(` is used. Exceptions are listed in `scripts/delete-confirm.exceptions.json` with a written reason.
