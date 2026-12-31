export type ConnectionLang = 'es' | 'en';

/** Every text of the connection dialog and button, in each language. Add a key and TypeScript asks for both. */
export interface ConnectionTexts {
  button: { label: string; thisServer: string };
  dialog: {
    title: string;
    server: string;
    serverHint: string;
    token: string;
    tokenHint: string;
    remember: string;
    test: string;
    cancel: string;
    save: string;
  };
  probe: { testing: string; ok: string; unauthorized: string; unreachable: string };
  /** What takes the place of a video or a picture that cannot be read. */
  media: { video: string; image: string };
  /** A refusal by age. `named` takes the file in `{file}`. */
  age: { named: string; unnamed: string; unnamedVideo: string; unnamedEither: string; another: string; anotherVideo: string; anotherEither: string; install: string; deleted: string; link: string; unchecked: string; uncheckedUnnamed: string; installDetector: string; detectorLink: string };
  /** The words of a run's state. */
  runState: Record<'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted', string>;
  /** What goes in front of the server's own sentence, when there is no code to say it from: what failed, then `detail`. */
  failure: { run: string; warning: string; generation: string; analysis: string; movement: string; request: string; detail: string };
  /** The server's error codes said here. Those with figures take them as `{needed}`, `{free}` and `{file}`. */
  codes: {
    memory: string;
    memoryFigures: string;
    max_length: string;
    not_installed: string;
    no_card: string;
    vision_unavailable: string;
    server_stopped: string;
    cancelled: string;
    result_gone: string;
    disk_full: string;
    /** Warnings of a run: each takes its figures by their names. */
    low_memory: string;
    lipsync_skipped: string;
    lipsync_frames_without_face: string;
    cover_skipped: string;
    loudness_not_evened: string;
    clip_without_sound: string;
    overlay_outside_scene: string;
    file_unreadable: string;
    fileUnnamed: string;
    photoUnnamed: string;
    videoUnnamed: string;
    picture_unreadable: string;
    video_unreadable: string;
  };
  /** The warnings about how the cards share a run and about the song of a scene. `why` is by the reason of the plan; `pastSong` takes `{start}` and `{song}` in seconds. */
  plan: { why: Record<string, string>; remark: string; pastSong: string; songUnread: string };
  /** What is missing or cannot be used, said with its name. `engine` takes `{engine}` and, in `{why}`, one of `why`. */
  lack: {
    program: string;
    model: string;
    service: string;
    voice: string;
    other: string;
    command: string;
    engine: string;
    engineUnsaid: string;
    why: Readonly<Record<string, string>>;
  };
}

