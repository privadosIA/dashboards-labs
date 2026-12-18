# Windows

Every modal that is not a question uses the one window of `@lab/window-ui` (spec `window-ui-kit`, change `unify-window-modals`): a bar that moves it (title, a note, maximize, ×), a corner that resizes it, a maximize and a body that scrolls on its own. The reference is "Ajustar la pieza" of the videoclip.

## The owner's rule

- A modal that asks a question the person must answer before something happens (**attention**) stays as it is: the confirmation of a deletion (`@lab/confirm-ui`) and "leave without sending".
- A modal whose content **always fits** (one or two fields, a single choice: **fits**) stays as it is. Today: the project name, the client colour and the client label.
- A **full-screen viewer** driven by gestures (**fullscreen**) stays as it is: the phone's picture viewer, which a bar and a corner would only take room from (left out by the assistant; the owner can say otherwise).
- Every other modal, in every dashboard and library, takes the window. The licence, whose text can be long, does too; the mixer and the timeline too (they lose the grips on every edge and the hint line, and keep the corner).

The list of modals left out, with the reason of each, is `scripts/window-attention.json`; `npm run window:check` reports every modal that is outside the window and is not on that list (`--list` prints all of them). It is strict: it fails the build.

## Use it

```ts
// app.config.ts, once (it also asks the CDK to draw its overlays as popovers, so a select inside a window is not behind it)
provideWindowUi({ lang: 'es' })
```

```html
<!-- in a template -->
<lab-window [open]="n() !== null" [title]="'Ajustar la pieza ' + n()" [note]="span()" size="large" (closed)="n.set(null)"> …what it holds… </lab-window>
```

```ts
// from code, in place of MatDialog.open
const ref = this.windows.open(LicenceDialog, { title: 'Licencia', size: 'large', data: { entry } });
ref.afterClosed().subscribe((result) => …);
// the component: inject(LAB_WINDOW_DATA) for its data, inject(LabWindowRef).close(result) to close
```

## The waves

| Wave | What | State |
|---|---|---|
| 1 | the library; adjust-piece; the recipe dialog (*How this file was made*) | done |
| 2 | the Material dialogs of `dashboard-full`: metadata, licence, extract, own song, own video, videoclip, repaint, separate, import wizard, package import, project details, project history, storage, install (music backend), gallery lightbox, mixer, motion timeline | done (the old `FloatingWindow` and its styles are gone) |
| 3 | the native dialogs of `motion-edit-kit` (help, new part, preview, scene, panel modal), `vector-editor` (describe, send) and `vector-studio-kit` (help) | done; left out: `hear-dialog` (a question with a choice: attention) and the parameter form of `properties` (fits) |
| 4 | `model-library-kit` (generate model, install plan, import pack, picker, viewer), `music-motion` (preview), `music-studio-kit` (AI, style tags, engines), `video-studio-kit` (retouch, video tool, motion library, viewers), `dataset-import`, `server-connection` (connection) | done |
| 5 | the two summaries added after the waves: the film of the story (`story-studio-kit` `film-summary`) and what a run will do (`videoclip-kit` `launch-summary`); `window:check` found them | done (2026-12-18) |

## Left out

| Modal | Kind | Why |
|---|---|---|
| confirmation of a deletion (`libs/confirm-ui`) | attention | the question before a deletion |
| `motion-edit-kit` `leave-dialog` | attention | leave the vector editor with work not sent |
| `dashboard-full` project name | fits | one field |
| `dashboard-full` client colour | fits | choosing a colour |
| `dashboard-full` client label | fits | one field |
| `dashboard-full` phone picture viewer | fullscreen | fills the screen, driven by gestures |
| `motion-edit-kit` hear dialog | attention | asks before the words are heard again, with a choice |
| `vector-editor` parameter form of the properties panel | fits | a short form |
