import type { Lang } from './language';
import type { WriterOption } from '@lab/story-kit';
import type { BarId } from '../story/steps';

/** Every text the screens show, in each language. Add a key here and TypeScript asks for both languages. */
export interface Texts {
  title: string;
  /** The project the story is about. */
  project: (id: string) => string;
  loading: string;
  loadFailed: string;
  retry: string;
  /** Before the sentence of the server. */
  failed: string;
  /** Said under the server's words when it could not do it now (no model can write or draw). */
  unavailable: string;
  dismiss: string;
  stepsLabel: string;
  /** The chip in the head of the page: this page is the story of a project. */
  label: string;
  /** The buttons under the open step. */
  pager: { label: string; previous: string; next: string };
  steps: Record<BarId, string>;
  /** What a step of the bar says about itself to a screen reader and in its tip. */
  hint: { done: string; todo: string; waiting: (need: string) => string };
  /** The step Cast: a picture for each person, the costumes, and the approval of all of them. */
  cast: {
    intro: string;
    none: string;
    picture: (name: string) => string;
    noPicture: string;
    unreadable: string;
    source: { generated: string; own: string };
    drawnWith: (model: string) => string;
    draw: string;
    drawAgain: string;
    own: string;
    drawing: string;
    modelAuto: string;
    tooBig: string;
    wrongType: string;
    redraw: { question: (name: string) => string; confirm: string; detail: (lostCostumes: number, lostApproval: boolean) => string };
    costumes: {
      title: string;
      none: string;
      make: string;
      makeFirst: string;
      who: (member: string) => string;
      anywhere: string;
      inPlace: (place: string) => string;
      fromTo: (from: number, to: number) => string;
      from: (from: number) => string;
      until: (to: number) => string;
      pictureOf: (member: string, look: string) => string;
      notMade: string;
      serverSaid: string;
    };
    approve: string;
    approved: string;
    needsTitle: string;
    needs: { member: (name: string) => string; costume: (member: string, look: string) => string };
  };
  /** The step Voices: a voice for each person who speaks, to listen to and to change, and the voices to install when the language has none. */
  voices: {
    intro: string;
    loading: string;
    none: string;
    gender: { female: string; male: string; none: string };
    silent: string;
    line: string;
    noLine: string;
    voice: string;
    choose: string;
    noVoice: string;
    groups: { other: string; unspecified: string; cloned: string };
    cloned: {
      serviceStopped: string;
      noModels: (detail: string) => string;
      start: string;
      stop: string;
      starting: string;
      running: string;
      startFailed: (why: string) => string;
      onProcessor: string;
      missingTitle: string;
      missing: (names: string) => string;
      missingHelp: string;
    };
    listen: string;
    stop: string;
    listening: string;
    cannotPlay: string;
    give: string;
    giveAgain: string;
    notesTitle: string;
    faultsTitle: string;
    missingTitle: string;
    missingText: (names: string, language: string) => string;
    install: { button: (label: string) => string; starting: string; running: (bytes: string, total: string) => string; runningUnknown: (bytes: string) => string; queued: string; cancelled: string; failed: (why: string) => string };
    replace: { question: string; confirm: string; detail: (count: number) => string };
    next: string;
  };
  /** The step Prompts: what each shot of the film is drawn from, to write, to edit and to ask again. */
  prompts: {
    intro: string;
    none: string;
    shot: (scene: string) => string;
    where: (place: string) => string;
    who: (names: string) => string;
    nobody: string;
    seconds: (s: number) => string;
    says: (who: string, text: string) => string;
    silent: string;
    by: { director: string; fallback: string; user: string };
    noPrompts: string;
    reviewTitle: string;
    write: string;
    writeMissing: string;
    writeReview: string;
    writer: string;
    counts: (written: number, total: number, review: number) => string;
    replace: { question: string; confirm: string; detail: (count: number) => string };
    save: string;
    needsImage: string;
    rewriteTitle: string;
    rewrite: string;
    rewriteNeedsPrompts: string;
    rewriteEmpty: string;
    rewriteLong: string;
    ready: string;
    sizes: { wide: string; medium: string; close: string; detail: string };
  };
  /** What the veil of the busy layer says while a job that blocks the page runs, and what the page says after Stop waiting. */
  /** The step Film: the music, how the film is made, the check and the run. */
  film: {
    intro: string;
    musicTitle: string;
    musicNow: {
      none: string;
      nothing: string;
      generate: (project: string, prompt: string) => string;
      song: (project: string, track: string, variant: number | null) => string;
      file: (file: string) => string;
      left: (why: string) => string;
      run: (id: string) => string;
    };
    musicApply: string;
    musicWriter: string;
    howTitle: string;
    modelHint: string;
    check: string;
    needService: string;
    madeTitle: string;
    made: (scenes: number, seconds: number) => string;
    send: string;
    sent: (id: string) => string;
    openRun: string;
    summary: {
      title: string;
      intro: string;
      film: (scenes: number, seconds: number) => string;
      usesTitle: string;
      rows: { cast: string; shots: string; retouch: string; animation: string; voices: string; subtitles: string; lipsync: string; music: string };
      values: {
        cast: (cast: number, costumes: number, models: string) => string;
        noCast: string;
        best: string;
        animationOwn: string;
        animationModel: string;
        engine: (name: string, sound: boolean) => string;
        voices: (list: string) => string;
        modelSpeaks: string;
        on: string;
        off: string;
        musicFile: (file: string, source: string) => string;
        musicNone: string;
        musicLeft: (why: string) => string;
      };
      source: { generate: string; file: string; song: (track: string) => string };
      warnings: string;
      noWarnings: string;
      cancel: string;
      make: string;
    };
  };
  /** The two combos that choose who writes. */
  writerPick: { provider: string; model: string; auto: string; hint: string; label: (o: WriterOption) => string };
  busy: { score: string; check: string; film: string; sendRun: string; give: string; save: string; approve: string; beats: string; saveBeats: string; approveBeats: string; draw: string; own: string; costumes: string; approveCast: string; voices: string; saveVoices: string; prompts: string; savePrompt: string; rewrite: string; startOver: string; stopped: string };
  /** The step Beats: the scenes the director writes from the approved treatment, to edit, save and approve. */
  beats: {
    intro: string;
    none: string;
    write: string;
    writeAgain: string;
    writer: string;
    replace: { question: string; confirm: string; detail: string };
    writing: string;
    title: string;
    by: (by: string) => string;
    fallback: string;
    film: (seconds: number) => string;
    scene: (n: number) => string;
    unnamedPlace: (n: number) => string;
    addBeat: string;
    removeBeat: string;
    beatNoun: string;
    beatName: (n: number, action: string) => string;
    moveUp: string;
    moveDown: string;
    lines: string;
    noLines: string;
    addLine: string;
    removeLine: string;
    lineNoun: string;
    lineName: (who: string, text: string) => string;
    notInScene: string;
    peopleNote: string;
    serverFound: string;
    needsTitle: string;
    needs: { noBeats: string; noAction: string; place: string; people: string; speaker: (who: string) => string; empty: string; long: string };
    forBeat: (n: number, sentence: string) => string;
    promptsNote: string;
    save: string;
    approve: string;
  };
  /** Start from zero: throws the whole story away (in the head of the page, in every step). */
  startOver: { button: string; tip: string; question: string; confirm: string; lost: string[]; kept: string[] };
  /** The step Story. */
  story: {
    intro: string;
    give: string;
    giveAgain: string;
    writing: string;
    /** The sentence under the button while it cannot be pressed. */
    needsText: string;
    needsSeconds: string;
    /** What the confirmation says before the story replaces a treatment. */
    replace: { question: string; confirm: string; detail: string };
    hasTreatment: string;
  };
  /** The step Treatment. */
  treatment: {
    intro: string;
    none: string;
    by: (who: string) => string;
    fallback: string;
    editTitle: string;
    cast: string;
    places: string;
    costumes: string;
    castEmpty: string;
    placesEmpty: string;
    costumesEmpty: string;
    addMember: string;
    addPlace: string;
    addCostume: string;
    needMemberFirst: string;
    remove: string;
    memberNoun: string;
    placeNoun: string;
    costumeNoun: string;
    /** The name a costume has in a question: who wears it, and where. */
    costumeName: (member: string, place: string) => string;
    unnamed: string;
    /** What a costume says about the beats it covers; shown, not edited. */
    beats: (from: number | null, to: number | null) => string;
    save: string;
    approve: string;
    writeAgain: string;
    /** What the screen says is missing before it can be approved. */
    missingTitle: string;
    missing: { logline: string; palette: string; arc: string; noMember: string; memberName: string; memberTwice: string; noPlace: string };
    picturesNote: string;
  };
  /** What a model is writing now. */
  working: { treatment: string; beats: string; costumes: string; prompts: string; seconds: (s: number) => string };
}

