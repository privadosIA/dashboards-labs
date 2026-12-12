# Lyrics over your video: walk against the real server

For the change `add-own-video-lyrics-ui` (veritmo request `dashboards-lab-own-video-lyrics.md`, change `add-own-video-lyrics` of the server; contract from veritmo
`bea0867d`, 320 operations). The mock does all of this (`mock-api/own-video.mjs`; markers: a file called `mudo*` has no sound, `noisy*` cannot have its words heard,
`MOCK_OWN_VIDEO=noffmpeg` has no ffmpeg, a project whose id has `lowmem` runs in low memory); only the real server decodes a real video, so write down anything that
differs. Use `dashboard-full` against a server of that version, with a music project and two short videos with sound (one landscape, one portrait if you can) and one
without sound.

## Path

1. **Open the dialog.** In a music project, *Lyrics over your video* (under the tracks, next to *Add a song of your own*, and in the empty state). The rights box is
   unticked and *Make the lyric video* stays disabled until there is a video, a title and the tick.
2. **Choose the video.** An MP4: it goes up at once as a clip (`PUT /sources/{name}?as=clip`) and the title is filled from its name. An MP3 or a FLAC is refused in
   the dialog before anything goes up.
3. **Make it, with no lyrics.** The request has `clip`, `title`, `verse_style: "karaoke"`, `transcribe: false`, `rights_confirmed: true` and `client: "dashboard-full"`,
   nothing else. The answer must be quick (`202 {track_id, piece_id, run_id}`), the dialog closes and the music-in-motion editor opens on the piece. Check:
   - the piece's size and frame rate are the video's (a portrait video gives a portrait piece);
   - `GET /api/music-motion/pieces/{id}` has `own_video` and `script.video` is one item `own-video`, from 0, speed 1, `locked: true`, with the veil 0.15;
   - the pieces over it use only parts that leave the video visible.
4. **Hear the words.** *Words* (top of the inspector) says the times are estimated. *Hear again* hears them (note how long it takes against a third of the song) and
   the piece takes the new times; with lyrics given, they are the lyrics, with none they are what is heard.
5. **The locked video.** On the video lane the block has a lock mark and no start handle; dragging the block only selects it. Dragging its end takes it in and never
   out. The item panel says it is the person's video, offers only the veil and has the clip, the speed and *Remove* disabled. Try to cheat it (a moved item in a saved
   script) and compare the `422` the editor shows with the server's: `video item "own-video" is locked: it cannot be moved (it starts at 0.00 s)`.
6. **Nothing over it.** With the video as long as the song the lane offers no gap; shorten its end and the gap after it offers *Put a clip here*. Try a clip that
   overlaps the locked item from a saved script and note the `422`.
7. **With the words asked for at once.** The dashboard never sends `transcribe: true`; try it by hand (curl) with a short video and note how long the answer takes.
8. **Draw it.** Draw the piece: the panel says the video keeps your video's own sound. Play the result and compare its sound with the original (copied, or encoded
   once at 320k when the MP4 does not take the codec: the run says so).
9. **Refusals.** A video with no sound gives `422 ... has no sound`; without ffmpeg `503` (the dialog says the server cannot take the sound now); a run active or the same
   title twice gives `409`. A veil above 0.8 is stopped in the dialog before sending. The uploaded video stays for a retry (the retry does not upload again).
10. **Open the video.** Open the finished video with *Open a file*: *What it was made on* lists the video (movie icon, title, length, start of its hash) and says it
    cannot be downloaded.
11. **The runs.** In *Runs*, a run that used the low memory mode shows `low-memory` among its options.

## Questions for the walk

- With `transcribe: false` is the answer really quick for a long video (the decoding of the sound and the copy of the video still happen before the answer)?
- Does `PUT .../script` refuse an item that overlaps the locked one with the track's own `overlaps` text, as the mock does?
- Is the locked item kept when a proposal (*Propose*) rewrites the script? The contract says proposals keep it.
- Does the editor's **Hear again** keep the locked item and the script the person edited (`script_warning`)?
