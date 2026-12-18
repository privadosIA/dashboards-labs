import type { Lang } from './language';
import type { AnimationEngine, Gpu, GpuPlanMode, ImageModel, WriterOption } from '../port/model';

/** The steps of the flow, in the order the person walks them. */
export const STEPS = ['chop', 'treatment', 'cast', 'prompts', 'project', 'render'] as const;
export type StepId = (typeof STEPS)[number];

/** What a step waits for, said when the person opens it too early. */
export type Need = 'chop' | 'treatment' | 'approved' | 'cast';

/** A time in seconds said in words a person reads: seconds up to a minute and a half, minutes after. */
const span = (seconds: number): string => (seconds < 90 ? `${Math.round(seconds)} s` : `${Math.round(seconds / 60)} min`);

/** What `seconds` a clip or picture takes comes to for `n` of them, said as a span (`5 min`, or `3 min to 12 min` for a range). */
const spanOf = (from: number, to: number, n: number): string => (from === to ? span(from * n) : `${span(from * n)} to ${span(to * n)}`);

/** Every text the screens show, in each language. Add a key here and TypeScript asks for both languages. */
export interface Texts {
  title: string;
  /** The song the page is about: its project, track and version. */
  song: (project: string, track: string, variant: number) => string;
  steps: Record<StepId, string>;
  /** What the veil of the busy layer says while a job that blocks the page runs, and what the page says after Stop waiting. */
  busy: {
    chop: string;
    hear: string;
    edit: string;
    lines: string;
    undoAll: string;
    treatment: string;
    prompts: string;
    rewrite: (piece: number) => string;
    project: string;
    check: string;
    deleteProject: string;
    startOver: string;
    linkProject: string;
    hearWords: string;
    approve: string;
    draw: (member: string) => string;
    upload: (member: string) => string;
    stopped: string;
    piece: string;
  };
  stepsLabel: string;
  /** Start the videoclip of the song again from zero: the button and what its question says. */
  startOver: { button: string; tip: string; question: string; confirm: string; lost: string[]; kept: string[] };
  /** Said under a step that cannot be done yet. */
  needs: Record<Need, string>;
  stepState: { done: string; todo: string; waiting: string; optional: string };
  /** What the colour of a step means, said in its tooltip and its accessible name. */
  stepHint: { done: string; todo: string; waiting: string; optional: string };
  /** The two tabs of the page of a song: the steps that make its videoclip, and the list of the videoclips (pieces) made from it. */
  tabs: { label: string; generation: string; videoclips: string };
  /** The list of the videoclips of the song. */
  videoclips: {
    title: string;
    intro: string;
    search: string;
    sort: string;
    sortNewest: string;
    sortTitle: string;
    all: string;
    stateLabel: string;
    loading: string;
    readFailed: string;
    empty: string;
    emptyHint: string;
    none: string;
    makeAnother: string;
    open: string;
    openLabel: (title: string) => string;
    delete: string;
    deleteLabel: (title: string) => string;
    video: string;
    /** The heads of the table's columns. */
    columns: { title: string; state: string; date: string; size: string; actions: string };
    states: Record<'draft' | 'queued' | 'running' | 'done' | 'failed', string>;
    progress: (percent: number) => string;
    made: (date: string) => string;
    size: (megabytes: string) => string;
    /** What the confirmation says is lost with a piece. */
    lostVideo: string;
    lostRun: string;
    /** What the confirmation says of a piece that is being drawn. */
    willCancel: string;
    deleteFailed: string;
    makeFailed: string;
    working: string;
  };
  /** A piece that lost its song (the file is gone): the server's sentence is shown as it came, with these two ways out. */
  songLost: { deletePiece: string; makeNew: string; hint: string; made: string; deleted: string };
  /** The shortcut under the steps to a project already made, when the song has no treatment (it was started from zero). */
  shortcut: { note: string; open: (id: string) => string };
  /** The projects made from the chop of this song, listed in the tab of its videoclips. */
  songProjects: {
    title: string;
    intro: string;
    empty: string;
    tag: string;
    scenes: (count: number) => string;
    openRender: string;
    openProject: string;
    delete: string;
    noun: string;
    lostScenes: string;
    lostMade: string;
    kept: string;
    linkTitle: string;
    linkNote: string;
    linkChoose: string;
    linkButton: string;
    linkNone: string;
    /** The tag of a project that has the story of a film. */
    storyTag: string;
  };
  /** The buttons under a step that go to the one before and the one after. */
  pager: { label: string; previous: string; next: string; previousStep: (name: string) => string; nextStep: (name: string) => string };
  loading: string;
  loadFailed: string;
  retry: string;
  working: string;
  /** Shown over the server's own words when a call failed. */
  failed: string;
  dismiss: string;
  /** What the server shares: the chop and the treatment belong to the song, so every dashboard that opens it sees the same. */
  shared: string;
  chop: {
    intro: string;
    run: string;
    again: string;
    running: string;
    /** Said once a chop exists: a new one replaces the cuts. */
    replaces: string;
    guard: { question: string; keep: string; replace: string; cancel: string };
    found: string;
    length: (seconds: string) => string;
    pieces: (count: number) => string;
    silentStart: (seconds: string) => string;
    silentEnd: (seconds: string) => string;
    trimmedEnd: string;
    keptEnd: string;
    outro: string;
    outroNote: string;
    doubtful: string;
    reset: {
      formNote: string;
      undoAll: string;
      undoAllConfirm: (edits: number) => string;
      automatic: string;
      automaticConfirm: (options: string) => string;
      linesLost: string;
      confirm: string;
      cancel: string;
      working: string;
      undone: (done: number, total: number) => string;
      stopped: (done: number, total: number) => string;
      way: { auto: (min: string, max: string) => string; autoNoLimits: string; line: string; section: string; fixed: (every: string) => string; fixedUnknown: string };
      frames: (fps: number) => string;
      sound: { aac: string; pcm: string };
      tail: { trim: string; outro: string };
      worked: string;
    };
    hear: {
      title: string;
      intro: string;
      introBeats: string;
      separate: string;
      choices: { auto: string; yes: string; no: string };
      time: (mix: number, voice: number) => string;
      run: string;
      running: (mix: number, voice: number) => string;
      result: (before: number, after: number) => string;
      clean: string;
      stillBadged: string;
      source: { heard: string; 'heard-voice': string };
      noPiece: string;
      made: string;
      chopRefused: string;
    };
    adjust: {
      button: string;
      title: (n: number) => string;
      close: string;
      maximize: string;
      restore: string;
      dragHint: string;
      lines: string;
      noLines: string;
      heard: { yes: string; missing: string; doubtful: string; squeezed: string };
      moveTitle: string;
      moveAt: string;
      moveRun: string;
      earlier: string;
      later: string;
      splitTitle: string;
      splitAt: string;
      splitRun: string;
      join: string;
      deleteCut: string;
      joinFull: string;
      deleteCutFull: string;
      deleteCutQuestion: (n: number) => string;
      deleteCutLost: (n: number) => string;
      noSnap: string;
      firstNote: string;
      lastNote: string;
      between: (from: string, to: string) => string;
      inside: (from: string, to: string) => string;
      byHand: string;
      notWords: string;
      working: string;
      lineEdit: {
        corrected: string;
        edit: string;
        editLabel: (text: string) => string;
        field: string;
        save: string;
        cancel: string;
        empty: string;
        unchanged: string;
        tooLong: (now: number, most: number) => string;
        delete: string;
        deleteLabel: (text: string) => string;
        deleteAsk: string;
        deleteNoun: string;
        linesUndo: (what: string) => string;
        linesRedo: (what: string) => string;
        linesUndoPlain: string;
        linesRedoPlain: string;
        what: { edit: (text: string) => string; delete: (text: string) => string; add: (text: string) => string; retime: (text: string) => string };
        deleteYes: string;
        deleteKeep: string;
        addTitle: string;
        addText: string;
        addAfter: string;
        addFirst: string;
        addAfterLine: (n: number, text: string) => string;
        addFrom: string;
        addTo: string;
        addRun: string;
        addTimes: (from: string, to: string) => string;
        timesTogether: string;
        timesOutside: (from: string, to: string) => string;
        needTimes: string;
        retime: string;
        retimeLabel: (text: string) => string;
        retimeFrom: string;
        retimeTo: string;
        retimeSave: string;
        retimeHint: (from: string, to: string) => string;
        retimeUnchanged: string;
        retimeStartShort: string;
        retimeEndShort: string;
        retimeStartNow: (seconds: string) => string;
        retimeEndNow: (seconds: string) => string;
        retimePlayHint: string;
        retimeHear: string;
        timelineLabel: string;
        timelineStart: string;
        timelineEnd: string;
        timelineSummary: (from: string, to: string, seconds: string) => string;
        timelineHelp: string;
        pace: string;
        gap: string;
        newChop: string;
      };
      history: {
        undo: (what: string) => string;
        redo: (what: string) => string;
        undoPlain: string;
        redoPlain: string;
        what: { move: (n: number) => string; split: (n: number) => string; join: (n: number) => string; deleteCut: (n: number) => string };
        did: { move: (n: number, at: string) => string; split: (n: number) => string; join: (n: number, from: string, to: string) => string; deleteCut: (n: number, from: string, to: string) => string };
        undid: { move: (n: number, at: string) => string; split: (n: number, from: string, to: string) => string; join: (n: number) => string; deleteCut: (n: number) => string };
        dropped: (n: number) => string;
        promptsNote: string;
        limit: string;
      };
      player: {
        purpose: string;
        label: (n: number) => string;
        at: (time: string) => string;
        notStarted: (time: string) => string;
        playFrom: string;
        standIn: string;
        failed: string;
        none: string;
      };
    };
    piece: (n: number) => string;
    span: (start: string, end: string) => string;
    busy: string;
  };
  treatment: {
    intro: string;
    ideaLabel: string;
    ideaHint: string;
    write: string;
    writeAgain: string;
    writing: string;
    provider: string;
    model: string;
    writerHint: string;
    editTitle: string;
    save: string;
    saveApprove: string;
    approved: string;
    notApproved: string;
    by: (who: string) => string;
    note: string;
    needsChop: string;
    cast: string;
    castEmpty: string;
    noCastGuard: string;
    noCastHint: string;
    addMember: string;
    removeMember: string;
    memberNoun: string;
    memberName: string;
    memberDescription: string;
    memberSinger: string;
  };
  cast: {
    intro: string;
    optional: string;
    needsTreatment: string;
    noMembers: string;
    draw: string;
    drawAgain: string;
    drawing: string;
    drawNote: string;
    upload: string;
    noPicture: string;
    pictureOf: (name: string) => string;
    download: string;
    downloadTip: string;
    drawTip: string;
    drawAgainTip: string;
    uploadTip: string;
    approveTip: string;
    own: string;
    generated: string;
    singer: string;
    approve: string;
    approved: string;
    toApprove: string;
    toApproveAgain: string;
    missing: (names: string) => string;
    notAPicture: string;
    tooBig: string;
    changeNote: string;
    promptLabel: string;
    promptHint: string;
    modelLabel: string;
    modelAuto: string;
    noAdult: string;
    unavailable: (name: string, reason: string) => string;
    drawnWith: (name: string) => string;
    modelsNote: string;
  };
  prompts: {
    intro: string;
    needsApproved: string;
    writeAll: string;
    writeMissing: string;
    writing: string;
    writer: string;
    writerHint: string;
    select: (n: number) => string;
    needsLook: string;
    faults: string;
    selectReview: (count: number) => string;
    selectReviewTip: string;
    selectAllTip: string;
    selectNoneTip: string;
    writeSelectedTip: string;
    selectAll: string;
    selectNone: string;
    writeSelected: (count: number) => string;
    selectedNone: string;
    writerAuto: string;
    writerProvider: string;
    writerModel: string;
    /** The line of a model in the second combo: its name, its size, whether it fits and what writing with it costs. */
    writerLabel: (o: WriterOption) => string;
    piece: (n: number) => string;
    image: string;
    video: string;
    camera: string;
    continuity: string;
    singerOn: string;
    by: (who: string) => string;
    edit: string;
    save: string;
    cancel: string;
    rewrite: string;
    rewriteHint: string;
    rewriteInstruction: string;
    rewriting: string;
    rewriteKept: string;
    fallback: (count: number) => string;
    review: (count: number) => string;
    none: string;
  };
  project: {
    intro: string;
    needsChop: string;
    baseTitle: string;
    baseHint: string;
    modelsTitle: string;
    modelsNote: string;
    completedTitle: string;
    completedNote: string;
    engineOption: (e: AnimationEngine, scenes: number) => string;
    engineInfo: (e: AnimationEngine, scenes: number) => string;
    timeEstimate: (pictures: string, clips: string, scenes: number) => string;
    completedProblem: string;
    advanced: string;
    advancedNote: string;
    yamlLabel: string;
    yamlRequired: string;
    continuityTitle: string;
    continuityNeedsCast: string;
    continuityNoCast: string;
    goToCast: string;
    continuityLook: string;
    continuityCast: string;
    continuityContinuous: string;
    continuityKeyframes: string;
    keyframesNote: string;
    closedBy: (scene: string) => string;
    endsOnPiece: (scene: string) => string;
    continuousNote: string;
    retouchEngineNote: (engine: string, continuity: string) => string;
    chain: (clips: number) => string;
    writersNote: string;
    piecesTitle: string;
    piece: (n: number) => string;
    seconds: (s: string) => string;
    outroNote: string;
    pictureNote: string;
    motionNote: string;
    clipAudioNote: string;
    castShows: (name: string) => string;
    continues: (scene: string) => string;
    scenes: (count: number) => string;
    shots: string;
    shot: (scene: string, start: string, end: string) => string;
    singerMark: string;
    warnings: string;
    checking: string;
    checkFailed: string;
    checkStopped: string;
    ready: string;
    make: string;
    making: string;
    made: (id: string) => string;
    idHint: string;
    goToRender: string;
    imageModelAuto: string;
    imageModelOption: (m: ImageModel, scenes: number) => string;
    imageModelInfo: (m: ImageModel, scenes: number) => string;
    deleteProject: string;
    deleteNoun: string;
    lostScenes: string;
    lostMade: string;
    keptSong: string;
  };
  render: {
    intro: string;
    open: string;
    needsProject: string;
    soundNote: string;
    scenesTitle: string;
    sceneKids: (count: number) => string;
    openAll: string;
    closeAll: string;
    scenesNone: string;
    goesOn: (scene: string) => string;
    redrawn: (picture: string) => string;
    noPicture: string;
    editPrompt: string;
    savePrompt: string;
    retouchRefsTitle: string;
    retouchRefsNote: string;
    retouchRefsFull: string;
    cancel: string;
    moveUp: string;
    moveDown: string;
    remove: string;
    sceneNoun: string;
    losesStart: (scenes: string) => string;
    losesEnd: (scenes: string) => string;
    endsOn: (scene: string) => string;
    confirmAnyway: string;
    keep: string;
    saved: string;
    estimateTitle: string;
    gpuLabel: string;
    gpuAuto: string;
    gpuAll: (count: number) => string;
    gpuOption: (g: Gpu) => string;
    gpuHint: string;
    gpuPlan: {
      label: string;
      auto: string;
      scene: string;
      phase: string;
      single: string;
      help: string;
      title: string;
      would: string;
      mode: Record<GpuPlanMode, string>;
      animates: string;
      draws: string;
      takes: string;
      leftOut: string;
      busy: string;
      overridden: string;
      refresh: string;
      memory: (freeGb: string, totalGb: string) => string;
      time: (factor: number) => string;
      card: (index: number) => string;
    };
    freeAssistant: string;
    freeAssistantTip: string;
    assistantFreed: (names: string) => string;
    assistantNothing: string;
    openRun: string;
    lyrics: { title: string; note: string; mode: string; none: string; subtitle: string; karaoke: string; perPiece: string; asRest: string; apply: string; done: string; removed: string; noChop: string; noWords: string; nothingShown: string; from: string; fromProject: string; fromChop: string; hear: string; hearTip: string; heard: string; nowHas: string; nowNone: string; takeAway: string; step1: string; step2: string; step3: string; advanced: string; launchNow: string; warningsIntro: string };
    estimate: string;
    estimateOf: (time: string, source: 'history' | 'table' | 'mixed') => string;
    estimateCached: (phases: number) => string;
    launch: {
      title: string;
      intro: string;
      run: string;
      cancel: string;
      madeTitle: string;
      howTitle: string;
      whereTitle: string;
      timeTitle: string;
      checkTitle: string;
      scenes: (c: { total: number; own: number; continuing: number; redrawn: number; animated: number }) => string;
      imageModel: (name: string) => string;
      animation: (engine: string) => string;
      retouch: (name: string) => string;
      continuity: (word: string, read: boolean) => string;
      continuityWord: Record<'look' | 'cast' | 'continuous' | 'keyframes' | 'cast-pictures', string>;
      lyricsIn: string;
      lyricsOut: string;
      handPicked: (cards: string) => string;
      allCards: string;
      sharing: (mode: string, animates: string) => string;
      busyCards: (names: string) => string;
      calculating: string;
      noEstimate: string;
      nothing: string;
      goTo: string;
      check: {
        doubtful: (n: number, first: number) => string;
        review: (n: number, first: number) => string;
        fallback: (n: number, first: number) => string;
        treatment: string;
        cast: string;
        sharing: (message: string) => string;
        estimate: (message: string) => string;
      };
    };
    run: string;
    running: string;
    queued: string;
    sceneProgress: (scene: string, phase: string, done: boolean) => string;
    runEnded: (state: string, error: string) => string;
    video: string;
    download: string;
    clipsTitle: string;
    piece: string;
    noPieces: string;
    replace: string;
    useClips: string;
    clipsUsed: string;
    openPiece: string;
    cacheTitle: string;
    cacheSize: (bytes: string) => string;
    cacheUnknown: string;
    free: string;
    freeUnused: string;
    freeAll: string;
    confirmFree: (what: 'all' | 'unused' | 'every') => string;
    confirmYes: string;
    freed: (bytes: string, left: string) => string;
    freedAll: (count: number, bytes: string) => string;
    skipped: (projects: string) => string;
    hasRun: string;
  };
}