const es: ConnectionTexts = {
  button: { label: 'Conexión', thisServer: 'este servidor' },
  dialog: {
    title: 'Conexión con el servidor',
    server: 'Dirección del servidor',
    serverHint: 'Vacío = el servidor que sirve esta página.',
    token: 'Token de acceso',
    tokenHint: 'El valor de --token / VERITMO_TOKEN del servidor.',
    remember: 'Recordar en este navegador',
    test: 'Probar conexión',
    cancel: 'Cancelar',
    save: 'Guardar conexión',
  },
  probe: {
    testing: 'Probando…',
    ok: 'Conexión correcta.',
    unauthorized: 'El servidor responde, pero el token falta o es incorrecto.',
    unreachable: 'No se puede conectar. Revisa la dirección, el --addr del servidor y que tu origen esté en su --cors-origin.',
  },
  media: { video: 'No se pudo cargar el vídeo.', image: 'No se pudo cargar la imagen.' },
  age: {
    named: 'No se ha generado nada a partir de «{file}»: no se puede confirmar que sea adulta la persona que sale.',
    unnamed: 'No se ha generado nada a partir de la foto que mandaste: no se puede confirmar que sea adulta la persona que sale.',
    unnamedVideo: 'No se ha generado nada a partir del vídeo que mandaste: no se puede confirmar que sea adulta la persona que sale.',
    unnamedEither: 'No se ha generado nada: no se puede confirmar que sea adulta la persona de la foto o del vídeo que mandaste.',
    another: 'Usa otra foto.',
    anotherVideo: 'Usa otro vídeo.',
    anotherEither: 'Usa otra foto u otro vídeo.',
    install: 'Falta el modelo que comprueba la edad: instálalo y vuelve a intentarlo.',
    deleted: 'El archivo se ha borrado.',
    link: 'Ir al modelo de edad en Ajustes',
    unchecked: 'No se ha generado nada a partir de «{file}»: ahora mismo no se puede comprobar si sale alguien.',
    uncheckedUnnamed: 'No se ha generado nada a partir de lo que mandaste: ahora mismo no se puede comprobar si sale alguien.',
    installDetector: 'Faltan las dos cosas que lo comprueban. En el equipo del servidor, instala con «veritmo setup» la función «Comprobar la edad de lo que subes: detector de personas», e instala también el modelo de edad: el detector solo no basta, porque muchas fotos sin nadie (sobre todo paisajes) siguen necesitando el modelo.',
    detectorLink: 'Ir a la instalación en Entorno',
  },
  runState: { queued: 'en cola', running: 'en marcha', succeeded: 'terminada', failed: 'fallida', cancelled: 'cancelada', interrupted: 'interrumpida' },
  failure: {
    run: 'La ejecución ha fallado.',
    warning: 'La ejecución ha dado avisos.',
    generation: 'La generación ha fallado.',
    analysis: 'El análisis ha fallado.',
    movement: 'No se ha podido escribir el movimiento.',
    request: 'El servidor no ha aceptado la petición.',
    detail: 'Detalle del servidor:',
  },
  codes: {
    memory: 'No cabe en la memoria de vídeo que está libre ahora.',
    memoryFigures: 'No cabe en la memoria de vídeo: necesita {needed} libres y ahora hay {free}.',
    max_length: 'Es más largo de lo que hace la tarjeta.',
    not_installed: 'Falta instalar un programa o un modelo que necesita.',
    no_card: 'Ninguna tarjeta de este equipo puede hacerlo.',
    vision_unavailable: 'El servicio de visión no está disponible.',
    server_stopped: 'El servidor se paró mientras se hacía.',
    cancelled: 'Se canceló.',
    result_gone: 'El resultado ya no está en el servidor.',
    disk_full: 'El disco del servidor está lleno: libera espacio y vuelve a intentarlo.',
    low_memory: 'Queda poca memoria de vídeo libre en la tarjeta {gpu}.',
    lipsync_skipped: 'No se han sincronizado los labios.',
    lipsync_frames_without_face: 'En {frames} de {of} fotogramas no se ha encontrado la cara.',
    cover_skipped: 'No se ha hecho la portada.',
    loudness_not_evened: 'No se ha igualado el volumen.',
    clip_without_sound: 'El clip {clip} no tiene sonido.',
    overlay_outside_scene: 'Un rótulo empieza en el segundo {start_seconds} y la escena dura {scene_seconds} s: no se verá.',
    file_unreadable: 'No se puede leer «{file}», así que no se usa.',
    fileUnnamed: 'No se puede leer el archivo que mandaste, así que no se usa.',
    photoUnnamed: 'No se puede leer la foto que mandaste, así que no se usa.',
    videoUnnamed: 'No se puede leer el vídeo que mandaste, así que no se usa.',
    picture_unreadable: 'La foto no se puede leer.',
    video_unreadable: 'El vídeo no se puede leer.',
  },
  plan: {
    why: {
      cards_unreadable: 'No se han podido leer las tarjetas: no se fija ninguna.',
      one_card: 'Hay una sola tarjeta.',
      asked_single: 'Como se pidió, trabaja solo la tarjeta más rápida.',
      asked_scene: 'Como se pidió, cada tarjeta hace escenas completas.',
      work_not_split: 'El trabajo no se puede separar en imágenes y vídeos: cada tarjeta hace escenas completas.',
      no_video: 'Ninguna escena hace vídeo: todas las tarjetas que pueden hacen imágenes.',
      all_take_video: 'Todas las tarjetas admiten el modelo de vídeo: cada una hace escenas completas.',
      video_fits_no_card: 'Ninguna tarjeta admite el modelo de vídeo tal cual: lo ejecuta la que más memoria tiene.',
      split_by_phase: 'Las tarjetas se reparten el trabajo: unas hacen los vídeos y otras solo las imágenes.',
      no_card_known: 'No se sabe de ninguna tarjeta que admita el trabajo: lo hace la que más memoria tiene.',
      only_card: 'Solo una tarjeta admite el trabajo.',
    },
    remark: 'Un aviso sobre el reparto entre las tarjetas.',
    pastSong: 'Una escena empieza en el segundo {start} y la canción dura {song} s: se queda con un tempo fijo.',
    songUnread: 'No se puede leer la canción: la escena se queda con un tempo fijo.',
  },
  lack: {
    program: 'Falta instalar el programa «{name}».',
    model: 'Falta instalar el modelo «{name}».',
    service: 'Falta instalar el servicio «{name}».',
    voice: 'Falta instalar la voz «{name}».',
    other: 'Falta instalar «{name}».',
    command: 'En el equipo del servidor se instala con: {command}',
    engine: '«{engine}» no se puede usar: {why}.',
    engineUnsaid: '«{engine}» no se puede usar ahora.',
    why: {
      not_running: 'su servicio está parado',
      not_built: 'no está instalado',
      no_service: 'su servicio no está instalado',
      no_weights: 'faltan sus modelos',
      no_gpu: 'no hay ninguna tarjeta gráfica que lo pueda usar',
      key_missing: 'no hay ninguna clave de acceso guardada',
      key_rejected: 'la clave de acceso no vale',
      licence_not_accepted: 'su licencia no se ha aceptado con la cuenta de la clave guardada',
      unreachable: 'no responde',
      no_consent: 'falta aceptar en Ajustes lo que se le envía',
    },
  },
};

