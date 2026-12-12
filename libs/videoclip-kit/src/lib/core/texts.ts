import type { Lang } from './language';

/** The steps of the flow, in the order the person walks them. */
export const STEPS = ['chop', 'treatment', 'cast', 'prompts', 'project', 'render'] as const;
export type StepId = (typeof STEPS)[number];

/** What a step waits for, said when the person opens it too early. */
export type Need = 'chop' | 'treatment' | 'approved' | 'cast';

/** Every text the screens show, in each language. Add a key here and TypeScript asks for both languages. */
export interface Texts {
  title: string;
  /** The song the page is about: its project, track and version. */
  song: (project: string, track: string, variant: number) => string;
  steps: Record<StepId, string>;
  stepsLabel: string;
  /** Said under a step that cannot be done yet. */
  needs: Record<Need, string>;
  stepState: { done: string; todo: string; waiting: string; optional: string };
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
    addMember: string;
    removeMember: string;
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
  };
  prompts: {
    intro: string;
    needsApproved: string;
    writeAll: string;
    writeMissing: string;
    writing: string;
    writer: string;
    writerHint: string;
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
    continuityTitle: string;
    continuityNeedsCast: string;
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
    ready: string;
    make: string;
    making: string;
    made: (id: string) => string;
    idHint: string;
    goToRender: string;
  };
  render: {
    intro: string;
    open: string;
    needsProject: string;
    soundNote: string;
    scenesTitle: string;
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
    losesStart: (scenes: string) => string;
    losesEnd: (scenes: string) => string;
    endsOn: (scene: string) => string;
    confirmAnyway: string;
    keep: string;
    saved: string;
    estimateTitle: string;
    estimate: string;
    estimateOf: (time: string, source: 'history' | 'table' | 'mixed') => string;
    estimateCached: (phases: number) => string;
    run: string;
    running: string;
    queued: string;
    sceneProgress: (scene: string, phase: string, done: boolean) => string;
    runEnded: (state: string, error: string) => string;
    video: string;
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
  stepsLabel: 'Steps of the videoclip',
  needs: { chop: 'Chop the song first.', treatment: 'Write the treatment first.', approved: 'Approve the treatment first.', cast: 'Approve the cast first.' },
  stepState: { done: 'done', todo: 'to do', waiting: 'waiting', optional: 'optional' },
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
    addMember: 'Add a character',
    removeMember: 'Remove',
    memberName: 'Name',
    memberDescription: 'Description',
    memberSinger: 'Is the singer',
  },
  cast: {
    intro: 'Each character needs a picture so that it keeps its face in every shot. Draw one or use your own, then approve them all.',
    optional: 'Only needed for the continuity Cast or Continuous.',
    needsTreatment: 'Write the treatment first: it names the characters.',
    noMembers: 'The treatment has no characters.',
    draw: 'Draw',
    drawAgain: 'Draw another',
    drawing: 'Drawing… it can take up to a minute.',
    drawNote: 'Each time it draws a different picture.',
    upload: 'Use my picture',
    noPicture: 'No picture yet',
    pictureOf: (name) => `Picture of ${name}`,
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
  },
  prompts: {
    intro: 'The director writes, for each piece, the picture, the movement and the camera. You can edit any of them or ask for one again.',
    needsApproved: 'Approve the treatment before the prompts are written.',
    writeAll: 'Write the prompts of every piece',
    writeMissing: 'Write only the pieces that have none',
    writing: 'The director is writing…',
    writer: 'Who writes',
    writerHint: 'Leave provider and model empty to use the one the assistant is routed to.',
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
    baseHint: 'Output, models, resolution and animation engine, as the YAML of a project. The scenes, the soundtrack and the subtitles are replaced.',
    continuityTitle: 'Continuity',
    continuityNeedsCast: 'Cast, Continuous and Key frames need the cast approved.',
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
    ready: 'The project can be made.',
    make: 'Make the project',
    making: 'Making the project…',
    made: (id) => `The project ${id} was made.`,
    idHint: 'The name of the new project: letters, numbers and dashes.',
    goToRender: 'Go to render',
  },
  render: {
    intro: 'Look at the scenes of the project, estimate it, run it and put its clips in a piece of the song.',
    open: 'Open the project',
    needsProject: 'Name the project to render: the one you made, or any made from this song.',
    soundNote: 'The sound of the video is the song as it is: it has no fade, loudness or mixing choice.',
    scenesTitle: 'Scenes',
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
    losesStart: (scenes) => `${scenes} go on from this scene and would lose their start.`,
    losesEnd: (scenes) => `${scenes} end on the first picture of this scene and would end on nothing.`,
    endsOn: (scene) => `Ends on ${scene}`,
    confirmAnyway: 'Do it anyway',
    keep: 'Keep it as it is',
    saved: 'Saved.',
    estimateTitle: 'Time',
    estimate: 'Estimate the time',
    estimateOf: (time, source) => `About ${time}, estimated from ${source === 'history' ? "this machine's history" : source === 'table' ? "the server's table" : 'the history and the table'}.`,
    estimateCached: (phases) => (phases === 1 ? '1 phase is already in the cache and adds nothing.' : `${phases} phases are already in the cache and add nothing.`),
    run: 'Run the project',
    running: 'Running…',
    queued: 'Waiting its turn…',
    sceneProgress: (scene, phase, done) => `${scene}: ${phase}${done ? ' ✓' : '…'}`,
    runEnded: (state, error) => `The run ${state}.${error ? ` ${error}` : ''}`,
    video: 'The video',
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
  stepsLabel: 'Pasos del videoclip',
  needs: { chop: 'Corta primero la canción.', treatment: 'Escribe primero el tratamiento.', approved: 'Aprueba primero el tratamiento.', cast: 'Aprueba primero el reparto.' },
  stepState: { done: 'hecho', todo: 'por hacer', waiting: 'en espera', optional: 'opcional' },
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
    addMember: 'Añadir un personaje',
    removeMember: 'Quitar',
    memberName: 'Nombre',
    memberDescription: 'Descripción',
    memberSinger: 'Es el cantante',
  },
  cast: {
    intro: 'Cada personaje necesita una imagen para conservar su cara en todos los planos. Dibuja una o usa la tuya y luego apruébalas todas.',
    optional: 'Solo hace falta para la continuidad Reparto o Continua.',
    needsTreatment: 'Escribe primero el tratamiento: él nombra a los personajes.',
    noMembers: 'El tratamiento no tiene personajes.',
    draw: 'Dibujar',
    drawAgain: 'Dibujar otra',
    drawing: 'Dibujando… puede tardar hasta un minuto.',
    drawNote: 'Cada vez dibuja una imagen distinta.',
    upload: 'Usar mi imagen',
    noPicture: 'Aún sin imagen',
    pictureOf: (name) => `Imagen de ${name}`,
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
  },
  prompts: {
    intro: 'El director escribe, para cada pieza, la imagen, el movimiento y la cámara. Puedes editar cualquiera o pedir que la escriba de nuevo.',
    needsApproved: 'Aprueba el tratamiento antes de que se escriban los prompts.',
    writeAll: 'Escribir los prompts de todas las piezas',
    writeMissing: 'Escribir solo las piezas que no tienen',
    writing: 'El director está escribiendo…',
    writer: 'Quién escribe',
    writerHint: 'Deja proveedor y modelo vacíos para usar el modelo al que está dirigido el asistente.',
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
    baseHint: 'Salida, modelos, resolución y motor de animación, como el YAML de un proyecto. Las escenas, la banda sonora y los subtítulos se sustituyen.',
    continuityTitle: 'Continuidad',
    continuityNeedsCast: 'Reparto, Continua e Imágenes clave necesitan el reparto aprobado.',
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
    ready: 'El proyecto se puede crear.',
    make: 'Crear el proyecto',
    making: 'Creando el proyecto…',
    made: (id) => `El proyecto ${id} está creado.`,
    idHint: 'El nombre del proyecto nuevo: letras, números y guiones.',
    goToRender: 'Ir al render',
  },
  render: {
    intro: 'Mira las escenas del proyecto, estima el tiempo, lánzalo y pon sus clips en una pieza de la canción.',
    open: 'Abrir el proyecto',
    needsProject: 'Indica el proyecto a renderizar: el que hiciste, o cualquiera hecho con esta canción.',
    soundNote: 'El sonido del vídeo es la canción tal cual: no hay fundido, volumen ni mezcla que elegir.',
    scenesTitle: 'Escenas',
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
    losesStart: (scenes) => `${scenes} continúan desde esta escena y perderían su inicio.`,
    losesEnd: (scenes) => `${scenes} terminan en la primera imagen de esta escena y se quedarían sin final.`,
    endsOn: (scene) => `Termina en ${scene}`,
    confirmAnyway: 'Hacerlo igualmente',
    keep: 'Dejarlo como está',
    saved: 'Guardado.',
    estimateTitle: 'Tiempo',
    estimate: 'Estimar el tiempo',
    estimateOf: (time, source) => `Unos ${time}, estimado con ${source === 'history' ? 'el historial de esta máquina' : source === 'table' ? 'la tabla del servidor' : 'el historial y la tabla'}.`,
    estimateCached: (phases) => (phases === 1 ? '1 fase ya está en la caché y no suma.' : `${phases} fases ya están en la caché y no suman.`),
    run: 'Lanzar el proyecto',
    running: 'En marcha…',
    queued: 'Esperando su turno…',
    sceneProgress: (scene, phase, done) => `${scene}: ${phase}${done ? ' ✓' : '…'}`,
    runEnded: (state, error) => `La ejecución terminó: ${state}.${error ? ` ${error}` : ''}`,
    video: 'El vídeo',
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