const en: Texts = {
  title: 'Story',
  project: (id) => `Project: ${id}`,
  loading: 'Reading the story…',
  loadFailed: 'The story could not be read.',
  retry: 'Try again',
  failed: 'The server said:',
  unavailable: 'No model can do this right now. Check Models and Settings, then try again.',
  dismiss: 'Close',
  stepsLabel: 'Steps of the story',
  label: 'Story',
  pager: { label: 'Previous and next step', previous: 'Previous', next: 'Next' },
  steps: { story: 'Story', treatment: 'Treatment', beats: 'Beats', cast: 'Cast', voices: 'Voices', prompts: 'Prompts', film: 'Film' },
  beats: {
    intro: 'The director cuts the approved treatment into scenes: where each one is, who is in it and what they say. Read them, correct them and approve them to go on.',
    none: 'The scenes are not written yet.',
    write: 'Write the scenes',
    writeAgain: 'Write them again',
    writer: 'The model that writes',
    replace: { question: 'Write the scenes again?', confirm: 'Write them again', detail: 'The new scenes replace these ones, with the changes you made.' },
    writing: 'Writing…',
    title: 'The scenes',
    by: (by) => (by === 'fallback' ? 'A plain plan' : by === 'user' ? 'Edited by you' : 'Written by the director'),
    fallback: 'The director could not write the scenes: this is a plain plan that you can edit, or you can write them again.',
    film: (seconds) => `As planned, the film lasts about ${Math.round(seconds)} s.`,
    scene: (n) => `Scene ${n}`,
    unnamedPlace: (n) => `Place ${n}`,
    addBeat: 'Add a scene',
    removeBeat: 'Remove the scene',
    beatNoun: 'scene',
    beatName: (n, action) => (action ? `Scene ${n}: ${action.length > 60 ? `${action.slice(0, 60)}…` : action}` : `Scene ${n}`),
    moveUp: 'Move up',
    moveDown: 'Move down',
    lines: 'What they say',
    noLines: 'Nobody speaks here: the scene lasts the seconds above.',
    addLine: 'Add a line',
    removeLine: 'Remove the line',
    lineNoun: 'line',
    lineName: (who, text) => `${who || 'Someone'}: ${text.length > 40 ? `${text.slice(0, 40)}…` : text}`,
    notInScene: 'not in the scene',
    peopleNote: 'Up to four people in a scene.',
    serverFound: 'What the checks found:',
    needsTitle: 'It cannot be approved yet:',
    needs: {
      noBeats: 'There are no scenes.',
      noAction: 'It has no action.',
      place: 'Its place does not exist in the treatment.',
      people: 'It has more than four people.',
      speaker: (who) => `${who || 'Someone'} speaks but is not in the scene.`,
      empty: 'A line has no text.',
      long: 'A line is over 220 characters.',
    },
    forBeat: (n, sentence) => `Scene ${n}: ${sentence}`,
    promptsNote: 'This story already has prompts: the ones of the scenes you change will be taken away.',
    save: 'Save',
    approve: 'Approve',
  },
  startOver: {
    button: 'Start from zero',
    tip: 'Throws away the text, the treatment and everything written after it, and starts again from the first step. The project and the film already made stay.',
    question: 'Start the story of this project from zero?',
    confirm: 'Start from zero',
    lost: ['the text of the story', 'the treatment, with its cast and its costumes', 'the beats, the voices and the prompts', 'the score and the spoken lines', 'the pictures of the cast and of the costumes'],
    kept: ['the project', 'the scenes of the film as it was already made, with their sources', 'the song of the score, which is a project of its own'],
  },
  hint: { done: 'done', todo: 'what comes now', waiting: (need) => `waits for: ${need}` },
  cast: {
    intro: 'Each person of the story gets one picture that every scene of the film draws them from. Draw it from the description, say what you want drawn, or use your own picture. Then make the costumes and approve the cast.',
    none: 'The treatment has no cast. Add people to it in the step Treatment.',
    picture: (name) => `Picture of ${name}`,
    noPicture: 'No picture yet.',
    unreadable: 'The picture could not be read.',
    source: { generated: 'Drawn', own: 'Your own picture' },
    drawnWith: (model) => `with ${model}`,
    draw: 'Draw',
    drawAgain: 'Draw again',
    own: 'Use my own picture',
    drawing: 'Drawing…',
    modelAuto: 'The server chooses',
    tooBig: 'The picture is larger than 10 MB.',
    wrongType: 'Use a PNG, JPEG or WebP picture.',
    redraw: {
      question: (name) => `Change the picture of ${name}?`,
      confirm: 'Change the picture',
      detail: (costumes, approval) =>
        [
          costumes ? `${costumes === 1 ? 'The costume picture' : `The ${costumes} costume pictures`} of this person ${costumes === 1 ? 'was' : 'were'} drawn from the old picture and will be lost.` : '',
          approval ? 'The approval of the cast is taken back.' : '',
        ]
          .filter(Boolean)
          .join(' '),
    },
    costumes: {
      title: 'Costumes',
      none: 'The treatment has no costumes: the cast is approved with its pictures alone.',
      make: 'Make the costumes',
      makeFirst: 'Draw every person who wears one first.',
      who: (member) => `${member} wears`,
      anywhere: 'anywhere',
      inPlace: (place) => `in ${place}`,
      fromTo: (from, to) => `from scene ${from} to scene ${to}`,
      from: (from) => `from scene ${from}`,
      until: (to) => `until scene ${to}`,
      pictureOf: (member, look) => `${member} in ${look}`,
      notMade: 'Not made yet.',
      serverSaid: 'The server says:',
    },
    approve: 'Approve the cast',
    approved: 'The cast and its costumes are approved.',
    needsTitle: 'To approve the cast:',
    needs: { member: (name) => `${name} has no picture.`, costume: (member, look) => `The costume of ${member} (${look}) has no picture.` },
  },
  voices: {
    intro: 'Each person who speaks needs a voice. The server can choose them, or you can pick one for each; listen to a voice with the first line the person says.',
    loading: 'Reading the voices…',
    none: 'There is nobody in the cast.',
    gender: { female: 'Female', male: 'Male', none: 'The story does not say their gender' },
    silent: 'Does not speak in any scene, so needs no voice.',
    line: 'First line',
    noLine: 'No line to listen to.',
    voice: 'Voice',
    choose: 'Choose a voice',
    noVoice: 'No installed voice for this person.',
    groups: { other: 'other voices', unspecified: 'voice with no gender', cloned: 'cloned voice' },
    cloned: {
      serviceStopped: 'Someone uses a cloned voice and the voice service is stopped. Neither listening to the voice nor the film can go on until it runs: the server never starts it by itself.',
      noModels: (detail) => `Someone uses a cloned voice and the voice service cannot speak: ${detail}`,
      start: 'Start the voice service',
      stop: 'Stop the voice service',
      starting: 'Starting the voice service… it can take some seconds.',
      running: 'The voice service is running.',
      startFailed: (why) => `The voice service did not start: ${why}`,
      onProcessor: 'It runs on the processor: it is slow (2 to 3 seconds of computing for each second of speech).',
      missingTitle: 'Cloned voices this machine does not have',
      missing: (names) => `This story names cloned voices that are not in this machine's library: ${names}.`,
      missingHelp: 'Choose another voice for them, or add the voice in the library of reference voices (Models, Reference voices).',
    },
    listen: 'Listen',
    stop: 'Stop',
    listening: 'Playing…',
    cannotPlay: 'The voice could not be played.',
    give: 'Give each one a voice',
    giveAgain: 'Choose the voices again',
    notesTitle: 'Why these voices',
    faultsTitle: 'The server found this wrong',
    missingTitle: 'Voices to install',
    missingText: (names, language) => `${names} ${names.includes(',') ? 'have' : 'has'} no installed voice in ${language}. Install one of these and the cards offer it.`,
    install: {
      button: (label) => `Install ${label}`,
      starting: 'Starting the download…',
      running: (bytes, total) => `Downloading: ${bytes} of ${total}`,
      runningUnknown: (bytes) => `Downloading: ${bytes}`,
      queued: 'Waiting for the download to start…',
      cancelled: 'The download was cancelled.',
      failed: (why) => `The download failed: ${why}`,
    },
    replace: {
      question: 'Change the voices?',
      confirm: 'Change them',
      detail: (count) => `The shots that are cut differently lose their prompts (${count} shot${count === 1 ? ' has' : 's have'} prompts now). You write them again in the next step.`,
    },
    next: 'Every voice is chosen: the next step is the prompts.',
  },
  prompts: {
    intro: 'The prompts are what each shot of the film is drawn and moved from. The director writes all of them; you can edit one, or ask for it again with an instruction.',
    none: 'There are no shots yet: finish the scenes and the voices first.',
    shot: (scene) => `Shot ${scene}`,
    where: (place) => `In ${place}`,
    who: (names) => `On screen: ${names}`,
    nobody: 'Nobody is in this shot.',
    seconds: (s) => `${s} s`,
    says: (who, text) => `${who}: “${text}”`,
    silent: 'Nobody speaks in this shot.',
    by: { director: 'Written by the director', fallback: 'Written by a plain rule, not by the director', user: 'Written by you' },
    noPrompts: 'No prompts yet.',
    reviewTitle: 'The checks found this wrong',
    write: 'Write the prompts',
    writeMissing: 'Write the missing ones',
    writeReview: 'Write again those with faults',
    writer: 'Provider and model that write',
    counts: (written, total, review) => `${written} of ${total} shots have prompts${review ? `, ${review} with something to review` : ''}.`,
    replace: {
      question: 'Write over your own prompts?',
      confirm: 'Write them again',
      detail: (count) => `${count} shot${count === 1 ? ' has' : 's have'} prompts you wrote or edited; the director writes ${count === 1 ? 'it' : 'them'} again.`,
    },
    save: 'Save this shot',
    needsImage: 'The shot needs an image prompt.',
    rewriteTitle: 'Ask for this shot again',
    rewrite: 'Rewrite this shot',
    rewriteNeedsPrompts: 'Write the prompts of this shot before asking for it again.',
    rewriteEmpty: 'Say what to change.',
    rewriteLong: 'Up to 500 characters.',
    ready: 'Every shot has prompts: the next step is the film.',
    sizes: { wide: 'Wide', medium: 'Medium', close: 'Close', detail: 'Detail' },
  },
  film: {
    intro: 'The last step: choose the music, say how the film is made and which models make it. Checking it shows everything it will use; accepting makes the film and sends it to the Run.',
    musicTitle: 'Music',
    musicNow: {
      none: 'No music.',
      nothing: 'No music chosen yet: the film is made without it.',
      generate: (project, prompt) => `A new song, made in the project ${project} from: ${prompt}`,
      song: (project, track, variant) => `The song ${track}${variant === null ? '' : ` (variant ${variant + 1})`} of the project ${project}.`,
      file: (file) => `The file ${file}.`,
      left: (why) => `The server left the music out: ${why}. The film goes on without it.`,
      run: (id) => `The run that makes the song: ${id}. The film uses it once it has ended.`,
    },
    musicApply: 'Use this music',
    musicWriter: 'Who writes the prompt of the song',
    howTitle: 'How the film is made',
    modelHint: 'LTX 2.3 moves the pictures and says the lines instead of the voices of the cast. It needs LTX 2.3 installed, it is slow (about 45 seconds of the card for each second of film) and lip sync and the animation engine are not chosen: LTX 2.3 is the one used.',
    check: 'Check the film',
    needService: 'A cloned voice is used and the voice service is stopped: start it before making the film.',
    madeTitle: 'The film is made',
    made: (scenes, seconds) => `${scenes} scenes, ${seconds} seconds. The project is now an ordinary video project.`,
    send: 'Send to the Run again',
    sent: (id) => `Sent to the Run: ${id}.`,
    openRun: 'See the run',
    summary: {
      title: 'The film that will be made',
      intro: 'This is what the server will make and what it will use. Accepting makes the film and sends it to the Run at once; nothing has been made yet.',
      film: (scenes, seconds) => `${scenes} scenes, ${seconds} seconds.`,
      usesTitle: 'What it uses',
      rows: { cast: 'Pictures of the cast', shots: 'Pictures of the shots', retouch: 'Retouch of the people on screen', animation: 'Animation', voices: 'Voices', subtitles: 'Subtitles', lipsync: 'Lip sync', music: 'Music' },
      values: {
        cast: (cast, costumes, models) => `${cast} reference ${cast === 1 ? 'picture' : 'pictures'} and ${costumes} ${costumes === 1 ? 'costume' : 'costumes'}, already drawn${models ? ` with ${models}` : ''}`,
        noCast: 'No picture of the cast yet: the shots are drawn from their prompts',
        best: 'The best one installed',
        animationOwn: 'The one the project has (the server\'s choice)',
        animationModel: 'LTX 2.3: it moves the pictures and says the lines',
        engine: (name, sound) => (sound ? `${name} (it writes its own sound)` : name),
        voices: (list) => `The voices of the cast: ${list}`,
        modelSpeaks: 'None: the video model says the lines',
        on: 'Yes',
        off: 'No',
        musicFile: (file, source) => `${file} (${source})`,
        musicNone: 'No music',
        musicLeft: (why) => `No music: ${why}`,
      },
      source: { generate: 'a new song', file: 'a file of the project', song: (track) => `the song ${track}` },
      warnings: 'What to look at',
      noWarnings: 'The server has nothing to warn about.',
      cancel: 'Cancel',
      make: 'Make the film and send it to the Run',
    },
  },
  writerPick: {
    provider: 'Provider',
    model: 'Model',
    auto: 'The one the assistant is routed to',
    hint: 'Leave the provider on automatic to use the model the assistant is routed to. The model says what writing with it costs: its size, and whether it fits the memory or would be slow on the CPU.',
    label: (o) =>
      [
        o.model,
        o.sizeBytes !== undefined ? `${(o.sizeBytes / 1e9).toFixed(1)} GB` : '',
        o.isDefault ? 'the one used when none is named' : '',
        o.fits === false ? 'may not fit the memory that is free now' : '',
        o.slowOnCpu ? 'about 20 times slower on the CPU' : '',
        o.remote ? 'sends the words to another address' : '',
      ]
        .filter(Boolean)
        .join(' · '),
  },
  busy: { score: 'Choosing the music…', check: 'Checking the film…', film: 'Making the film and sending it to the Run…', sendRun: 'Sending the film to the Run…', give: 'The director is writing the treatment…', save: 'Saving the treatment…', approve: 'Approving the treatment…', beats: 'The director is writing the scenes…', saveBeats: 'Saving the scenes…', approveBeats: 'Approving the scenes…', draw: 'Drawing the picture…', own: 'Saving the picture…', costumes: 'Making the costumes…', approveCast: 'Approving the cast…', voices: 'Choosing the voices…', saveVoices: 'Saving the voices…', prompts: 'The director is writing the prompts…', savePrompt: 'Saving the prompts…', rewrite: 'The director is rewriting the shot…', startOver: 'Leaving the story as new…', stopped: 'You stopped waiting. The server may still finish; this is what it holds now.' },
  story: {
    intro: 'Tell the story. The director reads it and writes a treatment: the cast, the places and what each one wears, for you to edit.',
    give: 'Write the treatment',
    giveAgain: 'Write the treatment again',
    writing: 'Writing…',
    needsText: 'Write the story first.',
    needsSeconds: 'The length is from 10 to 600 seconds.',
    replace: {
      question: 'Write the treatment again?',
      confirm: 'Replace the treatment',
      detail: 'The treatment written is replaced by a new one, with the edits you made to it. This cannot be undone.',
    },
    hasTreatment: 'This project already has a treatment. Giving the story again writes a new one.',
  },
  treatment: {
    intro: 'The director wrote this treatment. Edit anything you like, then approve it to go on.',
    none: 'There is no treatment yet. The director can write it from your story.',
    by: (who) => (who === 'director' ? 'Written by the director' : who === 'fallback' ? 'A plain draft' : who === 'user' ? 'Edited by you' : `Written by: ${who}`),
    fallback: 'The director could not write this treatment, so this is a plain draft. Edit it yourself or write it again.',
    editTitle: 'The treatment',
    cast: 'Cast',
    places: 'Places',
    costumes: 'Costumes',
    castEmpty: 'No characters yet. The treatment needs at least one to be approved.',
    placesEmpty: 'No places yet.',
    costumesEmpty: 'No costumes yet.',
    addMember: 'Add a character',
    addPlace: 'Add a place',
    addCostume: 'Add a costume',
    needMemberFirst: 'Add a character before a costume.',
    remove: 'Remove',
    memberNoun: 'character',
    placeNoun: 'place',
    costumeNoun: 'costume',
    costumeName: (member, place) => (place ? `${member} in ${place}` : member),
    unnamed: '(no name)',
    beats: (from, to) => (from !== null && to !== null ? `From beat ${from} to beat ${to}` : from !== null ? `From beat ${from}` : to !== null ? `Until beat ${to}` : ''),
    save: 'Save',
    approve: 'Approve',
    writeAgain: 'Write it again',
    missingTitle: 'It cannot be approved yet:',
    missing: { logline: 'The logline is empty.', palette: 'The palette is empty.', arc: 'The arc is empty.', noMember: 'It needs at least one character.', memberName: 'Every character needs a name.', memberTwice: 'Two characters have the same name.', noPlace: 'It needs at least one place.' },
    picturesNote: 'The pictures of the cast are approved. Changing the cast or the costumes takes that approval back.',
  },
  working: { treatment: 'A model is writing the treatment now.', beats: 'A model is writing the scenes now.', costumes: 'A model is making the costumes now.', prompts: 'A model is writing the prompts now.', seconds: (s) => `${Math.round(s)} s` },
};