const en: Texts = {
  title: 'Videoclip',
  song: (project, track, variant) => `Song ${track} (version ${variant + 1}) of ${project}`,
  steps: { chop: 'Chop', treatment: 'Treatment', cast: 'Cast', prompts: 'Prompts', project: 'Project', render: 'Render' },
  busy: {
    chop: 'Chopping the song…',
    hear: 'Hearing the words and chopping again…',
    edit: 'Changing the cuts…',
    lines: 'Changing the lines…',
    undoAll: 'Undoing every edit of the cuts…',
    treatment: 'Writing the treatment…',
    prompts: 'Writing the prompts…',
    rewrite: (piece) => `Rewriting the prompts of piece ${piece}…`,
    project: 'Making the project…',
    check: 'Checking the project with the server…',
    deleteProject: 'Deleting the project…',
    startOver: 'Leaving the videoclip as new…',
    linkProject: 'Linking the project to the song…',
    hearWords: 'Hearing the words of the song… it takes about a minute.',
    approve: 'Approving the cast…',
    draw: (member) => `Drawing ${member}…`,
    upload: (member) => `Saving the picture of ${member}…`,
    stopped: 'You stopped waiting: the server may still finish it. This is what it holds now.',
    piece: 'Working on the piece…',
  },
  stepsLabel: 'Steps of the videoclip',
  startOver: {
    button: 'Start from zero',
    tip: 'Throws away the chop, the treatment, the prompts and the cast of this song, and starts again from the first step. The song stays.',
    question: 'Start the videoclip of this song from zero?',
    confirm: 'Start from zero',
    lost: ['the chop, with the cuts and the lines corrected by hand', 'the treatment and the prompts of every piece', 'the cast with its approved pictures', 'the way to change the lyrics of the videos already made: that needs this chop'],
    kept: ['the song, with its audio and its words', 'the pieces of Music in motion', 'the projects already made from the cut (delete them from the Project step or from the list of projects)'],
  },
  needs: { chop: 'Chop the song first.', treatment: 'Write the treatment first.', approved: 'Approve the treatment first.', cast: 'Approve the cast first.' },
  stepState: { done: 'done', todo: 'to do', waiting: 'waiting', optional: 'optional' },
  stepHint: { done: 'Finished.', todo: 'Not finished yet.', waiting: 'Locked until the step before is finished.', optional: 'Optional: it only matters when the characters must keep their face.' },
  tabs: { label: 'Parts of this song', generation: 'Generation', videoclips: 'Videoclips' },
  videoclips: {
    title: 'Videoclips of this song',
    intro: 'The pieces made from this song, newest first.',
    search: 'Search by title',
    sort: 'Sort by',
    sortNewest: 'Newest',
    sortTitle: 'Title',
    all: 'All',
    stateLabel: 'State',
    loading: 'Reading the videoclips…',
    readFailed: 'The videoclips could not be read.',
    empty: 'This song has no videoclip yet.',
    emptyHint: 'Make one and it will be listed here.',
    none: 'No videoclip matches the search.',
    makeAnother: 'Make another',
    open: 'Open',
    openLabel: (title) => `Open ${title}`,
    delete: 'Delete',
    deleteLabel: (title) => `Delete ${title}`,
    video: 'Watch the video',
    columns: { title: 'Title', state: 'State', date: 'Made', size: 'Size', actions: 'Actions' },
    states: { draft: 'Draft', queued: 'Waiting', running: 'Drawing', done: 'Done', failed: 'Failed' },
    progress: (percent) => `${percent}%`,
    made: (date) => `Made ${date}`,
    size: (megabytes) => `${megabytes} MB`,
    lostVideo: 'its video',
    lostRun: 'its runs and files',
    willCancel: 'It is being generated; it will be cancelled.',
    deleteFailed: 'It could not be deleted.',
    makeFailed: 'The piece could not be made.',
    working: 'Working…',
  },
  songLost: { deletePiece: 'Delete the piece', makeNew: 'Make a new one from the song', hint: 'The piece needs the song file to hear its words or to render.', made: 'A new piece was made from the song.', deleted: 'The piece was deleted.' },
  shortcut: {
    note: 'This song has videoclips already made. To change their lyrics or launch them again you do not need the steps that follow: open them in Render.',
    open: (id) => `Open ${id} in Render`,
  },
  songProjects: {
    title: 'Projects made from this song',
    intro: 'The videoclips made with the cuts of this song, finished or going on. Open one in Render to see its scenes, its run and its video.',
    empty: 'No project has been made from this song yet.',
    tag: 'Project',
    scenes: (count) => (count === 1 ? '1 scene' : `${count} scenes`),
    openRender: 'Open it in Render',
    openProject: 'Open the project',
    delete: 'Delete the project',
    noun: 'project',
    lostScenes: 'its scenes and their prompts',
    lostMade: 'every video, picture and clip it made, and its cache',
    kept: 'the song, its chop, the treatment, the cast and the prompts',
    linkTitle: 'A project made before is not here?',
    linkNote: 'The projects made before the server kept their song are not listed. Choose one of your video projects and say it was made from this song.',
    linkChoose: 'A video project',
    linkButton: 'It is from this song',
    linkNone: 'There is no video project to link.',
    storyTag: 'Story',
  },
  pager: { label: 'Go to another step', previous: 'Previous', next: 'Next', previousStep: (name) => `Previous step: ${name}`, nextStep: (name) => `Next step: ${name}` },
  loading: 'Reading the song…',
  loadFailed: 'The videoclip of this song could not be read.',
  retry: 'Try again',
  working: 'Working…',
  failed: 'The server said:',
  dismiss: 'Close',
  shared: 'The chop, the treatment and the cast belong to the song: every dashboard that opens it sees the same.',
  chop: {
    intro: 'Cut the song into pieces. Each piece is one shot of the video.',
    run: 'Chop the song',
    again: 'Chop again',
    running: 'Chopping…',
    replaces: 'A new chop replaces the cuts of the one before.',
    guard: {
      question: 'You have corrected cuts or lines by hand and “Keep what I corrected by hand” is not ticked: this chop would throw them away, and it cannot be taken back.',
      keep: 'Keep them and chop',
      replace: 'Throw them away and chop',
      cancel: 'Cancel',
    },
    found: 'What was found',
    length: (seconds) => `The video lasts ${seconds}.`,
    pieces: (count) => (count === 1 ? '1 piece' : `${count} pieces`),
    silentStart: (seconds) => `The song starts with ${seconds} of silence. It is kept so that the words keep their times.`,
    silentEnd: (seconds) => `The song ends with ${seconds} of silence.`,
    trimmedEnd: 'The silent end was left out of the video.',
    keptEnd: 'The silent end is the last piece.',
    outro: 'Outro, silence',
    outroNote: 'No lines and no words.',
    doubtful: 'The words of this piece were not sung as written.',
    reset: {
      formNote: 'The form shows the options of the chop that is on the server.',
      undoAll: 'Undo all',
      undoAllConfirm: (edits) => `Undo the ${edits} edits? The cuts go back to how they were when you started. The prompts the server dropped do not come back.`,
      automatic: 'Back to the automatic cuts',
      automaticConfirm: (options) => `Chop the song again with the options of the chop on the server (${options}) and without the cuts made by hand? The hand cuts are replaced, the prompts of the pieces that change are written again and the undo history is emptied.`,
      linesLost: 'The lines you corrected by hand are put back as the song was heard, and the ones you deleted come back.',
      confirm: 'Yes, do it',
      cancel: 'Cancel',
      working: 'Undoing the edits…',
      undone: (done, total) => `Undone ${done} of ${total} edits.`,
      stopped: (done, total) => `Stopped: undone ${done} of ${total} edits.`,
      way: {
        auto: (min, max) => `automatic, ${min} to ${max}`,
        autoNoLimits: 'automatic',
        line: 'one piece per sung line',
        section: 'one piece per section',
        fixed: (every) => `a piece every ${every}`,
        fixedUnknown: 'a piece every so many seconds, as the form says: the server does not keep it',
      },
      frames: (fps) => `${fps} fps`,
      sound: { aac: 'AAC sound', pcm: 'PCM sound' },
      tail: { trim: 'silent end left out', outro: 'silent end kept as a last piece' },
      worked: 'worked out from the pieces',
    },
    hear: {
      title: 'Hear the words again',
      intro: 'The words of this song may have been heard wrong. Hearing them again only moves their times: what the model sang does not change, so a piece it really sang differently stays badged.',
      introBeats: 'No words of this song were heard, so the cuts follow the beats and the loudness. Hear them again to cut by the words.',
      separate: 'Separate the voice first',
      choices: { auto: 'Auto (the server decides)', yes: 'Yes', no: 'No' },
      time: (mix, voice) => `It takes about ${mix} min on the mix and about ${voice} min with the voice separated.`,
      run: 'Hear the words again',
      running: (mix, voice) => `Hearing the song: about ${mix} to ${voice} min. Then it is cut again, keeping the cuts made by hand.`,
      result: (before, after) => `Pieces not sung as written: ${before} before, ${after} now.`,
      clean: 'No piece is badged now.',
      stillBadged: 'What is still badged was sung differently from the written words: hearing again cannot change that.',
      source: { heard: 'Heard on the mix.', 'heard-voice': 'Heard on the separated voice.' },
      noPiece: 'There is no piece of this song in Music in motion to hear its words: make one first.',
      made: 'The song had no piece in Music in motion, so one was made (without drawing it) to hear its words. You will find it there.',
      chopRefused: 'The words were heard, but the new chop was refused:',
    },
    adjust: {
      button: 'Adjust',
      title: (n) => `Adjust piece ${n}`,
      maximize: 'Maximize the window',
      restore: 'Restore the size of the window',
      dragHint: 'Drag the title bar to move the window and its corner to resize it; double-click the bar to maximize it.',
      close: 'Close',
      lines: 'Lines of this piece',
      noLines: 'This piece has no lines.',
      heard: { yes: 'sung as written', missing: 'not sung', doubtful: 'not sung as written', squeezed: 'squeezed into too little time' },
      moveTitle: 'Move the start of this piece',
      moveAt: 'It starts at (seconds)',
      moveRun: 'Move the cut',
      earlier: 'One frame earlier',
      later: 'One frame later',
      splitTitle: 'Split this piece in two',
      splitAt: 'Cut at (seconds)',
      splitRun: 'Split here',
      join: 'Join next',
      deleteCut: 'Delete cut',
      joinFull: 'Join with the next piece',
      deleteCutFull: 'Delete the cut that starts it',
      deleteCutQuestion: (n) => `Are you sure you want to delete the cut that starts piece ${n}?`,
      deleteCutLost: (n) => `Piece ${n} joins the piece before it.`,
      noSnap: 'Put the cut exactly where I say, without going to the nearest word or beat',
      firstNote: 'This piece starts the song: its start cannot be moved or deleted.',
      lastNote: 'This is the last piece: there is no next one to join.',
      between: (from, to) => `Between ${from} and ${to}.`,
      inside: (from, to) => `Inside the piece: from ${from} to ${to}.`,
      byHand: 'The cuts or the lines are by hand. A new chop replaces them unless “Keep what I corrected by hand” is ticked.',
      notWords: 'These controls move the cuts. They do not change the words the model sang: to put those right, correct the lines below.',
      working: 'Working…',
      lineEdit: {
        corrected: 'corrected by hand',
        edit: 'Correct the text',
        editLabel: (text) => `Correct the text of the line: ${text}`,
        field: 'What is sung in this line',
        save: 'Save the text',
        cancel: 'Cancel',
        empty: 'The text cannot be empty.',
        unchanged: 'Change the text to save it.',
        tooLong: (now, most) => `A line takes up to ${most} letters; this one has ${now}.`,
        delete: 'Delete this line',
        deleteLabel: (text) => `Delete the line: ${text}`,
        deleteAsk: 'Delete this line? You can undo it.',
        deleteNoun: 'line',
        linesUndo: (what) => `Undo: ${what}`,
        linesRedo: (what) => `Redo: ${what}`,
        linesUndoPlain: 'Undo',
        linesRedoPlain: 'Redo',
        what: { edit: (text) => `corrected “${text}”`, delete: (text) => `deleted “${text}”`, add: (text) => `added “${text}”`, retime: (text) => `changed the times of “${text}”` },
        deleteYes: 'Delete',
        deleteKeep: 'Keep',
        addTitle: 'Add a line',
        addText: 'Text of the new line',
        addAfter: 'It goes',
        addFirst: 'First, before every line',
        addAfterLine: (n, text) => `After line ${n}: ${text}`,
        addFrom: 'From (seconds, optional)',
        addTo: 'To (seconds, optional)',
        addRun: 'Add the line',
        addTimes: (from, to) => `Give its start and its end both, or none: inside the piece, from ${from} to ${to}.`,
        timesTogether: 'Give the start and the end together, or leave both empty.',
        timesOutside: (from, to) => `The times must be inside the piece, from ${from} to ${to}, with the end after the start.`,
        needTimes: 'There is no room for it between its neighbours: give its start and its end.',
        retime: 'Change the times',
        retimeLabel: (text) => `Change the times of the line: ${text}`,
        retimeFrom: 'Start (s)',
        retimeTo: 'End (s)',
        retimeSave: 'Save',
        retimeHint: (from, to) => `In seconds of the song, inside the piece: from ${from} to ${to}. The line keeps its text; it is put again with these times.`,
        retimeUnchanged: 'Change the start or the end to save them.',
        retimeStartShort: 'Now',
        retimeEndShort: 'Now',
        retimeStartNow: (seconds) => `It starts here (${seconds} s)`,
        retimeEndNow: (seconds) => `It ends here (${seconds} s)`,
        retimePlayHint: 'Play the piece and stop it where the line really starts or ends: then take that moment.',
        timelineLabel: 'Where the line is in the piece',
        timelineStart: 'Start of the line',
        timelineEnd: 'End of the line',
        timelineSummary: (from, to, seconds) => `Starts at ${from}, ends at ${to}: it lasts ${seconds} s.`,
        timelineHelp: 'Drag the two ends to where the line really starts and ends (the arrows move them a little), or press on the strip to take the player there. The thin bars are the other lines.',
        retimeHear: 'Hear this',
        pace: 'The words of a corrected line are lit at an even pace: their times are estimated, not heard.',
        gap: 'A deleted line leaves a gap: the karaoke and the subtitles skip it, and the piece keeps its length.',
        newChop: 'A new chop cuts by the words as they were heard, not as you corrected them, and puts the lines back as heard unless “Keep what I corrected by hand” is ticked.',
      },
      history: {
        undo: (what) => `Undo: ${what}`,
        redo: (what) => `Redo: ${what}`,
        undoPlain: 'Undo',
        redoPlain: 'Redo',
        what: { move: (n) => `moved the start of piece ${n}`, split: (n) => `split piece ${n}`, join: (n) => `joined pieces ${n} and ${n + 1}`, deleteCut: (n) => `deleted the cut of piece ${n}` },
        did: {
          move: (n, at) => `Moved the start of piece ${n} to ${at}.`,
          split: (n) => `Split piece ${n}: it is now pieces ${n} and ${n + 1}.`,
          join: (n, from, to) => `Joined pieces ${n} and ${n + 1}: piece ${n} is now ${from} to ${to}.`,
          deleteCut: (n, from, to) => `Deleted the cut of piece ${n}: piece ${n - 1} is now ${from} to ${to}.`,
        },
        undid: {
          move: (n, at) => `Undone: the start of piece ${n} is back at ${at}.`,
          split: (n, from, to) => `Undone: piece ${n} is whole again, ${from} to ${to}.`,
          join: (n) => `Undone: pieces ${n} and ${n + 1} are apart again.`,
          deleteCut: (n) => `Undone: the cut that started piece ${n} is back.`,
        },
        dropped: (n) => `The server dropped ${n} prompt${n === 1 ? '' : 's'} of the pieces that changed: write ${n === 1 ? 'it' : 'them'} again in the Prompts step.`,
        promptsNote: 'This song has prompts: those of the pieces whose limits change are written again.',
        limit: 'Undo puts the cuts back. It cannot bring back the prompts the server dropped, and a cut that comes back is marked as made by hand.',
      },
      player: {
        purpose: 'Hear the piece and compare it with its lines. This only plays: the text is not changed here.',
        label: (n) => `Sound of piece ${n}`,
        at: (time) => `At ${time} of the song.`,
        notStarted: (time) => `Starts at ${time} of the song.`,
        playFrom: 'Play from this line',
        standIn: 'A tone stands for the sound here: there is no song in this mode.',
        failed: 'The sound of this piece cannot be played now.',
        none: 'This piece has no sound to play.',
      },
    },
    piece: (n) => `Piece ${n}`,
    span: (start, end) => `${start} to ${end}`,
    busy: 'The song is being chopped: try again in a moment.',
  },
  treatment: {
    intro: 'The director writes what the video is about, its look and its characters. You can change anything and approve it.',
    ideaLabel: 'Your idea for the video (optional)',
    ideaHint: 'In your own words: the director follows it.',
    write: 'Write the treatment',
    writeAgain: 'Write it again',
    writing: 'The director is writing…',
    provider: 'Provider',
    model: 'Model',
    writerHint: 'Leave both empty to use the one the assistant is routed to.',
    editTitle: 'The treatment',
    save: 'Save',
    saveApprove: 'Save and approve',
    approved: 'Approved',
    notApproved: 'Not approved yet',
    by: (who) => `Written by ${who}`,
    note: 'Note of the director',
    needsChop: 'Chop the song before the director writes its treatment.',
    cast: 'Cast',
    castEmpty: 'No characters. The video shows no recurring face.',
    noCastGuard: 'This video has no people and no recurring characters: show only places, objects, animals and abstract imagery.',
    noCastHint: 'The director is also told:',
    addMember: 'Add a character',
    removeMember: 'Remove',
    memberNoun: 'cast member',
    memberName: 'Name',
    memberDescription: 'Description',
    memberSinger: 'Is the singer',
  },
  cast: {
    intro: 'Each character needs a picture so that it keeps its face in every shot. Draw one or use your own, then approve them all.',
    optional: 'Only needed for the continuity Cast or Continuous.',
    needsTreatment: 'Write the treatment first: it names the characters.',
    noMembers: 'The treatment has no characters, so there are no pictures to draw or approve and nothing here is needed.',
    draw: 'Draw',
    drawAgain: 'Draw another',
    drawing: 'Drawing… it can take up to a minute.',
    drawNote: 'Each time it draws a different picture.',
    upload: 'Use my picture',
    noPicture: 'No picture yet',
    pictureOf: (name) => `Picture of ${name}`,
    download: 'Download the picture',
    downloadTip: 'Saves this picture as a file on your computer.',
    drawTip: 'The server draws the picture of this character from the text above, with the model chosen.',
    drawAgainTip: 'Draws a new picture from the text above; the one there is now is replaced.',
    uploadTip: 'Uses a picture of your own (PNG, JPEG or WebP, up to 10 MB) instead of drawing one.',
    approveTip: 'Gives the pictures of the cast as good: the next steps keep these faces.',
    own: 'Your picture',
    generated: 'Drawn by the server',
    singer: 'Singer',
    approve: 'Approve the cast',
    approved: 'Cast approved',
    toApprove: 'To approve',
    toApproveAgain: 'To approve again',
    missing: (names) => `No picture yet: ${names}.`,
    notAPicture: 'The picture must be a png, jpeg or webp.',
    tooBig: 'The picture is over 10 MB.',
    changeNote: 'Any change of a character, its description or its picture takes the approval back.',
    promptLabel: 'What should the picture show?',
    promptHint: 'It replaces the description for this picture; the look of the treatment, the pose and the plain background are added. Empty: the description is used. Typing here does not change the treatment.',
    modelLabel: 'Draw with',
    modelAuto: 'Automatic (the best one installed)',
    noAdult: 'not for adult content',
    unavailable: (name, reason) => `${name}: ${reason}`,
    drawnWith: (name) => `Drawn with ${name}`,
    modelsNote: 'Each model follows the text, the look and the plain background in its own way: some cut the figure at the waist or skip the style. Look at the picture before approving the cast.',
  },
  prompts: {
    intro: 'The director writes, for each piece, the picture, the movement and the camera. You can edit any of them or ask for one again.',
    needsApproved: 'Approve the treatment before the prompts are written.',
    writeAll: 'Write the prompts of every piece',
    writeMissing: 'Write only the pieces that have none',
    writing: 'The director is writing…',
    writer: 'Who writes',
    writerHint: 'Leave the provider on automatic to use the model the assistant is routed to. The model says what writing with it costs: its size, and whether it fits the memory or would be slow on the CPU.',
    writerLabel: (o) =>
      [
        o.model,
        o.sizeBytes !== undefined ? `${(o.sizeBytes / 1e9).toFixed(1)} GB` : '',
        o.isDefault ? 'the one used when none is named' : '',
        o.fits === false ? 'may not fit the memory that is free now' : '',
        o.slowOnCpu ? 'about 20 times slower on the CPU' : '',
        o.remote ? (o.consented ? 'sends the words and the prompts to another address' : 'needs your leave in the routing settings') : '',
      ]
        .filter(Boolean)
        .join(' · '),
    select: (n) => `Select piece ${n}`,
    needsLook: 'Needs another look',
    faults: 'Faults found:',
    selectReview: (count) => `Select the ${count} that need another look`,
    selectReviewTip: 'Ticks the pieces the server says need another look.',
    selectAllTip: 'Ticks every piece.',
    selectNoneTip: 'Clears the ticks.',
    writeSelectedTip: 'The director writes again exactly the ticked pieces, with the model chosen in «Who writes»; the other pieces stay as they are.',
    selectAll: 'Select all',
    selectNone: 'Select none',
    writeSelected: (count) => `Write the selected (${count})`,
    selectedNone: 'Tick the pieces to write again.',
    writerAuto: 'The one the assistant is routed to',
    writerProvider: 'Provider',
    writerModel: 'Model',
    piece: (n) => `Piece ${n}`,
    image: 'Picture',
    video: 'Movement',
    camera: 'Camera',
    continuity: 'Continuity with the piece before',
    singerOn: 'The singer is on camera',
    by: (who) => `Written by ${who}`,
    edit: 'Edit',
    save: 'Save the piece',
    cancel: 'Cancel',
    rewrite: 'Write it again',
    rewriteHint: 'What to change, in your words (optional, up to 600 characters)',
    rewriteInstruction: 'Instruction',
    rewriting: 'Writing the piece again…',
    rewriteKept: 'The model could not write it: the piece keeps what it had.',
    fallback: (count) => (count === 1 ? '1 piece was written by the fallback, not by the model.' : `${count} pieces were written by the fallback, not by the model.`),
    review: (count) => (count === 1 ? '1 piece has faults the checks found and the model did not fix.' : `${count} pieces have faults the checks found and the model did not fix.`),
    none: 'No prompts yet.',
  },
  project: {
    intro: 'Choose what each piece shows and how the characters stay the same, check it, and make the project.',
    needsChop: 'Chop the song before making its project.',
    baseTitle: 'The project it is made like',
    modelsTitle: 'Models and time',
    modelsNote: 'Choose what makes the clips and what draws the pictures. Each one says what it takes on this machine and what the whole project would take with it; leave one as it is and the base project or the server decides.',
    completedTitle: 'Completed by the server',
    completedNote: 'The base project left these out and the server filled them in with these values. To use others, choose another engine or image model above, or name the file in the Advanced block: whatever the base writes, the server keeps.',
    completedProblem: 'The base project could not take the change:',
    timeEstimate: (pictures, clips, scenes) => `About ${pictures} for the ${scenes} pictures and ${clips} for the ${scenes} clips of this project. Change a model above to see what it would cost.`,
    engineOption: (e, scenes) => `${e.name}${e.secondsFrom !== undefined ? ` · about ${e.secondsFrom === e.secondsTo ? span(e.secondsFrom) : `${span(e.secondsFrom)} to ${span(e.secondsTo ?? e.secondsFrom)}`} per clip${scenes ? ` (${spanOf(e.secondsFrom, e.secondsTo ?? e.secondsFrom, scenes)} for the ${scenes} clips)` : ''}` : ''}${e.audio ? ' · with sound' : ''}${e.available ? (e.completed ? '' : ' · its model files are written in Advanced') : ' · not available'}`,
    engineInfo: (e, scenes) =>
      [
        e.secondsFrom !== undefined && scenes ? `The ${scenes} clips of this project take about ${spanOf(e.secondsFrom, e.secondsTo ?? e.secondsFrom, scenes)}.` : '',
        e.secondsFrom !== undefined ? `A clip of up to ${e.clipSeconds} s takes about ${e.secondsFrom === e.secondsTo ? span(e.secondsFrom) : `${span(e.secondsFrom)} (draft) to ${span(e.secondsTo ?? e.secondsFrom)} (best quality)`} on this machine (the server's estimate).` : '',
        e.audio ? 'It makes its own sound.' : 'It makes no sound: the song is the only sound.',
        e.completed ? 'The server fills in its model files unless you name them in Advanced.' : 'Name its model files in the Advanced block: the server does not fill them in.',
      ]
        .filter(Boolean)
        .join(' '),
    advanced: 'Advanced: the base project (YAML)',
    advancedNote: 'It starts from the base of this screen. What you write here wins over what the server completes.',
    yamlLabel: 'The project it is made like (YAML)',
    yamlRequired: 'The base project cannot be empty.',
    baseHint: 'Output, models, resolution and animation engine, as the YAML of a project. The scenes, the soundtrack and the subtitles are replaced.',
    continuityTitle: 'Continuity',
    continuityNeedsCast: 'Cast, Continuous and Key frames need the cast approved.',
    continuityNoCast: 'The treatment has no characters, so the continuities that keep a face are off: every picture is drawn from its prompt.',
    goToCast: 'Go to the cast',
    continuityLook: 'Look: every picture is drawn from its prompt',
    continuityCast: 'Cast: the characters keep their face',
    continuityContinuous: 'Continuous: Cast, and each piece goes on from the last clip of the one before',
    continuityKeyframes: 'Key frames: Cast, and every clip ends on the first picture of the next',
    keyframesNote: 'Every clip has its own first picture (the character redrawn) and ends on the first picture of the next clip of the section, so the character stays the same man and keeps the same jacket through the section. It does not give a cut-free shot: the cut moves from the join into the clip, because where the two pictures of a clip differ the video jumps or dissolves from one to the other in mid-clip. There is also less movement, and the place changes from clip to clip. It needs one editing-model picture for each clip (15 for 15 clips, against 4 with Continuous), so it takes longer to draw. In a shot with two characters Kontext and Qwen redraw only the first; Ideogram 4.6 redraws them all.',
    closedBy: (scene) => `Its first picture closes ${scene}`,
    endsOnPiece: (scene) => `Ends on ${scene}`,
    continuousNote: 'Inside a section, each piece goes on from the last clip of the one before, keeping the place and the movement while the chain lasts, until the chain has the clips set below (4 by default); the next piece then starts again from its own picture and the server says so, and the cuts fall at those restarts. A chained piece takes longer, because its clips cannot run at the same time as the previous one. Each clip that goes on from another also gets one extra editing-model picture: its first frame is redrawn lightly with the cast member\'s reference, which in the server\'s measurement made a project about 12 % slower and the face closer to the reference. The refresh slows the drift but does not stop it, so the chain still starts again at the clips set below.',
    retouchEngineNote: (engine, continuity) => {
      const chained = continuity === 'continuous';
      if (engine === 'ideogram') return `Ideogram 4.6 redraws every member of the cast that a shot shows, looking at their pictures together, and keeps the face, the hair and the clothes best (about 17 s a picture). Its licence does not allow commercial use.${chained ? ' With Continuous it does not refresh the first frame of the chained clips, and the server says so.' : ''}`;
      if (engine === 'kontext') return `Kontext or Qwen redraw one picture: in a shot with several members only the first is redrawn, and the server says who was left out.${chained ? ' They are the only ones that refresh the first frame of the chained clips.' : ''}`;
      return `The server takes Ideogram 4.6 when it is ready (installed, its program built, it fits the machine and its non-commercial licence accepted) and otherwise the best of Kontext and Qwen.${chained ? ' With Continuous it keeps Kontext or Qwen, because only they refresh the chained frames.' : ''}`;
    },
    chain: (clips) => (clips === 1 ? 'Chain of 1 clip' : `Chain of ${clips} clips`),
    writersNote: 'Pieces that have no prompts are written by the director when the project is made, and that may take a minute. Leave provider and model empty to use the routed one.',
    piecesTitle: 'What each piece shows',
    piece: (n) => `Piece ${n}`,
    seconds: (s) => s,
    outroNote: 'The silent end: black, with no lyrics.',
    pictureNote: 'A picture holds a still for 4 seconds at most.',
    motionNote: 'A motion piece already shows its lines in the typography: its lyrics start as none.',
    clipAudioNote: 'By default the sound of the clip is dropped and the song is the only sound.',
    castShows: (name) => `Shows ${name}`,
    continues: (scene) => `Goes on from ${scene}`,
    scenes: (count) => (count === 1 ? '1 scene' : `${count} scenes`),
    shots: 'Clips',
    shot: (scene, start, end) => `${scene}: ${start} to ${end}`,
    singerMark: 'singer on camera',
    warnings: 'The server warns',
    checking: 'Checking the project…',
    checkFailed: 'The project cannot be made like this:',
    checkStopped: 'You stopped waiting for the check. Change anything in the project to check it again.',
    ready: 'The project can be made.',
    make: 'Make the project',
    making: 'Making the project…',
    made: (id) => `The project ${id} was made.`,
    idHint: 'The name of the new project: letters, numbers and dashes.',
    goToRender: 'Go to render',
    imageModelAuto: 'Automatic (the base\'s, or the best installed that fits)',
    imageModelOption: (m, scenes) => `${m.name}${m.fits ? '' : ` — does not fit: ${m.reason ?? 'this machine'}`}${m.secondsPerPicture !== undefined ? ` · ${m.secondsPerPicture} s per picture${scenes ? ` (about ${span(m.secondsPerPicture * scenes)} for the ${scenes} pictures)` : ''}` : ''}${m.steps !== undefined ? ` · ${m.steps} steps` : ''}${m.isDefault ? ' · default' : ''}`,
    imageModelInfo: (m, scenes) =>
      [
        m.description,
        m.secondsPerPicture !== undefined && scenes ? `The ${scenes} pictures of this project take about ${span(m.secondsPerPicture * scenes)} with it.` : '',
        m.steps !== undefined ? `It draws with ${m.steps} steps.` : '',
        m.secondsPerPicture !== undefined ? `A picture takes about ${m.secondsPerPicture} s at the video's resolution (${m.measured ? 'measured on this model' : 'a rule of thumb, not measured'}).` : '',
        m.vramMb !== undefined ? `It needs ${(m.vramMb / 1024).toFixed(1)} GB of video memory${m.minRamGb !== undefined ? ` and ${m.minRamGb} GB of RAM` : ''}.` : '',
        !m.fits ? `It does not fit this machine${m.reason ? `: ${m.reason}` : ''}.` : '',
        m.license ? `Licence: ${m.license}${m.commercial === 'yes' ? ' (commercial use allowed)' : m.commercial === 'no' ? ' (not for commercial use)' : m.commercial === 'conditions' ? ' (commercial use with conditions)' : ''}.` : '',
        m.commercialNote,
        m.noAdult ? 'It does not draw adult content.' : '',
      ]
        .filter(Boolean)
        .join(' '),
    deleteProject: 'Delete this project',
    deleteNoun: 'project',
    lostScenes: 'its scenes and their prompts',
    lostMade: 'every video, picture and clip it made, and its cache',
    keptSong: 'the song, its chop, the treatment, the cast and the prompts',
  },
  render: {
    intro: 'Look at the scenes of the project, estimate it, run it and put its clips in a piece of the song.',
    open: 'Open the project',
    needsProject: 'Name the project to render: the one you made, or any made from this song.',
    soundNote: 'The sound of the video is the song as it is: it has no fade, loudness or mixing choice.',
    scenesTitle: 'Scenes',
    sceneKids: (count) => (count === 1 ? '1 scene goes on from it' : `${count} scenes go on from it`),
    openAll: 'Open every chain',
    closeAll: 'Close every chain',
    scenesNone: 'The project has no scenes.',
    goesOn: (scene) => `Goes on from ${scene}`,
    redrawn: (picture) => `Redrawn from ${picture}`,
    noPicture: 'It has no picture of its own: it starts where the other scene ends.',
    editPrompt: 'Edit the prompt',
    savePrompt: 'Save',
    retouchRefsTitle: 'Also in this picture (up to three more)',
    retouchRefsNote: 'Ideogram 4.6 looks at all the pictures together. Name each person in the prompt by the position of their picture and by something visible: "the girl in the blue dress from the first image and the man in the dark shirt from the second image". A plain prompt merges two people into one.',
    retouchRefsFull: 'Three pictures are the most it takes besides the first.',
    cancel: 'Cancel',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Delete',
    sceneNoun: 'scene',
    losesStart: (scenes) => `${scenes} go on from this scene and would lose their start.`,
    losesEnd: (scenes) => `${scenes} end on the first picture of this scene and would end on nothing.`,
    endsOn: (scene) => `Ends on ${scene}`,
    confirmAnyway: 'Do it anyway',
    keep: 'Keep it as it is',
    saved: 'Saved.',
    estimateTitle: 'Time',
    gpuLabel: 'Graphics cards',
    gpuAuto: 'Automatic (the server picks the one with the most free memory)',
    gpuAll: (count) => `All ${count} cards`,
    gpuOption: (g) => `${g.name} · ${(g.totalVramMb / 1024).toFixed(0)} GB (${(g.freeVramMb / 1024).toFixed(1)} GB free)${g.speedFactor !== undefined ? ` · time ×${g.speedFactor}` : ''}`,
    gpuHint: 'With several cards the server shares the work among them. The plan below says what it would do and why.',
    gpuPlan: {
      label: 'Card sharing',
      auto: 'Automatic (the server decides)',
      scene: 'Whole scenes on each card',
      phase: 'Pictures and videos apart',
      single: 'One card only',
      help: 'Automatic is the one to leave. Whole scenes gives each card entire scenes; pictures and videos apart has some cards animate while the others draw; one card uses only the fastest.',
      title: 'What the server would do',
      would: 'A run launched now would get this:',
      mode: { single: 'One card', scene: 'Whole scenes on each card', phase: 'Pictures and videos apart', none: 'Nothing to plan' },
      animates: 'Animates the videos',
      draws: 'Draws the pictures',
      takes: 'Takes whole scenes',
      leftOut: 'Left out',
      busy: 'Held by another run',
      overridden: 'You chose cards by hand: those are the ones the run will use, whatever this plan says.',
      refresh: 'Read it again',
      memory: (free, total) => `${free} GB free of ${total} GB`,
      time: (factor) => `takes ×${factor} the time of the reference card`,
      card: (index) => `Card ${index}`,
    },
    freeAssistant: 'Free the assistant',
    freeAssistantTip: 'Asks the assistant (Ollama) to let go of the models it keeps loaded: they take RAM and video memory that the run needs.',
    assistantFreed: (names) => `Freed: ${names}.`,
    assistantNothing: 'The assistant had nothing loaded.',
    openRun: 'Open the run',
    lyrics: {
      title: 'Lyrics on the video',
      note: 'Put, change or take away the words of a videoclip that already exists. Its scenes and its clips are not made again.',
      step1: '1. Choose how the words show: as subtitles or as karaoke.',
      step2: '2. Press «Apply the lyrics». If the song\'s words have not been heard yet, they are heard first (about a minute: wait for it).',
      step3: '3. Press «Launch the project». It only draws the words over the clips already made.',
      advanced: 'Advanced: where the words come from, a different mode for one piece, hear the words',
      launchNow: 'Launch the project now',
      warningsIntro: 'The server says (a piece whose lines the model did not sing as written shows its words as a subtitle, not as karaoke):',
      nowHas: 'Now: this project has lyrics. Launch it to draw them. To change them, choose another mode and apply; with «No lyrics» you take them away.',
      nowNone: 'Now: this project has no lyrics. Choose Subtitles or Karaoke and apply.',
      takeAway: 'Take the lyrics away',
      hear: 'Hear the words of the song',
      hearTip: 'The server listens to the song and writes its words (about a minute). It does not cut the song again: the video keeps its pieces.',
      heard: 'The words were heard. Now apply the lyrics.',
      from: 'Where the words come from',
      fromProject: 'The pieces of the project and the words heard in the song',
      fromChop: "The lines of the song's cut (it must have the project's pieces)",
      mode: 'What the pieces show',
      none: 'No lyrics',
      subtitle: 'Subtitles (the words appear line by line)',
      karaoke: 'Karaoke (the words light up as they are sung)',
      perPiece: 'A piece that must differ',
      asRest: 'As the rest',
      apply: 'Apply the lyrics',
      done: 'Done. The words are in the project; they are not in the video until you launch it.',
      removed: 'Done: no piece shows words, the project has no subtitles now.',
      noWords: 'The words of this song may not have been heard yet. If so, pressing «Apply the lyrics» hears them first (about a minute).',
      nothingShown: 'The server drew no words: no piece of this cut has lines. Press «Hear the words of the song» first.',
      noChop: 'This song has no chop now (it was started from zero), and the lyrics are worked out from it. Chop the song again with the same settings; if the pieces are not the same ones, the video has to be made again.',
    },
    estimate: 'Estimate the time',
    estimateOf: (time, source) => `About ${time}, estimated from ${source === 'history' ? "this machine's history" : source === 'table' ? "the server's table" : 'the history and the table'}.`,
    estimateCached: (phases) => (phases === 1 ? '1 phase is already in the cache and adds nothing.' : `${phases} phases are already in the cache and add nothing.`),
    launch: {
      title: 'Before you run',
      intro: 'This is what the run is going to do.',
      run: 'Run',
      cancel: 'Cancel',
      madeTitle: 'What it makes',
      howTitle: 'How',
      whereTitle: 'Where',
      timeTitle: 'How long',
      checkTitle: 'Is it all right?',
      scenes: (c) => `${c.total} scenes: ${c.own} drawn from their own prompt, ${c.continuing} going on from another, ${c.redrawn} redrawing a character${c.animated ? `; ${c.animated} animated` : ''}.`,
      imageModel: (name) => `Pictures drawn with ${name}.`,
      animation: (engine) => `Animated with ${engine}.`,
      retouch: (name) => `Characters redrawn with ${name}.`,
      continuity: (word, read) => (read ? `Continuity, as the scenes show it: ${word}.` : `Continuity: ${word}.`),
      continuityWord: { look: 'Look', cast: 'Cast', continuous: 'Continuous', keyframes: 'Key frames', 'cast-pictures': 'with cast pictures' },
      lyricsIn: 'The lyrics are in the video.',
      lyricsOut: 'The video has no lyrics.',
      handPicked: (cards) => `Cards chosen by you: ${cards}.`,
      allCards: 'all of them',
      sharing: (mode, animates) => (animates ? `Sharing: ${mode}; ${animates} animates.` : `Sharing: ${mode}.`),
      busyCards: (names) => `Held by another run: ${names}.`,
      calculating: 'Calculating the time…',
      noEstimate: 'No estimate: the run can start anyway.',
      nothing: 'Nothing to check.',
      goTo: 'Go to it',
      check: {
        doubtful: (n, first) => (n === 1 ? `Piece ${first} of the Cut has doubtful words.` : `${n} pieces of the Cut have doubtful words (the first is ${first}).`),
        review: (n, first) => (n === 1 ? `Piece ${first} needs a look in Prompts.` : `${n} pieces need a look in Prompts (the first is ${first}).`),
        fallback: (n, first) => (n === 1 ? `Piece ${first} was written by the fallback.` : `${n} pieces were written by the fallback (the first is ${first}).`),
        treatment: 'The treatment is not approved.',
        cast: 'The cast is not approved, and the continuity needs it.',
        sharing: (message) => `Card sharing: ${message}`,
        estimate: (message) => `The server refused the estimate: ${message}`,
      },
    },
    run: 'Run the project',
    running: 'Running…',
    queued: 'Waiting its turn…',
    sceneProgress: (scene, phase, done) => `${scene}: ${phase}${done ? ' ✓' : '…'}`,
    runEnded: (state, error) => `The run ${state}.${error ? ` ${error}` : ''}`,
    video: 'The video',
    download: 'Download the video',
    clipsTitle: 'Clips in a piece',
    piece: 'Piece of the song',
    noPieces: 'No piece of Motion Edit was made from this song yet: make one and come back.',
    replace: 'Clear the other items of the track first',
    useClips: 'Use these clips in this piece',
    clipsUsed: 'The clips are in the video track of the piece.',
    openPiece: 'Open the piece',
    cacheTitle: 'Cache',
    cacheSize: (bytes) => `The cache of the project takes ${bytes}.`,
    cacheUnknown: 'The cache of the project has not been measured yet.',
    free: 'Free the cache',
    freeUnused: 'Free only what is no longer used',
    freeAll: 'Free the cache of all projects',
    confirmFree: (what) => (what === 'every' ? 'This empties the cache of every project; the next runs make their scenes again.' : what === 'all' ? 'This empties the whole cache of the project; the next run makes its scenes again.' : 'This empties what the current definition of the project no longer uses.'),
    confirmYes: 'Free it',
    freed: (bytes, left) => `${bytes} freed; ${left} left.`,
    freedAll: (count, bytes) => `${bytes} freed from ${count === 1 ? '1 project' : `${count} projects`}.`,
    skipped: (projects) => `Left alone, because they have a run: ${projects}.`,
    hasRun: 'The project has a run.',
  },
};

