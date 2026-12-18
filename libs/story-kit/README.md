# @lab/story-kit

How a dashboard talks to the **story** routes of the server (`/api/projects/{id}/story...`): a story told as text that is made into a film step by step (the
treatment, the beats and their dialogue, the cast and its costumes, the voices, the prompts of each shot, the score, the film). It holds the model, the port and
the server adapter. **It has no screen, no style, no text for a screen, no mock and no in-memory adapter yet.**

```ts
import { ServerStory, STORY } from '@lab/story-kit';

// in the providers of a host that has an `ApiClient` (`@lab/api-client`)
{ provide: STORY, useFactory: () => new ServerStory(inject(ApiClient)) }
```

```ts
story.load('mar')                                   // Observable<Story>: all of it, and `next`, the step to show
story.give('mar', { text, mode: 'timed', seconds: 60, language: 'es' })
story.makeFilm('mar', { dryRun: true, speech: 'model' })   // Observable<Film>
```

- **Every answer is the whole story** (`Story`), whose `next` says which step to show, so a screen is drawn from one answer. Three routes answer something else:
  the voices (`StoryVoices`), the film (`Film`) and the pictures (`referenceUrl`, `costumeUrl`: an address, nothing is downloaded).
- **`shots` has one entry for each clip** (`b01-1`, `b01-2`: a long line is cut at its pauses), so a story can have more shots than beats. They are never grouped here.
- **What is not sent is not decided here**: `speech`, the writer (`provider`, `model`), the image model and every other option go only when the person chose them.
- **A refusal is a `StoryFailed`** with the server's own sentence, untouched, and a `kind`: `busy` (409), `refused` (400, 422), `missing` (404), `tooBig` (413),
  `unavailable` (503) or `failed`. The server gives no reason a machine can read: a screen that wants to explain more reads its own condition and shows the
  sentence under its own words.
- The contract describes most of these objects only as "an object", so they are read as loose JSON in `server.mapping.ts`: a missing field has its default, and the
  fields the library does not know travel in `extra` (the treatment, each cast member, costume and beat, each prompt) and are sent back when the person edits, so a
  field the server adds later is not erased. `src/lib/fixtures/` has the server's own samples the readers are tested against.

```bash
npx ng test story-kit
```
