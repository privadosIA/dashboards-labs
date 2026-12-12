import type { Lang } from '@lab/forms-kit';

/** The words of the Video block of a piece (a video behind it, with the lyric over it as karaoke), in both languages. */
export interface VideoTexts {
  title: string;
  hint: string;
  none: string;
  items: string;
  itemLabel: (id: string, start: string, end: string) => string;
  noRoom: string;
  clip: string;
  chooseClip: string;
  clear: string;
  clearHint: string;
  /** Why the video of a lyric video made over the person's own video cannot be changed: only its veil and a shorter end. */
  lockedNote: string;
  repeatsNote: (times: string) => string;
  karaokeAsk: string;
  karaokeYes: string;
  karaokeDone: string;
  hides: (parts: string) => string;
  onlyOver: string;
  chooseOver: string;
  changePartAndUse: (part: string) => string;
  cannotBe3d: string;
  frame: {
    show: string;
    working: string;
    close: string;
    at: (seconds: string) => string;
    savedNote: string;
    unavailable: string;
    failed: (why: string) => string;
  };
  list: {
    title: string;
    empty: string;
    meta: (seconds: number, width: number, height: number) => string;
    usedBy: (pieces: string) => string;
    unused: string;
    generated: string;
    uploaded: string;
    play: string;
    stop: string;
    use: string;
    inUse: string;
    delete: string;
    deleteHint: string;
    playedBy: (pieces: string) => string;
    upload: string;
    uploading: string;
    adult: string;
    adultHint: string;
    notAdult: string;
    exists: string;
    notKept: string;
    failed: (why: string) => string;
  };
  maker: {
    title: string;
    pickOption: string;
    hint: string;
    prompt: string;
    option: string;
    make: string;
    making: string;
    cancel: string;
    seconds: (n: string) => string;
    queued: string;
    running: (progress: number) => string;
    copying: string;
    done: (name: string) => string;
    failed: (why: string) => string;
    nothing: string;
    unavailable: (name: string, why: string) => string;
    adult: string;
    adultNotKept: string;
    tooLong: (seconds: string, max: number) => string;
  };
  adultBadge: string;
  adultHint: string;
}

const es: VideoTexts = {
  title: 'Vídeo debajo',
  hint: 'Un tramo de la pista de vídeo bajo esta pieza (sin sonido), con la letra encima.',
  none: 'No hay vídeo bajo esta pieza.',
  items: 'Tramos bajo la pieza',
  itemLabel: (id, start, end) => `${id} · ${start}–${end} s`,
  noRoom: 'No hay hueco libre en la pista bajo esta pieza: mueve o quita otro tramo.',
  clip: 'Vídeo del tramo',
  chooseClip: 'Elige un vídeo…',
  clear: 'Quitar el tramo',
  clearHint: 'El vídeo sigue guardado en la pieza.',
  lockedNote: 'Es tu vídeo: no se mueve, no se alarga, no cambia de velocidad ni de clip y no se quita; la letra se ajusta a su sonido. Puedes acortar su final en la línea de tiempo y cambiar el velo.',
  repeatsNote: (times) => `La parte del vídeo es más corta que el tramo: se ralentiza (como mucho 2x) y luego se repite (${times} veces).`,
  karaokeAsk: 'La letra se lee mejor como karaoke sobre un vídeo.',
  karaokeYes: 'Usar karaoke en la canción',
  karaokeDone: 'La canción se lee como karaoke.',
  hides: (parts) => `Estas partes tapan el vídeo: ${parts}.`,
  onlyOver: 'Hay vídeo bajo esta pieza: solo se ofrecen las partes que lo dejan ver.',
  chooseOver: 'Elige una parte que deje ver el vídeo',
  changePartAndUse: (part) => `Usar «${part}» y poner el vídeo bajo la pieza`,
  cannotBe3d: 'Una pieza 3D no puede tener un vídeo debajo.',
  frame: {
    show: 'Ver fotograma del servidor',
    working: 'Dibujando…',
    close: 'Cerrar fotograma',
    at: (seconds) => `Fotograma en ${seconds} s (como lo dibuja el render)`,
    savedNote: 'Dibuja el guion guardado, no los cambios sin guardar.',
    unavailable: 'El servidor no puede dibujar fotogramas ahora (falta el navegador o ffmpeg).',
    failed: (why) => `No se pudo dibujar: ${why}`,
  },
  list: {
    title: 'Vídeos guardados en la pieza',
    empty: 'Todavía no hay ningún vídeo guardado.',
    meta: (seconds, width, height) => `${seconds} s · ${width}×${height}`,
    usedBy: (pieces) => `Lo usa: ${pieces}`,
    unused: 'Sin usar',
    generated: 'generado',
    uploaded: 'subido',
    play: 'Ver',
    stop: 'Cerrar',
    use: 'Poner bajo esta pieza',
    inUse: 'Bajo esta pieza',
    delete: 'Borrar',
    deleteHint: 'Quita el archivo de la pieza.',
    playedBy: (pieces) => `No se puede borrar: lo usa ${pieces}.`,
    upload: 'Subir un vídeo',
    uploading: 'Subiendo…',
    adult: 'Es para adultos',
    adultHint: 'La pieza pasa a ser para adultos.',
    notAdult: 'Este servidor no guarda contenido para adultos.',
    exists: 'Ya hay un vídeo con ese nombre.',
    notKept: 'La pieza no tiene ese vídeo.',
    failed: (why) => `No se pudo: ${why}`,
  },
  maker: {
    title: 'Hacer un vídeo para esta pieza',
    pickOption: 'Elige un modelo',
    hint: 'Pide un vídeo al modelo, tan largo como la pieza. Cuesta minutos y usa la tarjeta gráfica.',
    prompt: 'Qué se ve',
    option: 'Modelo',
    make: 'Hacer vídeo',
    making: 'Haciendo…',
    cancel: 'Dejar de mirar',
    seconds: (n) => `Durará ${n} s, lo que dura la pieza.`,
    queued: 'En cola…',
    running: (progress) => `Generando: ${progress} %`,
    copying: 'Guardándolo en la pieza…',
    done: (name) => `Hecho: «${name}» está bajo la pieza.`,
    failed: (why) => `No se hizo: ${why}`,
    nothing: 'Ningún modelo puede hacer vídeo ahora en este equipo. Puedes subir uno.',
    unavailable: (name, why) => `${name} no está disponible: ${why}`,
    adult: 'Es para adultos',
    adultNotKept: 'Este servidor no guarda contenido para adultos.',
    tooLong: (seconds, max) => `La pieza dura ${seconds} s y el modelo hace como mucho ${max} s: el vídeo será de ${max} s y se repetirá.`,
  },
  adultBadge: '+18',
  adultHint: 'Pieza para adultos',
};

