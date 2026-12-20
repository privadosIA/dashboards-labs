# @lab/busy-ui

The layer every dashboard uses for jobs that **leave nothing else to do while they run**: it makes the part of the screen the job owns unreachable, says what is being done with a small animation, and lets the person Cancel or Stop waiting.
It draws only with the host dashboard's `--lab-*` tokens, so each dashboard keeps its own look.

## Use it

Provide it once, with the dashboard's language, and wrap the application (and any window that starts jobs of its own) in a scope:

```ts
// app.config.ts
provideBusyUi({ lang: 'es' })
```

```html
<!-- the shell: the whole application, navigation included -->
<lab-busy-scope [page]="true"> … </lab-busy-scope>

<!-- inside a native <dialog> window: its own scope, so its jobs veil the window -->
<dialog> <lab-busy-scope> … </lab-busy-scope> </dialog>
```

Declare a job with `BusyService`:

```ts
const busy = inject(BusyService);

// An observable (or a promise) that runs as a blocking job: it starts on subscribe and ends when it completes, fails or is unsubscribed.
busy.run({ label: 'Chopping the song…', cancel: { kind: 'abort', then: () => this.load() } }, this.port.chop(song)).subscribe(…);

// Or by hand, for work that is not one observable:
const job = busy.start({ label: 'Importing…' });
job.update({ progress: { done: 2, of: 5 } });
job.end();
```

## Blocking or background

Declaring a job **is** the classification: a call that does not go through `BusyService` blocks nothing. Declare a job when using the screen meanwhile would corrupt or contradict what is running (the chop being replaced, the words being heard, a hand edit being sent, a delete). A run the person can leave in the background (a song being generated, a render in the queue) keeps its own card and **never** calls the service.

## Cancel tells the truth

| `cancel` | Button | What it does |
| --- | --- | --- |
| `{ kind: 'server', run }` | **Cancel** | Asks the server to stop (a run, an install, a download, a 3D generation). The job ends when its source reports it stopped; a refusal is shown in the server's words and the job goes on. |
| `{ kind: 'abort', then? }` | **Stop waiting** | Abandons the request, ends the job at once and runs `then` (read again what the server holds). The veil says the server may still finish it. The observable of `run` completes with no value. |
| none | no button | The job cannot be ended; its sentence should say why. |

## Behavior

- The covered part is **inert from the first moment** (no press, focus or key); the veil is drawn after `showAfter` (300 ms) so a quick call flashes nothing.
- When the job ends the content is usable at once; a drawn veil fades out (`fadeOut`, 200 ms) and blocks nothing while it does.
- After `slowAfter` (20 s, or one and a half times `expectedSeconds`) it adds "taking longer than usual".
- A polite live region says the sentence at the start and "done" at the end; the focus goes to the button (or the card) while the veil is up and back to the control that had it.
- Reduced motion: the indicator is still.
- Several jobs in one scope: the veil shows the most recent and stays until the last has ended.
- A scope that is destroyed ends its jobs; with `abortOnDestroy` it abandons the request too.

Spec `busy-ui-kit`.