const es: Texts = {
  title: 'Videoclip',
  song: (project, track, variant) => `Canción ${track} (versión ${variant + 1}) de ${project}`,
  steps: { chop: 'Corte', treatment: 'Tratamiento', cast: 'Reparto', prompts: 'Prompts', project: 'Proyecto', render: 'Render' },
  busy: {
    chop: 'Troceando la canción…',
    hear: 'Oyendo las palabras y troceando otra vez…',
    edit: 'Cambiando los cortes…',
    lines: 'Cambiando las líneas…',
    undoAll: 'Deshaciendo todas las ediciones de los cortes…',
    treatment: 'Escribiendo el tratamiento…',
    prompts: 'Escribiendo los prompts…',
    rewrite: (piece) => `Reescribiendo los prompts de la pieza ${piece}…`,
    project: 'Haciendo el proyecto…',
    check: 'Comprobando el proyecto con el servidor…',
    deleteProject: 'Borrando el proyecto…',
    startOver: 'Dejando el videoclip como nuevo…',
    linkProject: 'Enlazando el proyecto con la canción…',
    hearWords: 'Oyendo las palabras de la canción… tarda cerca de un minuto.',
    approve: 'Aprobando el reparto…',
    draw: (member) => `Dibujando a ${member}…`,
    upload: (member) => `Guardando la imagen de ${member}…`,
    stopped: 'Dejaste de esperar: el servidor puede seguir y terminarlo. Esto es lo que tiene ahora.',
    piece: 'Trabajando en la pieza…',
  },
  stepsLabel: 'Pasos del videoclip',
  startOver: {
    button: 'Empezar de cero',
    tip: 'Tira el corte, el tratamiento, los prompts y el reparto de esta canción y empieza otra vez desde el primer paso. La canción se queda.',
    question: '¿Empezar de cero el videoclip de esta canción?',
    confirm: 'Empezar de cero',
    lost: ['el corte, con los cortes y las líneas corregidas a mano', 'el tratamiento y los prompts de cada pieza', 'el reparto con sus imágenes aprobadas', 'poder cambiar la letra de los vídeos ya hechos: eso necesita este corte'],
    kept: ['la canción, con su audio y su letra', 'las piezas de Música en movimiento', 'los proyectos ya hechos con el corte (bórralos desde el paso Proyecto o desde la lista de proyectos)'],
  },
  needs: { chop: 'Corta primero la canción.', treatment: 'Escribe primero el tratamiento.', approved: 'Aprueba primero el tratamiento.', cast: 'Aprueba primero el reparto.' },
  stepState: { done: 'hecho', todo: 'por hacer', waiting: 'en espera', optional: 'opcional' },
  stepHint: { done: 'Terminado.', todo: 'Aún sin terminar.', waiting: 'Bloqueado hasta que termine el paso anterior.', optional: 'Opcional: solo importa si los personajes deben conservar su cara.' },
  tabs: { label: 'Partes de esta canción', generation: 'Generación', videoclips: 'Videoclips' },
  videoclips: {
    title: 'Videoclips de esta canción',
    intro: 'Las piezas hechas a partir de esta canción, las más recientes primero.',
    search: 'Buscar por título',
    sort: 'Ordenar por',
    sortNewest: 'Más recientes',
    sortTitle: 'Título',
    all: 'Todos',
    stateLabel: 'Estado',
    loading: 'Leyendo los videoclips…',
    readFailed: 'No se pudieron leer los videoclips.',
    empty: 'Esta canción aún no tiene videoclip.',
    emptyHint: 'Haz uno y aparecerá aquí.',
    none: 'Ningún videoclip coincide con la búsqueda.',
    makeAnother: 'Hacer otro',
    open: 'Abrir',
    openLabel: (title) => `Abrir ${title}`,
    delete: 'Borrar',
    deleteLabel: (title) => `Borrar ${title}`,
    video: 'Ver el vídeo',
    columns: { title: 'Título', state: 'Estado', date: 'Hecho', size: 'Tamaño', actions: 'Acciones' },
    states: { draft: 'Borrador', queued: 'En espera', running: 'Dibujando', done: 'Hecho', failed: 'Falló' },
    progress: (percent) => `${percent} %`,
    made: (date) => `Hecho el ${date}`,
    size: (megabytes) => `${megabytes} MB`,
    lostVideo: 'su vídeo',
    lostRun: 'sus ejecuciones y archivos',
    willCancel: 'Se está generando; se cancelará.',
    deleteFailed: 'No se pudo borrar.',
    makeFailed: 'No se pudo hacer la pieza.',
    working: 'Trabajando…',
  },
  songLost: { deletePiece: 'Borrar la pieza', makeNew: 'Hacer una nueva desde la canción', hint: 'La pieza necesita el archivo de la canción para oír la letra o para generarse.', made: 'Se hizo una pieza nueva desde la canción.', deleted: 'Se borró la pieza.' },
  shortcut: {
    note: 'Esta canción ya tiene videoclips hechos. Para cambiar su letra o lanzarlos otra vez no hacen falta los pasos que siguen: ábrelos en Render.',
    open: (id) => `Abrir ${id} en Render`,
  },
  songProjects: {
    title: 'Proyectos hechos con esta canción',
    intro: 'Los videoclips hechos con los cortes de esta canción, terminados o en marcha. Abre uno en Render para ver sus escenas, su ejecución y su vídeo.',
    empty: 'Aún no se ha hecho ningún proyecto con esta canción.',
    tag: 'Proyecto',
    scenes: (count) => (count === 1 ? '1 escena' : `${count} escenas`),
    openRender: 'Abrirlo en Render',
    openProject: 'Abrir el proyecto',
    delete: 'Borrar el proyecto',
    noun: 'proyecto',
    lostScenes: 'sus escenas y sus prompts',
    lostMade: 'cada vídeo, imagen y clip que hizo, y su caché',
    kept: 'la canción, su corte, el tratamiento, el reparto y los prompts',
    linkTitle: '¿No está un proyecto hecho antes?',
    linkNote: 'Los proyectos hechos antes de que el servidor guardara su canción no salen aquí. Elige uno de tus proyectos de vídeo y di que se hizo con esta canción.',
    linkChoose: 'Un proyecto de vídeo',
    linkButton: 'Es de esta canción',
    linkNone: 'No hay ningún proyecto de vídeo que enlazar.',
    storyTag: 'Historia',
  },
  pager: { label: 'Ir a otro paso', previous: 'Anterior', next: 'Siguiente', previousStep: (name) => `Paso anterior: ${name}`, nextStep: (name) => `Paso siguiente: ${name}` },
  loading: 'Leyendo la canción…',
  loadFailed: 'No se ha podido leer el videoclip de esta canción.',
  retry: 'Reintentar',
  working: 'Trabajando…',
  failed: 'El servidor ha dicho:',
  dismiss: 'Cerrar',
  shared: 'El corte, el tratamiento y el reparto son de la canción: todo dashboard que la abra ve lo mismo.',
  chop: {
    intro: 'Corta la canción en piezas. Cada pieza es un plano del vídeo.',
    run: 'Cortar la canción',
    again: 'Cortar de nuevo',
    running: 'Cortando…',
    replaces: 'Un corte nuevo sustituye los cortes del anterior.',
    guard: {
      question: 'Has corregido cortes o líneas a mano y «Conservar lo que corregí a mano» no está marcado: este corte las tiraría y no se podría deshacer.',
      keep: 'Conservarlas y cortar',
      replace: 'Tirarlas y cortar',
      cancel: 'Cancelar',
    },
    found: 'Lo que se ha encontrado',
    length: (seconds) => `El vídeo dura ${seconds}.`,
    pieces: (count) => (count === 1 ? '1 pieza' : `${count} piezas`),
    silentStart: (seconds) => `La canción empieza con ${seconds} de silencio. Se conserva para que las palabras mantengan sus tiempos.`,
    silentEnd: (seconds) => `La canción termina con ${seconds} de silencio.`,
    trimmedEnd: 'El final en silencio se ha dejado fuera del vídeo.',
    keptEnd: 'El final en silencio es la última pieza.',
    outro: 'Final, silencio',
    outroNote: 'Sin versos y sin palabras.',
    doubtful: 'Las palabras de esta pieza no se cantaron como están escritas.',
    reset: {
      formNote: 'El formulario muestra las opciones del chop que hay en el servidor.',
      undoAll: 'Deshacer todo',
      undoAllConfirm: (edits) => `¿Deshacer las ${edits} ediciones? Los cortes vuelven a como estaban al empezar. Los prompts que tiró el servidor no vuelven.`,
      automatic: 'Volver a los cortes automáticos',
      automaticConfirm: (options) => `¿Cortar la canción otra vez con las opciones del chop que hay en el servidor (${options}) y sin los cortes hechos a mano? Los cortes a mano se reemplazan, los prompts de las piezas que cambian se escriben otra vez y el historial de deshacer se vacía.`,
      linesLost: 'Las líneas que corregiste a mano vuelven a como se oyeron en la canción, y las que borraste vuelven.',
      confirm: 'Sí, hazlo',
      cancel: 'Cancelar',
      working: 'Deshaciendo las ediciones…',
      undone: (done, total) => `Deshechas ${done} de ${total} ediciones.`,
      stopped: (done, total) => `Se detuvo: deshechas ${done} de ${total} ediciones.`,
      way: {
        auto: (min, max) => `automático, de ${min} a ${max}`,
        autoNoLimits: 'automático',
        line: 'una pieza por línea cantada',
        section: 'una pieza por sección',
        fixed: (every) => `una pieza cada ${every}`,
        fixedUnknown: 'una pieza cada tantos segundos, como diga el formulario: el servidor no lo guarda',
      },
      frames: (fps) => `${fps} fps`,
      sound: { aac: 'sonido AAC', pcm: 'sonido PCM' },
      tail: { trim: 'final en silencio fuera', outro: 'final en silencio como última pieza' },
      worked: 'calculado a partir de las piezas',
    },
    hear: {
      title: 'Oír las palabras otra vez',
      intro: 'Puede que las palabras de esta canción se oyeran mal. Oírlas otra vez solo mueve sus tiempos: lo que cantó el modelo no cambia, así que una pieza que cantó distinto sigue marcada.',
      introBeats: 'No se oyó ninguna palabra de esta canción, así que los cortes siguen los pulsos y el volumen. Oírlas otra vez para cortar por las palabras.',
      separate: 'Separar la voz antes',
      choices: { auto: 'Auto (decide el servidor)', yes: 'Sí', no: 'No' },
      time: (mix, voice) => `Tarda unos ${mix} min con la mezcla y unos ${voice} min con la voz separada.`,
      run: 'Oír las palabras otra vez',
      running: (mix, voice) => `Oyendo la canción: de ${mix} a ${voice} min. Después se corta otra vez, conservando los cortes hechos a mano.`,
      result: (before, after) => `Piezas no cantadas como están escritas: ${before} antes, ${after} ahora.`,
      clean: 'Ya no queda ninguna pieza marcada.',
      stillBadged: 'Lo que sigue marcado se cantó distinto de lo escrito: oír otra vez no lo puede cambiar.',
      source: { heard: 'Oídas sobre la mezcla.', 'heard-voice': 'Oídas sobre la voz separada.' },
      noPiece: 'No hay ninguna pieza de esta canción en Música en movimiento para oír sus palabras: haz una primero.',
      made: 'La canción no tenía pieza en Música en movimiento, así que se hizo una (sin dibujarla) para oír sus palabras. La encontrarás allí.',
      chopRefused: 'Las palabras se oyeron, pero el nuevo corte fue rechazado:',
    },
    adjust: {
      button: 'Ajustar',
      title: (n) => `Ajustar la pieza ${n}`,
      maximize: 'Maximizar la ventana',
      restore: 'Devolver la ventana a su tamaño',
      dragHint: 'Arrastra la barra del título para mover la ventana y su esquina para cambiarle el tamaño; doble clic en la barra para maximizarla.',
      close: 'Cerrar',
      lines: 'Líneas de esta pieza',
      noLines: 'Esta pieza no tiene líneas.',
      heard: { yes: 'cantada como está escrita', missing: 'no cantada', doubtful: 'no cantada como está escrita', squeezed: 'apretada en muy poco tiempo' },
      moveTitle: 'Mover el inicio de esta pieza',
      moveAt: 'Empieza en (segundos)',
      moveRun: 'Mover el corte',
      earlier: 'Un fotograma antes',
      later: 'Un fotograma después',
      splitTitle: 'Partir esta pieza en dos',
      splitAt: 'Cortar en (segundos)',
      splitRun: 'Partir aquí',
      join: 'Unir siguiente',
      deleteCut: 'Borrar corte',
      joinFull: 'Unir con la pieza siguiente',
      deleteCutFull: 'Borrar el corte con el que empieza',
      deleteCutQuestion: (n) => `¿Seguro que quieres borrar el corte con el que empieza la pieza ${n}?`,
      deleteCutLost: (n) => `La pieza ${n} se une a la anterior.`,
      noSnap: 'Poner el corte justo donde digo, sin ir a la palabra o al pulso más cercano',
      firstNote: 'Esta pieza abre la canción: su inicio no se puede mover ni borrar.',
      lastNote: 'Es la última pieza: no hay una siguiente con la que unirla.',
      between: (from, to) => `Entre ${from} y ${to}.`,
      inside: (from, to) => `Dentro de la pieza: de ${from} a ${to}.`,
      byHand: 'Los cortes o las líneas están hechos a mano. Un nuevo corte los reemplaza salvo que esté marcado «Conservar lo que corregí a mano».',
      notWords: 'Estos controles mueven los cortes. No cambian las palabras que cantó el modelo: para corregirlas, usa las líneas de más abajo.',
      working: 'Trabajando…',
      lineEdit: {
        corrected: 'corregida a mano',
        edit: 'Corregir el texto',
        editLabel: (text) => `Corregir el texto de la línea: ${text}`,
        field: 'Lo que se canta en esta línea',
        save: 'Guardar el texto',
        cancel: 'Cancelar',
        empty: 'El texto no puede estar vacío.',
        unchanged: 'Cambia el texto para guardarlo.',
        tooLong: (now, most) => `Una línea admite hasta ${most} letras; esta tiene ${now}.`,
        delete: 'Borrar esta línea',
        deleteLabel: (text) => `Borrar la línea: ${text}`,
        deleteAsk: '¿Borrar esta línea? Puedes deshacerlo.',
        deleteNoun: 'línea',
        linesUndo: (what) => `Deshacer: ${what}`,
        linesRedo: (what) => `Rehacer: ${what}`,
        linesUndoPlain: 'Deshacer',
        linesRedoPlain: 'Rehacer',
        what: { edit: (text) => `corregida «${text}»`, delete: (text) => `borrada «${text}»`, add: (text) => `añadida «${text}»`, retime: (text) => `cambiados los tiempos de «${text}»` },
        deleteYes: 'Borrar',
        deleteKeep: 'Conservar',
        addTitle: 'Añadir una línea',
        addText: 'Texto de la línea nueva',
        addAfter: 'Va',
        addFirst: 'La primera, antes de todas',
        addAfterLine: (n, text) => `Después de la línea ${n}: ${text}`,
        addFrom: 'Desde (segundos, opcional)',
        addTo: 'Hasta (segundos, opcional)',
        addRun: 'Añadir la línea',
        addTimes: (from, to) => `Da su inicio y su fin, los dos o ninguno: dentro de la pieza, de ${from} a ${to}.`,
        timesTogether: 'Da el inicio y el fin juntos, o deja los dos vacíos.',
        timesOutside: (from, to) => `Los tiempos deben estar dentro de la pieza, de ${from} a ${to}, con el fin después del inicio.`,
        needTimes: 'No hay sitio entre sus vecinas: da su inicio y su fin.',
        retime: 'Cambiar los tiempos',
        retimeLabel: (text) => `Cambiar los tiempos de la línea: ${text}`,
        retimeFrom: 'Inicio (s)',
        retimeTo: 'Fin (s)',
        retimeSave: 'Guardar',
        retimeHint: (from, to) => `En segundos de la canción, dentro de la pieza: de ${from} a ${to}. La línea conserva su texto; se vuelve a poner con estos tiempos.`,
        retimeUnchanged: 'Cambia el inicio o el fin para guardarlos.',
        retimeStartShort: 'Ahora',
        retimeEndShort: 'Ahora',
        retimeStartNow: (seconds) => `Empieza aquí (${seconds} s)`,
        retimeEndNow: (seconds) => `Acaba aquí (${seconds} s)`,
        retimePlayHint: 'Reproduce la pieza y párala donde la línea empieza o acaba de verdad: después toma ese momento.',
        timelineLabel: 'Dónde está la línea en la pieza',
        timelineStart: 'Inicio de la línea',
        timelineEnd: 'Fin de la línea',
        timelineSummary: (from, to, seconds) => `Empieza en ${from}, acaba en ${to}: dura ${seconds} s.`,
        timelineHelp: 'Arrastra los dos extremos hasta donde la línea empieza y acaba de verdad (las flechas los mueven un poco), o pulsa en la tira para llevar el reproductor allí. Las barras finas son las otras líneas.',
        retimeHear: 'Oír esto',
        pace: 'Las palabras de una línea corregida se iluminan a ritmo parejo: sus tiempos son estimados, no oídos.',
        gap: 'Una línea borrada deja un hueco: el karaoke y los subtítulos lo saltan y la pieza conserva su duración.',
        newChop: 'Un nuevo corte corta por las palabras tal como se oyeron, no como las corregiste, y devuelve las líneas a como se oyeron salvo que esté marcado «Conservar lo que corregí a mano».',
      },
      history: {
        undo: (what) => `Deshacer: ${what}`,
        redo: (what) => `Rehacer: ${what}`,
        undoPlain: 'Deshacer',
        redoPlain: 'Rehacer',
        what: { move: (n) => `mover el inicio de la pieza ${n}`, split: (n) => `partir la pieza ${n}`, join: (n) => `unir las piezas ${n} y ${n + 1}`, deleteCut: (n) => `borrar el corte de la pieza ${n}` },
        did: {
          move: (n, at) => `Movido el inicio de la pieza ${n} a ${at}.`,
          split: (n) => `Partida la pieza ${n}: ahora son las piezas ${n} y ${n + 1}.`,
          join: (n, from, to) => `Unidas las piezas ${n} y ${n + 1}: la pieza ${n} ahora va de ${from} a ${to}.`,
          deleteCut: (n, from, to) => `Borrado el corte de la pieza ${n}: la pieza ${n - 1} ahora va de ${from} a ${to}.`,
        },
        undid: {
          move: (n, at) => `Deshecho: el inicio de la pieza ${n} vuelve a estar en ${at}.`,
          split: (n, from, to) => `Deshecho: la pieza ${n} vuelve a ser una sola, de ${from} a ${to}.`,
          join: (n) => `Deshecho: las piezas ${n} y ${n + 1} vuelven a estar separadas.`,
          deleteCut: (n) => `Deshecho: vuelve el corte con el que empezaba la pieza ${n}.`,
        },
        dropped: (n) => `El servidor tiró ${n} prompt${n === 1 ? '' : 's'} de las piezas que cambiaron: escríbelo${n === 1 ? '' : 's'} otra vez en el paso Prompts.`,
        promptsNote: 'Esta canción tiene prompts: los de las piezas cuyos límites cambian se escriben otra vez.',
        limit: 'Deshacer vuelve a poner los cortes. No puede recuperar los prompts que tiró el servidor, y un corte que vuelve queda marcado como hecho a mano.',
      },
      player: {
        purpose: 'Oye la pieza y compárala con sus líneas. Esto solo reproduce: aquí no se cambia el texto.',
        label: (n) => `Sonido de la pieza ${n}`,
        at: (time) => `En ${time} de la canción.`,
        notStarted: (time) => `Empieza en ${time} de la canción.`,
        playFrom: 'Reproducir desde esta línea',
        standIn: 'Aquí un tono hace de sonido: en este modo no hay canción.',
        failed: 'El sonido de esta pieza no se puede reproducir ahora.',
        none: 'Esta pieza no tiene sonido que reproducir.',
      },
    },
    piece: (n) => `Pieza ${n}`,
    span: (start, end) => `de ${start} a ${end}`,
    busy: 'La canción se está cortando: inténtalo de nuevo en un momento.',
  },
  treatment: {
    intro: 'El director escribe de qué trata el vídeo, su aspecto y sus personajes. Puedes cambiar lo que quieras y aprobarlo.',
    ideaLabel: 'Tu idea para el vídeo (opcional)',
    ideaHint: 'Con tus palabras: el director la sigue.',
    write: 'Escribir el tratamiento',
    writeAgain: 'Escribirlo de nuevo',
    writing: 'El director está escribiendo…',
    provider: 'Proveedor',
    model: 'Modelo',
    writerHint: 'Deja los dos vacíos para usar el modelo al que está dirigido el asistente.',
    editTitle: 'El tratamiento',
    save: 'Guardar',
    saveApprove: 'Guardar y aprobar',
    approved: 'Aprobado',
    notApproved: 'Aún sin aprobar',
    by: (who) => `Escrito por ${who}`,
    note: 'Nota del director',
    needsChop: 'Corta la canción antes de que el director escriba su tratamiento.',
    cast: 'Reparto',
    castEmpty: 'Sin personajes. El vídeo no muestra ninguna cara que se repita.',
    noCastGuard: 'Este vídeo no tiene personas ni personajes recurrentes: muestra solo lugares, objetos, animales e imágenes abstractas.',
    noCastHint: 'Al director se le dice además:',
    addMember: 'Añadir un personaje',
    removeMember: 'Quitar',
    memberNoun: 'miembro del reparto',
    memberName: 'Nombre',
    memberDescription: 'Descripción',
    memberSinger: 'Es el cantante',
  },
  cast: {
    intro: 'Cada personaje necesita una imagen para conservar su cara en todos los planos. Dibuja una o usa la tuya y luego apruébalas todas.',
    optional: 'Solo hace falta para la continuidad Reparto o Continua.',
    needsTreatment: 'Escribe primero el tratamiento: él nombra a los personajes.',
    noMembers: 'El tratamiento no tiene personajes, así que no hay imágenes que dibujar ni aprobar y aquí no hace falta nada.',
    draw: 'Dibujar',
    drawAgain: 'Dibujar otra',
    drawing: 'Dibujando… puede tardar hasta un minuto.',
    drawNote: 'Cada vez dibuja una imagen distinta.',
    upload: 'Usar mi imagen',
    noPicture: 'Aún sin imagen',
    pictureOf: (name) => `Imagen de ${name}`,
    download: 'Descargar la imagen',
    downloadTip: 'Guarda esta imagen como archivo en tu ordenador.',
    drawTip: 'El servidor dibuja la imagen de este personaje a partir del texto de arriba, con el modelo elegido.',
    drawAgainTip: 'Dibuja una imagen nueva a partir del texto de arriba; la que hay ahora se sustituye.',
    uploadTip: 'Usa una imagen tuya (PNG, JPEG o WebP, de hasta 10 MB) en lugar de dibujarla.',
    approveTip: 'Da por buenas las imágenes del reparto: los pasos siguientes mantienen estas caras.',
    own: 'Tu imagen',
    generated: 'Dibujada por el servidor',
    singer: 'Cantante',
    approve: 'Aprobar el reparto',
    approved: 'Reparto aprobado',
    toApprove: 'Por aprobar',
    toApproveAgain: 'Por aprobar de nuevo',
    missing: (names) => `Aún sin imagen: ${names}.`,
    notAPicture: 'La imagen debe ser png, jpeg o webp.',
    tooBig: 'La imagen pesa más de 10 MB.',
    changeNote: 'Cualquier cambio de un personaje, de su descripción o de su imagen quita la aprobación.',
    promptLabel: '¿Qué debe mostrar la imagen?',
    promptHint: 'Sustituye a la descripción para esta imagen; el aspecto del tratamiento, la pose y el fondo liso se añaden. Vacío: se usa la descripción. Escribir aquí no cambia el tratamiento.',
    modelLabel: 'Dibujar con',
    modelAuto: 'Automático (el mejor instalado)',
    noAdult: 'no apto para contenido adulto',
    unavailable: (name, reason) => `${name}: ${reason}`,
    drawnWith: (name) => `Dibujado con ${name}`,
    modelsNote: 'Cada modelo sigue el texto, el aspecto y el fondo liso a su manera: algunos cortan la figura a la cintura o se saltan el estilo. Mira la imagen antes de aprobar el reparto.',
  },
  prompts: {
    intro: 'El director escribe, para cada pieza, la imagen, el movimiento y la cámara. Puedes editar cualquiera o pedir que la escriba de nuevo.',
    needsApproved: 'Aprueba el tratamiento antes de que se escriban los prompts.',
    writeAll: 'Escribir los prompts de todas las piezas',
    writeMissing: 'Escribir solo las piezas que no tienen',
    writing: 'El director está escribiendo…',
    writer: 'Quién escribe',
    writerHint: 'Deja el proveedor en automático para usar el modelo al que está dirigido el asistente. El modelo dice lo que cuesta escribir con él: su tamaño y si cabe en la memoria o iría lento en la CPU.',
    writerLabel: (o) =>
      [
        o.model,
        o.sizeBytes !== undefined ? `${(o.sizeBytes / 1e9).toFixed(1)} GB` : '',
        o.isDefault ? 'el que escribe cuando no se nombra ninguno' : '',
        o.fits === false ? 'puede que no quepa en la memoria libre ahora' : '',
        o.slowOnCpu ? 'unas 20 veces más lento en la CPU' : '',
        o.remote ? (o.consented ? 'envía la letra y los prompts a otra dirección' : 'necesita tu permiso en los ajustes de enrutado') : '',
      ]
        .filter(Boolean)
        .join(' · '),
    select: (n) => `Seleccionar la pieza ${n}`,
    needsLook: 'Hay que mirarla otra vez',
    faults: 'Fallos encontrados:',
    selectReview: (count) => `Seleccionar las ${count} que hay que mirar otra vez`,
    selectReviewTip: 'Marca las piezas que el servidor dice que hay que mirar otra vez.',
    selectAllTip: 'Marca todas las piezas.',
    selectNoneTip: 'Quita todas las marcas.',
    writeSelectedTip: 'El director escribe de nuevo exactamente las piezas marcadas, con el modelo elegido en «Quién escribe»; las demás se quedan como están.',
    selectAll: 'Seleccionar todas',
    selectNone: 'No seleccionar ninguna',
    writeSelected: (count) => `Escribir las seleccionadas (${count})`,
    selectedNone: 'Marca las piezas que quieres escribir de nuevo.',
    writerAuto: 'El que tiene asignado el asistente',
    writerProvider: 'Proveedor',
    writerModel: 'Modelo',
    piece: (n) => `Pieza ${n}`,
    image: 'Imagen',
    video: 'Movimiento',
    camera: 'Cámara',
    continuity: 'Continuidad con la pieza anterior',
    singerOn: 'El cantante sale en cámara',
    by: (who) => `Escrito por ${who}`,
    edit: 'Editar',
    save: 'Guardar la pieza',
    cancel: 'Cancelar',
    rewrite: 'Escribirla de nuevo',
    rewriteHint: 'Qué cambiar, con tus palabras (opcional, hasta 600 caracteres)',
    rewriteInstruction: 'Instrucción',
    rewriting: 'Escribiendo la pieza de nuevo…',
    rewriteKept: 'El modelo no pudo escribirla: la pieza conserva lo que tenía.',
    fallback: (count) => (count === 1 ? '1 pieza la escribió el texto de reserva, no el modelo.' : `${count} piezas las escribió el texto de reserva, no el modelo.`),
    review: (count) => (count === 1 ? '1 pieza tiene fallos que las comprobaciones encontraron y el modelo no corrigió.' : `${count} piezas tienen fallos que las comprobaciones encontraron y el modelo no corrigió.`),
    none: 'Aún sin prompts.',
  },
  project: {
    intro: 'Elige qué muestra cada pieza y cómo se mantienen los personajes, compruébalo y crea el proyecto.',
    needsChop: 'Corta la canción antes de crear su proyecto.',
    baseTitle: 'El proyecto con el que se hace',
    modelsTitle: 'Modelos y tiempo',
    modelsNote: 'Elige lo que hace los clips y lo que dibuja las imágenes. Cada uno dice lo que tarda en este equipo y lo que tardaría todo el proyecto con él; deja uno como está y decide el proyecto base o el servidor.',
    completedTitle: 'Completado por el servidor',
    completedNote: 'El proyecto base no decía esto y el servidor lo completó con estos valores. Para usar otros, elige otro motor o modelo de imagen arriba, o nombra el fichero en el bloque Avanzado: lo que escribe la base, el servidor lo respeta.',
    completedProblem: 'El proyecto base no pudo aceptar el cambio:',
    timeEstimate: (pictures, clips, scenes) => `Unos ${pictures} las ${scenes} imágenes y ${clips} los ${scenes} clips de este proyecto. Cambia un modelo arriba para ver lo que costaría.`,
    engineOption: (e, scenes) => `${e.name}${e.secondsFrom !== undefined ? ` · unos ${e.secondsFrom === e.secondsTo ? span(e.secondsFrom) : `${span(e.secondsFrom)} a ${span(e.secondsTo ?? e.secondsFrom)}`} por clip${scenes ? ` (${spanOf(e.secondsFrom, e.secondsTo ?? e.secondsFrom, scenes).replace(' to ', ' a ')} los ${scenes} clips)` : ''}` : ''}${e.audio ? ' · con sonido' : ''}${e.available ? (e.completed ? '' : ' · sus ficheros se escriben en Avanzado') : ' · no disponible'}`,
    engineInfo: (e, scenes) =>
      [
        e.secondsFrom !== undefined && scenes ? `Los ${scenes} clips de este proyecto tardan unos ${spanOf(e.secondsFrom, e.secondsTo ?? e.secondsFrom, scenes).replace(' to ', ' a ')}.` : '',
        e.secondsFrom !== undefined ? `Un clip de hasta ${e.clipSeconds} s tarda unos ${e.secondsFrom === e.secondsTo ? span(e.secondsFrom) : `${span(e.secondsFrom)} (borrador) a ${span(e.secondsTo ?? e.secondsFrom)} (la mejor calidad)`} en este equipo (la estimación del servidor).` : '',
        e.audio ? 'Hace su propio sonido.' : 'No hace sonido: la canción es el único sonido.',
        e.completed ? 'El servidor rellena sus ficheros de modelo salvo que los nombres en Avanzado.' : 'Nombra sus ficheros de modelo en el bloque Avanzado: el servidor no los rellena.',
      ]
        .filter(Boolean)
        .join(' '),
    advanced: 'Avanzado: el proyecto base (YAML)',
    advancedNote: 'Parte de la base de esta pantalla. Lo que escribas aquí manda sobre lo que el servidor completa.',
    yamlLabel: 'El proyecto con el que se hace (YAML)',
    yamlRequired: 'El proyecto base no puede estar vacío.',
    baseHint: 'Salida, modelos, resolución y motor de animación, como el YAML de un proyecto. Las escenas, la banda sonora y los subtítulos se sustituyen.',
    continuityTitle: 'Continuidad',
    continuityNeedsCast: 'Reparto, Continua e Imágenes clave necesitan el reparto aprobado.',
    continuityNoCast: 'El tratamiento no tiene personajes, así que las continuidades que conservan una cara están desactivadas: cada imagen se dibuja desde su prompt.',
    goToCast: 'Ir al reparto',
    continuityLook: 'Aspecto: cada imagen se dibuja desde su prompt',
    continuityCast: 'Reparto: los personajes conservan su cara',
    continuityContinuous: 'Continua: Reparto, y cada pieza sigue desde el último clip de la anterior',
    continuityKeyframes: 'Imágenes clave: Reparto, y cada clip termina en la primera imagen del siguiente',
    keyframesNote: 'Cada clip tiene su propia primera imagen (el personaje redibujado) y termina en la primera imagen del siguiente clip de la sección, así que el personaje sigue siendo el mismo hombre y con la misma chaqueta a lo largo de la sección. No da un plano sin cortes: el corte pasa del empalme al interior del clip, porque donde las dos imágenes de un clip se diferencian el vídeo salta o se funde de una a otra a mitad del clip. Además hay menos movimiento y el lugar cambia de un clip a otro. Pide una imagen del modelo de edición por clip (15 para 15 clips, frente a 4 con Continua), así que tarda más en dibujarse. En un plano con dos personajes Kontext y Qwen redibujan solo el primero; Ideogram 4.6 los redibuja a todos.',
    closedBy: (scene) => `Su primera imagen cierra ${scene}`,
    endsOnPiece: (scene) => `Termina en ${scene}`,
    continuousNote: 'Dentro de una sección, cada pieza continúa desde el último clip de la anterior, conservando el lugar y el movimiento mientras dura la cadena, hasta que tiene los clips indicados abajo (4 por defecto); la pieza siguiente vuelve a empezar desde su propia imagen y el servidor lo avisa, y los cortes caen en esos reinicios. Una pieza encadenada tarda más, porque sus clips no pueden hacerse a la vez que los de la anterior. Cada clip que continúa desde otro recibe además una imagen más del modelo de edición: su primer fotograma se redibuja con suavidad con la referencia del personaje, lo que en la medición del servidor hizo el proyecto un 12 % más lento y la cara más parecida a la referencia. El refresco frena la deriva pero no la detiene, así que la cadena sigue empezando de nuevo en los clips indicados abajo.',
    retouchEngineNote: (engine, continuity) => {
      const chained = continuity === 'continuous';
      if (engine === 'ideogram') return `Ideogram 4.6 redibuja a todos los miembros del reparto que muestra un plano, mirando sus imágenes a la vez, y es el que mejor conserva la cara, el pelo y la ropa (unos 17 s por imagen). Su licencia no permite uso comercial.${chained ? ' Con Continua no refresca el primer fotograma de los clips encadenados, y el servidor lo avisa.' : ''}`;
      if (engine === 'kontext') return `Kontext o Qwen redibujan una sola imagen: en un plano con varios miembros solo se redibuja el primero, y el servidor avisa de quién se quedó fuera.${chained ? ' Son los únicos que refrescan el primer fotograma de los clips encadenados.' : ''}`;
      return `El servidor toma Ideogram 4.6 cuando está listo (instalado, su programa compilado, cabe en la máquina y su licencia no comercial aceptada) y, si no, el mejor de Kontext y Qwen.${chained ? ' Con Continua se queda con Kontext o Qwen, porque solo ellos refrescan los fotogramas encadenados.' : ''}`;
    },
    chain: (clips) => (clips === 1 ? 'Cadena de 1 clip' : `Cadena de ${clips} clips`),
    writersNote: 'Las piezas sin prompts las escribe el director al crear el proyecto, y puede tardar un minuto. Deja proveedor y modelo vacíos para usar el configurado.',
    piecesTitle: 'Qué muestra cada pieza',
    piece: (n) => `Pieza ${n}`,
    seconds: (s) => s,
    outroNote: 'El final en silencio: negro, sin letra.',
    pictureNote: 'Una imagen mantiene un fotograma fijo 4 segundos como máximo.',
    motionNote: 'Una pieza de movimiento ya muestra sus versos en la tipografía: su letra empieza en ninguna.',
    clipAudioNote: 'Por defecto el sonido del clip se descarta y la canción es el único sonido.',
    castShows: (name) => `Muestra a ${name}`,
    continues: (scene) => `Sigue desde ${scene}`,
    scenes: (count) => (count === 1 ? '1 escena' : `${count} escenas`),
    shots: 'Clips',
    shot: (scene, start, end) => `${scene}: de ${start} a ${end}`,
    singerMark: 'cantante en cámara',
    warnings: 'El servidor avisa',
    checking: 'Comprobando el proyecto…',
    checkFailed: 'El proyecto no se puede crear así:',
    checkStopped: 'Dejaste de esperar la comprobación. Cambia cualquier cosa del proyecto para comprobarlo otra vez.',
    ready: 'El proyecto se puede crear.',
    make: 'Crear el proyecto',
    making: 'Creando el proyecto…',
    made: (id) => `El proyecto ${id} está creado.`,
    idHint: 'El nombre del proyecto nuevo: letras, números y guiones.',
    goToRender: 'Ir al render',
    imageModelAuto: 'Automático (el de la base, o el mejor instalado que quepa)',
    imageModelOption: (m, scenes) => `${m.name}${m.fits ? '' : ` — no cabe: ${m.reason ?? 'en este equipo'}`}${m.secondsPerPicture !== undefined ? ` · ${m.secondsPerPicture} s por imagen${scenes ? ` (unos ${span(m.secondsPerPicture * scenes)} las ${scenes} imágenes)` : ''}` : ''}${m.steps !== undefined ? ` · ${m.steps} pasos` : ''}${m.isDefault ? ' · por defecto' : ''}`,
    imageModelInfo: (m, scenes) =>
      [
        m.description,
        m.secondsPerPicture !== undefined && scenes ? `Las ${scenes} imágenes de este proyecto tardan unos ${span(m.secondsPerPicture * scenes)} con él.` : '',
        m.steps !== undefined ? `Dibuja con ${m.steps} pasos.` : '',
        m.secondsPerPicture !== undefined ? `Una imagen tarda unos ${m.secondsPerPicture} s a la resolución del vídeo (${m.measured ? 'medido con este modelo' : 'una regla general, no medido'}).` : '',
        m.vramMb !== undefined ? `Necesita ${(m.vramMb / 1024).toFixed(1)} GB de memoria de vídeo${m.minRamGb !== undefined ? ` y ${m.minRamGb} GB de RAM` : ''}.` : '',
        !m.fits ? `No cabe en este equipo${m.reason ? `: ${m.reason}` : ''}.` : '',
        m.license ? `Licencia: ${m.license}${m.commercial === 'yes' ? ' (uso comercial permitido)' : m.commercial === 'no' ? ' (no para uso comercial)' : m.commercial === 'conditions' ? ' (uso comercial con condiciones)' : ''}.` : '',
        m.commercialNote,
        m.noAdult ? 'No dibuja contenido adulto.' : '',
      ]
        .filter(Boolean)
        .join(' '),
    deleteProject: 'Borrar este proyecto',
    deleteNoun: 'proyecto',
    lostScenes: 'sus escenas y sus prompts',
    lostMade: 'cada vídeo, imagen y clip que hizo, y su caché',
    keptSong: 'la canción, su corte, el tratamiento, el reparto y los prompts',
  },
  render: {
    intro: 'Mira las escenas del proyecto, estima el tiempo, lánzalo y pon sus clips en una pieza de la canción.',
    open: 'Abrir el proyecto',
    needsProject: 'Indica el proyecto a renderizar: el que hiciste, o cualquiera hecho con esta canción.',
    soundNote: 'El sonido del vídeo es la canción tal cual: no hay fundido, volumen ni mezcla que elegir.',
    scenesTitle: 'Escenas',
    sceneKids: (count) => (count === 1 ? 'continúa 1 escena' : `continúan ${count} escenas`),
    openAll: 'Abrir todas las cadenas',
    closeAll: 'Cerrar todas las cadenas',
    scenesNone: 'El proyecto no tiene escenas.',
    goesOn: (scene) => `Continúa desde ${scene}`,
    redrawn: (picture) => `Redibujada desde ${picture}`,
    noPicture: 'No tiene imagen propia: empieza donde acaba la otra escena.',
    editPrompt: 'Editar el prompt',
    savePrompt: 'Guardar',
    retouchRefsTitle: 'También en esta imagen (hasta tres más)',
    retouchRefsNote: 'Ideogram 4.6 mira todas las imágenes a la vez. Nombra en el prompt a cada persona por la posición de su imagen y por algo visible: «la chica del vestido azul de la primera imagen y el hombre de la camisa oscura de la segunda imagen». Un prompt sin más junta a dos personas en una.',
    retouchRefsFull: 'Tres imágenes es lo máximo que admite además de la primera.',
    cancel: 'Cancelar',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    remove: 'Borrar',
    sceneNoun: 'escena',
    losesStart: (scenes) => `${scenes} continúan desde esta escena y perderían su inicio.`,
    losesEnd: (scenes) => `${scenes} terminan en la primera imagen de esta escena y se quedarían sin final.`,
    endsOn: (scene) => `Termina en ${scene}`,
    confirmAnyway: 'Hacerlo igualmente',
    keep: 'Dejarlo como está',
    saved: 'Guardado.',
    estimateTitle: 'Tiempo',
    gpuLabel: 'Tarjetas gráficas',
    gpuAuto: 'Automático (el servidor elige la que tiene más memoria libre)',
    gpuAll: (count) => `Las ${count} tarjetas`,
    gpuOption: (g) => `${g.name} · ${(g.totalVramMb / 1024).toFixed(0)} GB (${(g.freeVramMb / 1024).toFixed(1)} GB libres)${g.speedFactor !== undefined ? ` · tiempo ×${g.speedFactor}` : ''}`,
    gpuHint: 'Con varias tarjetas el servidor reparte el trabajo entre ellas. El reparto de abajo dice lo que haría y por qué.',
    gpuPlan: {
      label: 'Reparto de tarjetas',
      auto: 'Automático (decide el servidor)',
      scene: 'Escenas completas en cada tarjeta',
      phase: 'Imágenes y vídeos por separado',
      single: 'Una sola tarjeta',
      help: 'Lo normal es dejarlo en automático. Escenas completas da a cada tarjeta escenas enteras; imágenes y vídeos por separado hace que unas tarjetas animen mientras las otras dibujan; una sola tarjeta usa solo la más rápida.',
      title: 'Lo que haría el servidor',
      would: 'Una ejecución lanzada ahora tendría esto:',
      mode: { single: 'Una tarjeta', scene: 'Escenas completas en cada tarjeta', phase: 'Imágenes y vídeos por separado', none: 'Nada que repartir' },
      animates: 'Anima los vídeos',
      draws: 'Dibuja las imágenes',
      takes: 'Toma escenas completas',
      leftOut: 'Fuera del reparto',
      busy: 'La tiene otra ejecución',
      overridden: 'Has elegido tarjetas a mano: esas son las que usará la ejecución, diga lo que diga este reparto.',
      refresh: 'Volver a leerlo',
      memory: (free, total) => `${free} GB libres de ${total} GB`,
      time: (factor) => `tarda ×${factor} el tiempo de la tarjeta de referencia`,
      card: (index) => `Tarjeta ${index}`,
    },
    freeAssistant: 'Liberar el asistente',
    freeAssistantTip: 'Pide al asistente (Ollama) que suelte los modelos que mantiene cargados: ocupan RAM y memoria de vídeo que la ejecución necesita.',
    assistantFreed: (names) => `Liberado: ${names}.`,
    assistantNothing: 'El asistente no tenía nada cargado.',
    openRun: 'Abrir la ejecución',
    lyrics: {
      title: 'Letra en el vídeo',
      note: 'Pon, cambia o quita la letra de un videoclip que ya existe. Sus escenas y sus clips no se vuelven a hacer.',
      step1: '1. Elige cómo se ve la letra: en subtítulos o en karaoke.',
      step2: '2. Pulsa «Aplicar la letra». Si aún no se han oído las palabras de la canción, se oyen primero (cerca de un minuto: espera).',
      step3: '3. Pulsa «Lanzar el proyecto». Solo dibuja la letra sobre los clips ya hechos.',
      advanced: 'Avanzado: de dónde salen las palabras, un modo distinto para una pieza, oír las palabras',
      launchNow: 'Lanzar el proyecto ahora',
      warningsIntro: 'El servidor dice (una pieza cuyas líneas el modelo no cantó como están escritas muestra su letra en subtítulo, no en karaoke):',
      nowHas: 'Ahora: este proyecto tiene letra. Lánzalo para dibujarla. Para cambiarla, elige otro modo y aplica; con «Sin letra» se la quitas.',
      nowNone: 'Ahora: este proyecto no tiene letra. Elige Subtítulos o Karaoke y aplica.',
      takeAway: 'Quitar la letra',
      hear: 'Oír las palabras de la canción',
      hearTip: 'El servidor escucha la canción y escribe sus palabras (cerca de un minuto). No vuelve a cortar la canción: el vídeo conserva sus piezas.',
      heard: 'Se oyeron las palabras. Ahora aplica la letra.',
      from: 'De dónde salen las palabras',
      fromProject: 'Las piezas del proyecto y las palabras oídas en la canción',
      fromChop: 'Las líneas del corte de la canción (debe tener las piezas del proyecto)',
      mode: 'Lo que muestran las piezas',
      none: 'Sin letra',
      subtitle: 'Subtítulos (la letra aparece por líneas)',
      karaoke: 'Karaoke (las palabras se iluminan al cantarlas)',
      perPiece: 'Una pieza que deba ser distinta',
      asRest: 'Como las demás',
      apply: 'Aplicar la letra',
      done: 'Hecho. La letra está en el proyecto; no está en el vídeo hasta que lo lances.',
      removed: 'Hecho: ninguna pieza muestra letra, el proyecto ya no tiene subtítulos.',
      noWords: 'Puede que las palabras de esta canción aún no se hayan oído. Si es así, al pulsar «Aplicar la letra» se oyen primero (cerca de un minuto).',
      nothingShown: 'El servidor no dibujó ninguna palabra: ninguna pieza de este corte tiene líneas. Oye antes las palabras de la canción.',
      noChop: 'Esta canción no tiene corte ahora (se empezó de cero), y la letra se calcula a partir de él. Corta la canción otra vez con los mismos ajustes; si las piezas no son las mismas, hay que rehacer el vídeo.',
    },
    estimate: 'Estimar el tiempo',
    estimateOf: (time, source) => `Unos ${time}, estimado con ${source === 'history' ? 'el historial de esta máquina' : source === 'table' ? 'la tabla del servidor' : 'el historial y la tabla'}.`,
    estimateCached: (phases) => (phases === 1 ? '1 fase ya está en la caché y no suma.' : `${phases} fases ya están en la caché y no suman.`),
    launch: {
      title: 'Antes de lanzar',
      intro: 'Esto es lo que va a hacer el lanzamiento.',
      run: 'Lanzar',
      cancel: 'Cancelar',
      madeTitle: 'Qué hace',
      howTitle: 'Cómo',
      whereTitle: 'Dónde',
      timeTitle: 'Cuánto tarda',
      checkTitle: '¿Está todo bien?',
      scenes: (c) => `${c.total} escenas: ${c.own} dibujadas desde su prompt, ${c.continuing} que siguen de otra, ${c.redrawn} que redibujan a un personaje${c.animated ? `; ${c.animated} animadas` : ''}.`,
      imageModel: (name) => `Imágenes dibujadas con ${name}.`,
      animation: (engine) => `Animadas con ${engine}.`,
      retouch: (name) => `Personajes redibujados con ${name}.`,
      continuity: (word, read) => (read ? `Continuidad, según se ve en las escenas: ${word}.` : `Continuidad: ${word}.`),
      continuityWord: { look: 'Aspecto', cast: 'Reparto', continuous: 'Continua', keyframes: 'Imágenes clave', 'cast-pictures': 'con imágenes del reparto' },
      lyricsIn: 'La letra va en el vídeo.',
      lyricsOut: 'El vídeo no lleva letra.',
      handPicked: (cards) => `Tarjetas elegidas por ti: ${cards}.`,
      allCards: 'todas',
      sharing: (mode, animates) => (animates ? `Reparto: ${mode}; anima ${animates}.` : `Reparto: ${mode}.`),
      busyCards: (names) => `Ocupadas por otro lanzamiento: ${names}.`,
      calculating: 'Calculando el tiempo…',
      noEstimate: 'Sin estimación: el lanzamiento puede empezar igualmente.',
      nothing: 'Nada que revisar.',
      goTo: 'Ir a ello',
      check: {
        doubtful: (n, first) => (n === 1 ? `La pieza ${first} del Corte tiene palabras dudosas.` : `${n} piezas del Corte tienen palabras dudosas (la primera es la ${first}).`),
        review: (n, first) => (n === 1 ? `La pieza ${first} pide una mirada en Prompts.` : `${n} piezas piden una mirada en Prompts (la primera es la ${first}).`),
        fallback: (n, first) => (n === 1 ? `La pieza ${first} la escribió el respaldo.` : `${n} piezas las escribió el respaldo (la primera es la ${first}).`),
        treatment: 'El tratamiento no está aprobado.',
        cast: 'El reparto no está aprobado y la continuidad lo necesita.',
        sharing: (message) => `Reparto de tarjetas: ${message}`,
        estimate: (message) => `El servidor rechazó la estimación: ${message}`,
      },
    },
    run: 'Lanzar el proyecto',
    running: 'En marcha…',
    queued: 'Esperando su turno…',
    sceneProgress: (scene, phase, done) => `${scene}: ${phase}${done ? ' ✓' : '…'}`,
    runEnded: (state, error) => `La ejecución terminó: ${state}.${error ? ` ${error}` : ''}`,
    video: 'El vídeo',
    download: 'Descargar el vídeo',
    clipsTitle: 'Clips en una pieza',
    piece: 'Pieza de la canción',
    noPieces: 'Todavía no hay ninguna pieza de Motion Edit hecha con esta canción: haz una y vuelve.',
    replace: 'Vaciar antes los demás elementos de la pista',
    useClips: 'Usar estos clips en esta pieza',
    clipsUsed: 'Los clips están en la pista de vídeo de la pieza.',
    openPiece: 'Abrir la pieza',
    cacheTitle: 'Caché',
    cacheSize: (bytes) => `La caché del proyecto ocupa ${bytes}.`,
    cacheUnknown: 'La caché del proyecto aún no se ha medido.',
    free: 'Liberar la caché',
    freeUnused: 'Liberar solo lo que ya no se usa',
    freeAll: 'Liberar la caché de todos los proyectos',
    confirmFree: (what) => (what === 'every' ? 'Esto vacía la caché de todos los proyectos; las próximas ejecuciones rehacen sus escenas.' : what === 'all' ? 'Esto vacía toda la caché del proyecto; la próxima ejecución rehace sus escenas.' : 'Esto vacía lo que la definición actual del proyecto ya no usa.'),
    confirmYes: 'Liberar',
    freed: (bytes, left) => `${bytes} liberados; quedan ${left}.`,
    freedAll: (count, bytes) => `${bytes} liberados de ${count === 1 ? '1 proyecto' : `${count} proyectos`}.`,
    skipped: (projects) => `Se han dejado quietos porque tienen una ejecución: ${projects}.`,
    hasRun: 'El proyecto tiene una ejecución.',
  },
};

export const textsFor = (lang: Lang): Texts => (lang === 'es' ? es : en);
