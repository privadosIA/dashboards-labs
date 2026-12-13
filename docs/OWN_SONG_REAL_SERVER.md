# A song of your own: walk against the real server

For the change `add-own-song-upload` (veritmo request `dashboards-lab-own-song.md`, change `add-own-song` of the server, `bdc45cad` and `8e2d6538`; contract from veritmo
`2c6ed395`, 317 operations). The mock does all of this (`mock-api/own-song.mjs`, `VERITMO-MOCK:ownsong` for the import); only the real server copies a real file, so
write down anything that differs. Use `dashboard-full` against a server of that version, with a music project and a short MP3 and a WAV of your own.

## Path

1. **Add a song of your own.** In a music project, *Add a song of your own* (under the tracks, and in the empty state). The dialog opens with *The rights are yours* ticked
   **off**. *Add the song* stays disabled until there is a file, a title and the tick. The text says that you answer for the song and the lyrics and that the
   music video burns the lyrics in.
2. **Choose the file.** An MP3: it goes up at once and the title is filled from its name. A WAV works too. A video (an MP4): the server takes its sound; note the name
   it ends up with in `sources/`. A FLAC, an M4A or an OGG is refused in the dialog before anything goes up and says to convert it.
3. **Transcribe.** With Whisper installed, *Transcribe* fills the box (and the language if you had not chosen one). Nothing is saved yet: closing the dialog
   adds nothing. With text already in the box it asks before replacing it. Without `whisper-cli` or the model it says what is missing.
3b. **The detected language** (change `add-detected-language-ui`; the server must be restarted with the confidence of the detection, veritmo `1ab59004` or later). Without choosing a language, *Transcribe* a song whose voice comes after a long instrumental intro: the dialog says *Detected language: Spanish (high confidence)* (the server's `language_confidence` is 0.999 for a clear one), fills the language field and keeps the lyrics in the box. With a source whose voice the windows cannot agree on (a mix of two languages, or a very noisy one) the answer has `language_candidates` or a confidence under 0.6: the dialog says it is not clear which language is sung, offers each candidate with its share (*Spanish, 68 %*), leaves the field on *detect it* and keeps the lyrics; choosing a candidate (or any language in the field) fills the field and is what `vocal_language` carries. Choose a language first and *Transcribe*: the request carries `language`, and the dialog says nothing about detection (the answer has neither `language_confidence` nor `language_candidates`). Note the real confidence of your files and whether `language_candidates` ever names a language outside the list of ten. On a server not yet restarted the answer has neither field and the dialog says only *Detected language: Spanish*.
4. **Add it.** The request carries `rights_confirmed: true`, the title, the lyrics only if you wrote or read them, `instrumental` only if ticked, `vocal_language`
   only if chosen, and `client: dashboard-full`. The dialog closes, the run panel shows a run of only that track, and when it ends the song is in the results of its
   track with the **Yours** label and no seed, engine or model line. Check `GET /api/projects/{id}/songs` and `GET /api/library`: `origin: "own"`, `generator: ""`.
5. **What the song offers.** *Create music video*, *Separate into instruments*, *Download* and *Delete* are there; *Regenerate*, *Extend*, *Repaint* and *Pin seed* are not.
   The track of the project is a read-only row (*A song of your own*, its file and its lyrics) with no prompt error and no *Create this track*. The library shows
   the label instead of a generator, and choosing a generator in its filter leaves the song out.
6. **The music video.** Make a music video from it as from any song (chop, direction, karaoke): note whatever the karaoke does with the lyrics you gave.
7. **Refusals.** While a run is active the button is disabled; if it is started anyway the server answers `409` and the dialog says a run is active or the id is
   taken. The same title twice gets `-2`. A source that was deleted gives `422`. The uploaded file stays for a retry (the retry does not upload again).
8. **Open the video.** Open the finished video with *Open a file*: besides the models it lists *What it was made on* with the song's title, length and the start of its
   hash, and says it cannot be downloaded. Compare the hash with the one of the file you brought (`sha256`).

## Questions for the walk

- Does the server's `PUT /sources/{name}` of a video keep the video or convert it to audio (the dialog takes the name it answers)?
- Does the project's `manifest.json` carry `origin: "own"` (the music page reads that to draw the label)? The library and `GET /songs` do; if the manifest does not, the
  label is missing in the results of the track and the page needs the library entry instead.
- Is the `client` of the song the one the dialog sent, or the project's?