const en: VideoTexts = {
  title: 'Video under',
  hint: 'A stretch of the video track under this piece (without sound), with the lyric drawn over it.',
  none: 'There is no video under this piece.',
  items: 'Stretches under the piece',
  itemLabel: (id, start, end) => `${id} · ${start}–${end} s`,
  noRoom: 'There is no free room in the track under this piece: move or remove another stretch.',
  clip: 'Video of the stretch',
  chooseClip: 'Choose a video…',
  clear: 'Take the stretch away',
  clearHint: 'The video stays in the piece.',
  lockedNote: 'This is your video: it does not move, grow, change speed or clip, or go away; the lyrics follow its sound. You can shorten its end on the timeline and change the veil.',
  repeatsNote: (times) => `The part of the video is shorter than the stretch: it is slowed down (2x at most) and then repeats (${times} times).`,
  karaokeAsk: 'The lyric reads best as karaoke over a video.',
  karaokeYes: 'Use karaoke for the song',
  karaokeDone: 'The song reads as karaoke.',
  hides: (parts) => `These parts hide the video: ${parts}.`,
  onlyOver: 'There is video under this piece: only the parts that leave it visible are offered.',
  chooseOver: 'Choose a part that leaves the video visible',
  changePartAndUse: (part) => `Use “${part}” and put the video under the piece`,
  cannotBe3d: 'A 3D piece cannot have a video under it.',
  frame: {
    show: 'See the server’s frame',
    working: 'Drawing…',
    close: 'Close frame',
    at: (seconds) => `Frame at ${seconds} s (as the render draws it)`,
    savedNote: 'It draws the saved script, not the changes that are not saved.',
    unavailable: 'The server cannot draw frames now (no browser or ffmpeg).',
    failed: (why) => `It could not be drawn: ${why}`,
  },
  list: {
    title: 'Videos kept with the piece',
    empty: 'No video is kept yet.',
    meta: (seconds, width, height) => `${seconds} s · ${width}×${height}`,
    usedBy: (pieces) => `Played by: ${pieces}`,
    unused: 'Unused',
    generated: 'generated',
    uploaded: 'uploaded',
    play: 'Watch',
    stop: 'Close',
    use: 'Put under this piece',
    inUse: 'Under this piece',
    delete: 'Delete',
    deleteHint: 'Removes the file from the piece.',
    playedBy: (pieces) => `It cannot be deleted: ${pieces} plays it.`,
    upload: 'Upload a video',
    uploading: 'Uploading…',
    adult: 'It is for adults',
    adultHint: 'The piece becomes one for adults.',
    notAdult: 'This server keeps no content for adults.',
    exists: 'A video with that name already exists.',
    notKept: 'The piece does not keep that video.',
    failed: (why) => `It did not work: ${why}`,
  },
  maker: {
    title: 'Make a video for this piece',
    pickOption: 'Choose a model',
    hint: 'Asks a model for a video as long as the piece. It takes minutes and uses the graphics card.',
    prompt: 'What it shows',
    option: 'Model',
    make: 'Make video',
    making: 'Making…',
    cancel: 'Stop watching',
    seconds: (n) => `It will last ${n} s, as long as the piece.`,
    queued: 'Queued…',
    running: (progress) => `Generating: ${progress} %`,
    copying: 'Keeping it in the piece…',
    done: (name) => `Done: “${name}” is under the piece.`,
    failed: (why) => `It was not made: ${why}`,
    nothing: 'No model can make video on this machine now. You can upload one.',
    unavailable: (name, why) => `${name} is not available: ${why}`,
    adult: 'It is for adults',
    adultNotKept: 'This server keeps no content for adults.',
    tooLong: (seconds, max) => `The piece lasts ${seconds} s and the model makes ${max} s at most: the video will be ${max} s and will repeat.`,
  },
  adultBadge: '+18',
  adultHint: 'Piece for adults',
};

const TEXTS: Record<Lang, VideoTexts> = { es, en };

export const videoTextsFor = (lang: Lang): VideoTexts => TEXTS[lang];
