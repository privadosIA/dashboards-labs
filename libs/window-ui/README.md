# @lab/window-ui

The one **window** every modal uses, except the questions the person must answer and the short modals whose content always fits: a bar that moves it (title, a note, maximize, ×), a corner that resizes it, a maximize that fills the screen and a body that scrolls on its own. It takes only the `--lab-*` tokens of the dashboard it is in, so each dashboard shows it in its own look. Spec `window-ui-kit`; the inventory and the rule of what is left out are in `docs/WINDOWS.md`.

## Use it

```ts
// app.config.ts, once. It also asks the CDK to draw its overlays as popovers, so a select inside a window is not behind it.
provideWindowUi({ lang: 'es' })
```

In a template:

```html
<lab-window [open]="n() !== null" [title]="'Ajustar la pieza ' + n()" [note]="span()" size="large" (closed)="n.set(null)">
  …what it holds…
  <button labWindowFooter type="button">Guardar</button>   <!-- pinned under the body -->
</lab-window>
```

From code, in place of `MatDialog.open`:

```ts
const ref = this.windows.open<string, LicenceData>(LicenceDialog, { size: 'large', data: { entry } });
ref.afterClosed().subscribe((result) => …);   // undefined when it was closed by the ×, Esc or the dark area
```

The component inside reads what it needs:

```ts
protected readonly data = inject<LicenceData>(LAB_WINDOW_DATA);
private readonly ref = inject(LabWindowRef);          // ref.close(result), ref.setNote('…')
protected readonly windowTitle = setWindowTitle($localize`:@@licence.title:Licence`);   // or a signal, when the title follows what it shows
```

```html
<button type="button" labWindowClose>Cancel</button>            <!-- closes with no result, like mat-dialog-close -->
<button type="button" [labWindowClose]="id">Accept</button>     <!-- closes with a result -->
<div class="lab-window-actions"> …buttons that stay in sight at the foot of the scrolling body… </div>
```

`size` is `small | medium | large` (the person can resize it); `testid` and `parts` name the dialog and the parts of its bar for tests (`-bar`, `-title`, `-note`, `-maximize`, `-close`); `panelClass` is for styles a kit scopes to its windows; `scoped` makes the window a busy scope (`busyScope()`); `flush` leaves the content with no padding and no scroll of its own.

## What it does

- Opens as a native `<dialog>` (top layer, focus held inside, Esc and the dark area close it; the dark area only when the press began there). Below 40rem it fills the screen.
- The bar moves it, keeping part of itself on the screen; the bottom-right corner resizes it; the button, and a double click on the bar, maximize and restore it. Each opening starts clean.
- While it is open the container of the CDK overlays lives inside it, so a Material select, menu or dialog opened from inside can be pressed (a modal `<dialog>` makes everything outside it inert).

## Tests

`import '@lab/window-ui/testing'` in a spec (or in the app's `test-setup.ts`) gives jsdom a `showModal` and a `close` that sends the event; `openWindows()`, `windowIsOpen(testid)`, `closeWindow('button' | 'escape' | 'backdrop')` and `closeAllWindows()` find and close them.

`npm run window:check` fails when a dialog outside `scripts/window-attention.json` is opened with `MatDialog` or drawn as a bare `<dialog>`.