const en: ConnectionTexts = {
  button: { label: 'Connection', thisServer: 'this server' },
  dialog: {
    title: 'Server connection',
    server: 'Server address',
    serverHint: 'Empty = the server that serves this page.',
    token: 'Access token',
    tokenHint: "The value of the server's --token / VERITMO_TOKEN.",
    remember: 'Remember in this browser',
    test: 'Test connection',
    cancel: 'Cancel',
    save: 'Save connection',
  },
  probe: {
    testing: 'Testing…',
    ok: 'The connection works.',
    unauthorized: 'The server answers, but the token is missing or wrong.',
    unreachable: "Cannot connect. Check the address, the server's --addr and that your origin is in its --cors-origin.",
  },
  media: { video: 'The video could not be loaded.', image: 'The picture could not be loaded.' },
  age: {
    named: 'Nothing was made from "{file}": it cannot be confirmed that the person in it is an adult.',
    unnamed: 'Nothing was made from the photo you sent: it cannot be confirmed that the person in it is an adult.',
    unnamedVideo: 'Nothing was made from the video you sent: it cannot be confirmed that the person in it is an adult.',
    unnamedEither: 'Nothing was made: it cannot be confirmed that the person in the photo or the video you sent is an adult.',
    another: 'Use another photo.',
    anotherVideo: 'Use another video.',
    anotherEither: 'Use another photo or video.',
    install: 'The model that checks the age is missing: install it and try again.',
    deleted: 'The file has been deleted.',
    link: 'Go to the age model in Settings',
    unchecked: 'Nothing was made from "{file}": right now it cannot be checked whether anyone is in it.',
    uncheckedUnnamed: 'Nothing was made from what you sent: right now it cannot be checked whether anyone is in it.',
    installDetector: 'Both things that check it are missing. On the server machine, use "veritmo setup" to install the feature "Age check of what you upload: people detector", and install the age model too: the detector alone is not enough, as many pictures with nobody in them (landscapes above all) still need the model.',
    detectorLink: 'Go to the installation in Environment',
  },
  runState: { queued: 'queued', running: 'running', succeeded: 'succeeded', failed: 'failed', cancelled: 'cancelled', interrupted: 'interrupted' },
  failure: {
    run: 'The run failed.',
    warning: 'The run gave warnings.',
    generation: 'The generation failed.',
    analysis: 'The analysis failed.',
    movement: 'The movement could not be written.',
    request: 'The server did not accept the request.',
    detail: 'Server detail:',
  },
  codes: {
    memory: 'It does not fit in the video memory that is free now.',
    memoryFigures: 'It does not fit in video memory: it needs {needed} free and there is {free} now.',
    max_length: 'It is longer than the card makes.',
    not_installed: 'A program or a model it needs is not installed.',
    no_card: 'No card of this machine can make it.',
    vision_unavailable: 'The vision service is not available.',
    server_stopped: 'The server stopped while it was being made.',
    cancelled: 'It was cancelled.',
    result_gone: 'The result is no longer on the server.',
    disk_full: 'The disk of the server is full: free some space and try again.',
    low_memory: 'Little video memory is free on card {gpu}.',
    lipsync_skipped: 'The lips were not synchronised.',
    lipsync_frames_without_face: 'No face was found in {frames} of {of} frames.',
    cover_skipped: 'The cover was not made.',
    loudness_not_evened: 'The loudness was not evened.',
    clip_without_sound: 'The clip {clip} has no sound.',
    overlay_outside_scene: 'A title starts at second {start_seconds} and the scene lasts {scene_seconds} s: it will not be seen.',
    file_unreadable: '"{file}" cannot be read, so it is not used.',
    fileUnnamed: 'The file you sent cannot be read, so it is not used.',
    photoUnnamed: 'The photo you sent cannot be read, so it is not used.',
    videoUnnamed: 'The video you sent cannot be read, so it is not used.',
    picture_unreadable: 'The photo cannot be read.',
    video_unreadable: 'The video cannot be read.',
  },
  plan: {
    why: {
      cards_unreadable: 'The cards could not be read: none is pinned.',
      one_card: 'There is only one card.',
      asked_single: 'As asked, only the fastest card works.',
      asked_scene: 'As asked, each card makes whole scenes.',
      work_not_split: 'The work cannot be split into pictures and videos: each card makes whole scenes.',
      no_video: 'No scene makes a video: every card that can makes pictures.',
      all_take_video: 'Every card takes the video model: each makes whole scenes.',
      video_fits_no_card: 'No card takes the video model as it is: the one with the most memory runs it.',
      split_by_phase: 'The cards share the work: some make the videos and the others only the pictures.',
      no_card_known: 'No card is known to take the work: the one with the most memory does it.',
      only_card: 'Only one card can take the work.',
    },
    remark: 'A remark about how the cards share the work.',
    pastSong: 'A scene starts at second {start} and the song lasts {song} s: it keeps a fixed tempo.',
    songUnread: 'The song cannot be read: the scene keeps a fixed tempo.',
  },
  lack: {
    program: 'The program "{name}" is not installed.',
    model: 'The model "{name}" is not installed.',
    service: 'The service "{name}" is not installed.',
    voice: 'The voice "{name}" is not installed.',
    other: '"{name}" is not installed.',
    command: 'On the server machine it is installed with: {command}',
    engine: '"{engine}" cannot be used: {why}.',
    engineUnsaid: '"{engine}" cannot be used right now.',
    why: {
      not_running: 'its service is stopped',
      not_built: 'it is not installed',
      no_service: 'its service is not installed',
      no_weights: 'its models are missing',
      no_gpu: 'there is no graphics card that can run it',
      key_missing: 'no access key is saved',
      key_rejected: 'the access key is not accepted',
      licence_not_accepted: 'its licence has not been accepted with the account of the saved key',
      unreachable: 'it does not answer',
      no_consent: 'what is sent to it has not been accepted in Settings',
    },
  },
};

export const connectionTexts = (lang: ConnectionLang): ConnectionTexts => (lang === 'en' ? en : es);