const es: Texts = {
  title: 'Historia',
  project: (id) => `Proyecto: ${id}`,
  loading: 'Leyendo la historia…',
  loadFailed: 'No se ha podido leer la historia.',
  retry: 'Reintentar',
  failed: 'El servidor ha dicho:',
  unavailable: 'Ahora mismo ningún modelo puede hacerlo. Mira Modelos y Ajustes y vuelve a intentarlo.',
  dismiss: 'Cerrar',
  stepsLabel: 'Pasos de la historia',
  label: 'Historia',
  pager: { label: 'Paso anterior y siguiente', previous: 'Anterior', next: 'Siguiente' },
  steps: { story: 'Historia', treatment: 'Tratamiento', beats: 'Escenas', cast: 'Reparto', voices: 'Voces', prompts: 'Prompts', film: 'Película' },
  beats: {
    intro: 'El director corta el tratamiento aprobado en escenas: dónde ocurre cada una, quién sale y qué dice. Léelas, corrígelas y apruébalas para seguir.',
    none: 'Las escenas todavía no están escritas.',
    write: 'Escribir las escenas',
    writeAgain: 'Escribirlas otra vez',
    writer: 'El modelo que escribe',
    replace: { question: '¿Escribir las escenas otra vez?', confirm: 'Escribirlas otra vez', detail: 'Las escenas nuevas sustituyen a estas, con los cambios que hayas hecho.' },
    writing: 'Escribiendo…',
    title: 'Las escenas',
    by: (by) => (by === 'fallback' ? 'Un plan sencillo' : by === 'user' ? 'Editado por ti' : 'Escrito por el director'),
    fallback: 'El director no pudo escribir las escenas: este es un plan sencillo que puedes editar, o puedes escribirlas otra vez.',
    film: (seconds) => `Según el plan, la película dura unos ${Math.round(seconds)} s.`,
    scene: (n) => `Escena ${n}`,
    unnamedPlace: (n) => `Lugar ${n}`,
    addBeat: 'Añadir una escena',
    removeBeat: 'Quitar la escena',
    beatNoun: 'escena',
    beatName: (n, action) => (action ? `Escena ${n}: ${action.length > 60 ? `${action.slice(0, 60)}…` : action}` : `Escena ${n}`),
    moveUp: 'Subir',
    moveDown: 'Bajar',
    lines: 'Lo que dicen',
    noLines: 'Aquí no habla nadie: la escena dura los segundos de arriba.',
    addLine: 'Añadir una línea',
    removeLine: 'Quitar la línea',
    lineNoun: 'línea',
    lineName: (who, text) => `${who || 'Alguien'}: ${text.length > 40 ? `${text.slice(0, 40)}…` : text}`,
    notInScene: 'no está en la escena',
    peopleNote: 'Hasta cuatro personas en una escena.',
    serverFound: 'Lo que han encontrado las comprobaciones:',
    needsTitle: 'Todavía no se puede aprobar:',
    needs: {
      noBeats: 'No hay escenas.',
      noAction: 'No tiene acción.',
      place: 'Su lugar no existe en el tratamiento.',
      people: 'Tiene más de cuatro personas.',
      speaker: (who) => `${who || 'Alguien'} habla pero no está en la escena.`,
      empty: 'Una línea no tiene texto.',
      long: 'Una línea pasa de 220 caracteres.',
    },
    forBeat: (n, sentence) => `Escena ${n}: ${sentence}`,
    promptsNote: 'Esta historia ya tiene prompts: se quitarán los de las escenas que cambies.',
    save: 'Guardar',
    approve: 'Aprobar',
  },
  startOver: {
    button: 'Empezar de cero',
    tip: 'Tira el texto, el tratamiento y todo lo escrito después, y empieza otra vez por el primer paso. El proyecto y la película ya hecha se quedan.',
    question: '¿Empezar de cero la historia de este proyecto?',
    confirm: 'Empezar de cero',
    lost: ['el texto de la historia', 'el tratamiento, con su reparto y su vestuario', 'las escenas, las voces y los prompts', 'la música y las líneas habladas', 'las imágenes del reparto y del vestuario'],
    kept: ['el proyecto', 'las escenas de la película ya hecha, con sus fuentes', 'la canción de la música, que es un proyecto aparte'],
  },
  hint: { done: 'hecho', todo: 'lo que toca ahora', waiting: (need) => `espera a: ${need}` },
  cast: {
    intro: 'Cada persona de la historia tiene una imagen de la que parten todas las escenas de la película. Dibújala a partir de la descripción, di qué quieres que dibuje o usa tu propia imagen. Después haz los trajes y aprueba el reparto.',
    none: 'El tratamiento no tiene reparto. Añade personas en el paso Tratamiento.',
    picture: (name) => `Imagen de ${name}`,
    noPicture: 'Aún no hay imagen.',
    unreadable: 'No se pudo leer la imagen.',
    source: { generated: 'Dibujada', own: 'Tu propia imagen' },
    drawnWith: (model) => `con ${model}`,
    draw: 'Dibujar',
    drawAgain: 'Dibujar otra vez',
    own: 'Usar mi propia imagen',
    drawing: 'Dibujando…',
    modelAuto: 'Lo elige el servidor',
    tooBig: 'La imagen pesa más de 10 MB.',
    wrongType: 'Usa una imagen PNG, JPEG o WebP.',
    redraw: {
      question: (name) => `¿Cambiar la imagen de ${name}?`,
      confirm: 'Cambiar la imagen',
      detail: (costumes, approval) =>
        [
          costumes === 1 ? 'La imagen del traje de esta persona se dibujó a partir de la imagen antigua y se perderá.' : costumes ? `Las ${costumes} imágenes de los trajes de esta persona se dibujaron a partir de la imagen antigua y se perderán.` : '',
          approval ? 'Se retira la aprobación del reparto.' : '',
        ]
          .filter(Boolean)
          .join(' '),
    },
    costumes: {
      title: 'Trajes',
      none: 'El tratamiento no tiene trajes: el reparto se aprueba solo con sus imágenes.',
      make: 'Hacer los trajes',
      makeFirst: 'Dibuja antes a todas las personas que llevan alguno.',
      who: (member) => `${member} lleva`,
      anywhere: 'en cualquier lugar',
      inPlace: (place) => `en ${place}`,
      fromTo: (from, to) => `de la escena ${from} a la ${to}`,
      from: (from) => `desde la escena ${from}`,
      until: (to) => `hasta la escena ${to}`,
      pictureOf: (member, look) => `${member} con ${look}`,
      notMade: 'Aún no está hecho.',
      serverSaid: 'El servidor dice:',
    },
    approve: 'Aprobar el reparto',
    approved: 'El reparto y sus trajes están aprobados.',
    needsTitle: 'Para aprobar el reparto:',
    needs: { member: (name) => `${name} no tiene imagen.`, costume: (member, look) => `El traje de ${member} (${look}) no tiene imagen.` },
  },
  voices: {
    intro: 'Cada persona que habla necesita una voz. El servidor puede elegirlas, o tú eliges una para cada una; escucha una voz con la primera frase que dice la persona.',
    loading: 'Leyendo las voces…',
    none: 'No hay nadie en el reparto.',
    gender: { female: 'Mujer', male: 'Hombre', none: 'La historia no dice su género' },
    silent: 'No habla en ninguna escena, así que no necesita voz.',
    line: 'Primera frase',
    noLine: 'No hay frase que escuchar.',
    voice: 'Voz',
    choose: 'Elige una voz',
    noVoice: 'No hay una voz instalada para esta persona.',
    groups: { other: 'otras voces', unspecified: 'voz sin género', cloned: 'voz clonada' },
    cloned: {
      serviceStopped: 'Alguien usa una voz clonada y el servicio de voz está parado. Ni escuchar la voz ni hacer la película puede seguir hasta que funcione: el servidor nunca lo arranca solo.',
      noModels: (detail) => `Alguien usa una voz clonada y el servicio de voz no puede hablar: ${detail}`,
      start: 'Arrancar el servicio de voz',
      stop: 'Parar el servicio de voz',
      starting: 'Arrancando el servicio de voz… puede tardar unos segundos.',
      running: 'El servicio de voz está en marcha.',
      startFailed: (why) => `El servicio de voz no arrancó: ${why}`,
      onProcessor: 'Funciona en el procesador: es lento (2 o 3 segundos de cálculo por cada segundo de voz).',
      missingTitle: 'Voces clonadas que esta máquina no tiene',
      missing: (names) => `Esta historia nombra voces clonadas que no están en la biblioteca de esta máquina: ${names}.`,
      missingHelp: 'Elige otra voz para esas personas, o añade la voz en la biblioteca de voces de referencia (Modelos, Voces de referencia).',
    },
    listen: 'Escuchar',
    stop: 'Parar',
    listening: 'Sonando…',
    cannotPlay: 'No se pudo reproducir la voz.',
    give: 'Dar una voz a cada uno',
    giveAgain: 'Elegir las voces otra vez',
    notesTitle: 'Por qué estas voces',
    faultsTitle: 'El servidor encontró esto mal',
    missingTitle: 'Voces por instalar',
    missingText: (names, language) => `${names} no ${names.includes(',') ? 'tienen' : 'tiene'} ninguna voz instalada en ${language}. Instala una de estas y las tarjetas la ofrecerán.`,
    install: {
      button: (label) => `Instalar ${label}`,
      starting: 'Empezando la descarga…',
      running: (bytes, total) => `Descargando: ${bytes} de ${total}`,
      runningUnknown: (bytes) => `Descargando: ${bytes}`,
      queued: 'Esperando a que empiece la descarga…',
      cancelled: 'Se canceló la descarga.',
      failed: (why) => `Falló la descarga: ${why}`,
    },
    replace: {
      question: '¿Cambiar las voces?',
      confirm: 'Cambiarlas',
      detail: (count) => `Los planos que se cortan distinto pierden sus prompts (ahora ${count === 1 ? 'hay 1 plano con prompts' : `hay ${count} planos con prompts`}). Los escribes otra vez en el paso siguiente.`,
    },
    next: 'Todas las voces están elegidas: el paso siguiente son los prompts.',
  },
  prompts: {
    intro: 'Los prompts son lo que se usa para dibujar y mover cada plano de la película. El director los escribe todos; puedes editar uno, o pedirlo otra vez con una instrucción.',
    none: 'Aún no hay planos: termina antes las escenas y las voces.',
    shot: (scene) => `Plano ${scene}`,
    where: (place) => `En ${place}`,
    who: (names) => `En pantalla: ${names}`,
    nobody: 'No sale nadie en este plano.',
    seconds: (s) => `${s} s`,
    says: (who, text) => `${who}: «${text}»`,
    silent: 'Nadie habla en este plano.',
    by: { director: 'Escrito por el director', fallback: 'Escrito por una regla simple, no por el director', user: 'Escrito por ti' },
    noPrompts: 'Aún no tiene prompts.',
    reviewTitle: 'Las comprobaciones encontraron esto mal',
    write: 'Escribir los prompts',
    writeMissing: 'Escribir los que faltan',
    writeReview: 'Escribir otra vez los que tienen fallos',
    writer: 'Proveedor y modelo que escriben',
    counts: (written, total, review) => `${written} de ${total} planos tienen prompts${review ? `, ${review} con algo que revisar` : ''}.`,
    replace: {
      question: '¿Escribir encima de tus prompts?',
      confirm: 'Escribirlos otra vez',
      detail: (count) => `${count === 1 ? '1 plano tiene prompts que escribiste o editaste tú; el director lo escribe' : `${count} planos tienen prompts que escribiste o editaste tú; el director los escribe`} otra vez.`,
    },
    save: 'Guardar este plano',
    needsImage: 'El plano necesita un prompt de imagen.',
    rewriteTitle: 'Pedir este plano otra vez',
    rewrite: 'Reescribir este plano',
    rewriteNeedsPrompts: 'Escribe los prompts de este plano antes de pedirlo otra vez.',
    rewriteEmpty: 'Di qué cambiar.',
    rewriteLong: 'Hasta 500 caracteres.',
    ready: 'Todos los planos tienen prompts: el paso siguiente es la película.',
    sizes: { wide: 'General', medium: 'Medio', close: 'Primer plano', detail: 'Detalle' },
  },
  film: {
    intro: 'El último paso: elige la música, di cómo se hace la película y con qué modelos. Al comprobarla se ve todo lo que usará; al aceptar se hace la película y se envía al Run.',
    musicTitle: 'Música',
    musicNow: {
      none: 'Sin música.',
      nothing: 'Aún no hay música elegida: la película se hace sin ella.',
      generate: (project, prompt) => `Una canción nueva, hecha en el proyecto ${project} a partir de: ${prompt}`,
      song: (project, track, variant) => `La canción ${track}${variant === null ? '' : ` (variante ${variant + 1})`} del proyecto ${project}.`,
      file: (file) => `El fichero ${file}.`,
      left: (why) => `El servidor dejó la música fuera: ${why}. La película sigue sin ella.`,
      run: (id) => `El run que hace la canción: ${id}. La película la usa cuando termine.`,
    },
    musicApply: 'Usar esta música',
    musicWriter: 'Quién escribe el prompt de la canción',
    howTitle: 'Cómo se hace la película',
    modelHint: 'LTX 2.3 mueve las imágenes y dice las frases en vez de las voces del reparto. Necesita LTX 2.3 instalado, es lento (unos 45 segundos de tarjeta por cada segundo de película) y no se elige la sincronía labial ni el motor de animación: se usa LTX 2.3.',
    check: 'Comprobar la película',
    needService: 'Se usa una voz clonada y el servicio de voz está parado: arráncalo antes de hacer la película.',
    madeTitle: 'La película está hecha',
    made: (scenes, seconds) => `${scenes} escenas, ${seconds} segundos. El proyecto es ya un proyecto de vídeo normal.`,
    send: 'Volver a enviar al Run',
    sent: (id) => `Enviada al Run: ${id}.`,
    openRun: 'Ver el run',
    summary: {
      title: 'La película que se va a hacer',
      intro: 'Esto es lo que hará el servidor y lo que usará. Al aceptar se hace la película y se envía al Run en el acto; todavía no se ha hecho nada.',
      film: (scenes, seconds) => `${scenes} escenas, ${seconds} segundos.`,
      usesTitle: 'Qué usa',
      rows: { cast: 'Imágenes del reparto', shots: 'Imágenes de los planos', retouch: 'Retoque de las personas en pantalla', animation: 'Animación', voices: 'Voces', subtitles: 'Subtítulos', lipsync: 'Sincronía labial', music: 'Música' },
      values: {
        cast: (cast, costumes, models) => `${cast} ${cast === 1 ? 'imagen de referencia' : 'imágenes de referencia'} y ${costumes} ${costumes === 1 ? 'traje' : 'trajes'}, ya dibujados${models ? ` con ${models}` : ''}`,
        noCast: 'Aún no hay imágenes del reparto: los planos se dibujan desde sus prompts',
        best: 'El mejor instalado',
        animationOwn: 'El que tiene el proyecto (la elección del servidor)',
        animationModel: 'LTX 2.3: mueve las imágenes y dice las frases',
        engine: (name, sound) => (sound ? `${name} (escribe su propio sonido)` : name),
        voices: (list) => `Las voces del reparto: ${list}`,
        modelSpeaks: 'Ninguna: el modelo de vídeo dice las frases',
        on: 'Sí',
        off: 'No',
        musicFile: (file, source) => `${file} (${source})`,
        musicNone: 'Sin música',
        musicLeft: (why) => `Sin música: ${why}`,
      },
      source: { generate: 'una canción nueva', file: 'un fichero del proyecto', song: (track) => `la canción ${track}` },
      warnings: 'Qué mirar',
      noWarnings: 'El servidor no tiene nada que avisar.',
      cancel: 'Cancelar',
      make: 'Hacer la película y enviarla al Run',
    },
  },
  writerPick: {
    provider: 'Proveedor',
    model: 'Modelo',
    auto: 'El modelo al que está dirigido el asistente',
    hint: 'Deja el proveedor en automático para usar el modelo al que está dirigido el asistente. El modelo dice lo que cuesta escribir con él: su tamaño y si cabe en la memoria o iría lento en la CPU.',
    label: (o) =>
      [
        o.model,
        o.sizeBytes !== undefined ? `${(o.sizeBytes / 1e9).toFixed(1)} GB` : '',
        o.isDefault ? 'el que se usa si no se nombra ninguno' : '',
        o.fits === false ? 'puede que no quepa en la memoria libre ahora' : '',
        o.slowOnCpu ? 'unas 20 veces más lento en la CPU' : '',
        o.remote ? 'envía las palabras a otra dirección' : '',
      ]
        .filter(Boolean)
        .join(' · '),
  },
  busy: { score: 'Eligiendo la música…', check: 'Comprobando la película…', film: 'Haciendo la película y enviándola al Run…', sendRun: 'Enviando la película al Run…', give: 'El director está escribiendo el tratamiento…', save: 'Guardando el tratamiento…', approve: 'Aprobando el tratamiento…', beats: 'El director está escribiendo las escenas…', saveBeats: 'Guardando las escenas…', approveBeats: 'Aprobando las escenas…', draw: 'Dibujando la imagen…', own: 'Guardando la imagen…', costumes: 'Haciendo los trajes…', approveCast: 'Aprobando el reparto…', voices: 'Eligiendo las voces…', saveVoices: 'Guardando las voces…', prompts: 'El director está escribiendo los prompts…', savePrompt: 'Guardando los prompts…', rewrite: 'El director está reescribiendo el plano…', startOver: 'Dejando la historia como nueva…', stopped: 'Has dejado de esperar. El servidor puede terminar aún; esto es lo que tiene ahora.' },
  story: {
    intro: 'Cuenta la historia. El director la lee y escribe un tratamiento: el reparto, los lugares y qué lleva puesto cada uno, para que lo edites.',
    give: 'Escribir el tratamiento',
    giveAgain: 'Escribir el tratamiento otra vez',
    writing: 'Escribiendo…',
    needsText: 'Escribe primero la historia.',
    needsSeconds: 'La duración va de 10 a 600 segundos.',
    replace: {
      question: '¿Escribir el tratamiento otra vez?',
      confirm: 'Reemplazar el tratamiento',
      detail: 'El tratamiento escrito se reemplaza por uno nuevo, con las ediciones que le hiciste. No se puede deshacer.',
    },
    hasTreatment: 'Este proyecto ya tiene un tratamiento. Dar la historia otra vez escribe uno nuevo.',
  },
  treatment: {
    intro: 'El director ha escrito este tratamiento. Edita lo que quieras y apruébalo para seguir.',
    none: 'Todavía no hay tratamiento. El director puede escribirlo a partir de tu historia.',
    by: (who) => (who === 'director' ? 'Escrito por el director' : who === 'fallback' ? 'Un borrador sencillo' : who === 'user' ? 'Editado por ti' : `Escrito por: ${who}`),
    fallback: 'El director no ha podido escribir este tratamiento, así que es un borrador sencillo. Edítalo tú o escríbelo otra vez.',
    editTitle: 'El tratamiento',
    cast: 'Reparto',
    places: 'Lugares',
    costumes: 'Vestuario',
    castEmpty: 'Todavía no hay personajes. El tratamiento necesita al menos uno para aprobarse.',
    placesEmpty: 'Todavía no hay lugares.',
    costumesEmpty: 'Todavía no hay vestuario.',
    addMember: 'Añadir un personaje',
    addPlace: 'Añadir un lugar',
    addCostume: 'Añadir un vestuario',
    needMemberFirst: 'Añade un personaje antes de un vestuario.',
    remove: 'Quitar',
    memberNoun: 'personaje',
    placeNoun: 'lugar',
    costumeNoun: 'vestuario',
    costumeName: (member, place) => (place ? `${member} en ${place}` : member),
    unnamed: '(sin nombre)',
    beats: (from, to) => (from !== null && to !== null ? `De la escena ${from} a la escena ${to}` : from !== null ? `Desde la escena ${from}` : to !== null ? `Hasta la escena ${to}` : ''),
    save: 'Guardar',
    approve: 'Aprobar',
    writeAgain: 'Escribirlo otra vez',
    missingTitle: 'Todavía no se puede aprobar:',
    missing: { logline: 'La premisa está vacía.', palette: 'La paleta está vacía.', arc: 'El arco está vacío.', noMember: 'Necesita al menos un personaje.', memberName: 'Cada personaje necesita un nombre.', memberTwice: 'Dos personajes tienen el mismo nombre.', noPlace: 'Necesita al menos un lugar.' },
    picturesNote: 'Las imágenes del reparto están aprobadas. Cambiar el reparto o el vestuario quita esa aprobación.',
  },
  working: { treatment: 'Un modelo está escribiendo el tratamiento ahora.', beats: 'Un modelo está escribiendo las escenas ahora.', costumes: 'Un modelo está haciendo los trajes ahora.', prompts: 'Un modelo está escribiendo los prompts ahora.', seconds: (s) => `${Math.round(s)} s` },
};

export function textsFor(lang: Lang): Texts {
  return lang === 'es' ? es : en;
}
