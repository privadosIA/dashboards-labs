# Reference voices (Chatbox) against the real server

`add-chatbox-voices-ui` — **not walked against the real server.** Veritmo's server answers the library and lists `chatbox` among the engines, but the owner left the service uncompiled and without models for now: what can be
checked today is the empty state and the refusals; uploading a voice and listening need the service built and the models in `models/chatbox`.

The server **never starts the service by itself** (like HeartMuLa and DiffRhythm2): an upload, a preview with a `chatbox:` voice and measuring a story with it stopped are `503` with `reason: not_running`. The service is started and
stopped from the card of **Settings, Music**, from the list of services of **Environment** (next to HeartMuLa, DiffRhythm2 and LAION-CLAP), from the page **Models, Reference voices** and from the step Voices of a story.

## What to check today (service not installed)

1. **The library.** Open *Models, Reference voices*: `GET /api/voices/chatbox` answers, the list is empty (*No voice yet*), the state says why the service cannot speak (`reason: no_service`, the server's words) and *Start the voice service* is off.
2. **The card and the list.** *Settings, Music* has the card *Reference voices (Chatbox)* with the same reason, and *Environment* lists `chatbox` among the music services with Start off.
3. **A refusal.** Pick a clip and try to add a voice (Add is off while the service does not run: to see the `503` call `PUT /api/voices/chatbox/{id}` with `consent=true` by hand); the page shows the message as written.

## What needs the service built and the models in place

4. **Start it.** *Start the voice service* (`POST /api/music/engines/chatbox/start`, `202`): the state is read (`GET /api/music/engines`) until `chatbox` is available; the card and the page say *Starting…* meanwhile. *Stop* is `.../stop` (`409` if a run uses it).
5. **Add a voice.** A clip of 3 to 30 seconds, a name, an id, a language, an engine and the consent (the box is never pre-checked): `PUT /api/voices/chatbox/{id}` as multipart, `201`. Check that the clip is **not** cut or converted by the page.
6. **The refusals in the server's words.** A clip of 2 s and one of 45 s (`422` with the length), a bad id, an unknown engine, a file that is not audio, one over 32 MB (the page refuses it before sending, the server says `413`).
7. **Replace and delete.** *Replace* fills the form with the voice (the consent unchecked again) and the same id answers `200`; *Delete* asks first (`204`).
8. **The step Voices.** With a voice in the library the selects of the step Voices list it last, as `Name (Engine, cloned voice)`, one option for each engine with models. Choose it: `PUT .../story/voices` with `chatbox:<id>@<engine>` and no `speaker`. The line *The voice service is stopped* offers *Start the voice service*; *Listen* with the service stopped is `503` and the step says so.
9. **Listen.** `POST /api/tts/preview {voice: "chatbox:<id>@<engine>"}`: `404` not in the library, `503` with the reason, `400` over 600 characters. **Assumed: the first sound takes seconds (and on the processor, `container.gpu: -1`, 2 to 3 seconds for each second of speech); the page waits for it.**
10. **A package from another machine.** A story that names a cloned voice this machine lacks: **assumed** `missing_voices` is a list of names (or objects with `name`); the step lists them and asks for another voice or for the voice in the library.

Assumptions: `missing_voices` is not typed in the contract; a voice `chatbox:<id>` without `@engine` may come back and is shown with the label the server gives; the automatic choice never picks a cloned voice.
