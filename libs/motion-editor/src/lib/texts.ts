export type MotionEditorLang = 'es' | 'en';

export interface MotionEditorTexts {
  readonly approximate: string;
  readonly exact: string;
  readonly gaps: {
    readonly missingPart: (name: string) => string;
    readonly stagePlaceholders: string;
    readonly fontsMayDiffer: string;
    readonly builtInBrowser: string;
    readonly keyframesNotDrawn: string;
    readonly layersNotDrawn: string;
    readonly crossfadeApproximated: string;
  };
  readonly transport: {
    readonly play: string;
    readonly pause: string;
    readonly stepBack: string;
    readonly stepForward: string;
    readonly toStart: string;
    readonly toEnd: string;
    readonly quantise: string;
    readonly noAudio: string;
    readonly seek: string;
    readonly beat: string;
    readonly section: string;
    readonly time: string;
  };
  readonly timeline: {
    readonly label: string;
    readonly zoomIn: string;
    readonly zoomOut: string;
    readonly zoomFit: string;
    readonly removeExtra: string;
    readonly removeLine: string;
    readonly texts: string;
    readonly addText: string;
    readonly textOutside: string;
    readonly textCut: string;
    readonly grip: string;
    readonly cutHandleHint: string;
    readonly itemStartHint: string;
    readonly itemEndHint: string;
    readonly textStartHint: string;
    readonly textEndHint: string;
    readonly markText: string;
    readonly unmarkText: string;
    readonly textMarked: string;
    readonly fixTexts: (n: number) => string;
    readonly fixTextsShort: string;
    readonly textProblems: (n: number) => string;
    readonly extendPiece: (end: string) => string;
    readonly extendPieceShort: string;
    readonly linkLost: string;
    readonly removePiece: string;
    readonly moveText: (piece: string) => string;
    readonly addTextHint: string;
    readonly resizeLabels: string;
    readonly textsOpen: string;
    readonly textsClosed: string;
    readonly line: (n: number) => string;
    readonly main: string;
    readonly extra: (n: number) => string;
    readonly sections: string;
    readonly loudness: string;
    readonly words: string;
    /** Said in the words lane when the words in view are too narrow to be drawn at this zoom, so that the lane does not look empty. */
    readonly wordsNarrow: (n: number) => string;
    readonly magnet: string;
    readonly magnetHint: string;
    readonly cut: (n: number) => string;
    readonly keyframes: string;
    readonly keyframe: (param: string, time: string) => string;
    readonly addKeyframeHint: string;
    readonly layer: (n: number, id: string) => string;
    readonly newLayer: string;
    readonly moveLayer: string;
    readonly moveKeys: string;
    readonly extraKeys: string;
    readonly pageParts: (n: number, max: number) => string;
    readonly item: (layer: string, n: number, part: string) => string;
    readonly removeItem: string;
    readonly itemKeyframes: (layer: string, n: number, param: string) => string;
    /** What a word of the words lane says about how it was timed. */
    readonly word: {
      readonly times: (start: string, end: string) => string;
      readonly heard: (confidence: string) => string;
      readonly notHeard: string;
      readonly lowConfidence: string;
      readonly onAttack: string;
      readonly onBeat: string;
      /** How a word can be moved, said on a word the host lets move. */
      readonly moveKeys: string;
      readonly pending: string;
    };
  };
  readonly warnings: {
    readonly coverage: string;
    readonly unknownPart: (part: string) => string;
    readonly paramType: (param: string) => string;
    readonly paramRange: (param: string, limit: number) => string;
    readonly paramLength: (param: string, limit: number) => string;
    readonly paramOption: (param: string) => string;
    readonly extrasCount: (limit: number) => string;
    readonly extrasRepeat: (part: string) => string;
    readonly keyword: (word: string) => string;
    readonly hitWord: (word: string) => string;
    readonly level: (part: string, level: string) => string;
    readonly animateUnsupported: string;
    readonly layersUnsupported: string;
    readonly sceneEmpty: string;
    readonly sceneUnsupported: string;
    readonly mark: string;
  };
  /** The video track lane, under the pieces. */
  readonly video: {
    readonly lane: string;
    readonly gap: string;
    readonly block: (id: string, clip: string, start: string, end: string) => string;
    readonly repeats: string;
    readonly crossfade: (seconds: number) => string;
    readonly outside: string;
    readonly moveHint: string;
    readonly startHint: string;
    readonly endHint: string;
    readonly clipHint: string;
    readonly keys: string;
    readonly cut: string;
    readonly join: string;
    readonly remove: string;
    readonly addHere: string;
    readonly noStrip: string;
    readonly refused: (why: string) => string;
    /** The video of a lyric video made over the person's own video. */
    readonly locked: string;
    readonly lockedEnd: string;
  };
  readonly layers: {
    readonly label: string;
    readonly solo: string;
    readonly hide: string;
    readonly soloHint: string;
    readonly hideHint: string;
    readonly removePiece: string;
    readonly removeSlot: string;
    readonly empty: string;
    /** What a 3D piece is called where a part would be. */
    readonly scene: string;
    readonly add: string;
    readonly addHint: string;
    readonly extras: string;
    readonly piece: (id: string) => string;
  };
  readonly frame: { readonly title: string; readonly empty: string; readonly scene: string; readonly videoApprox: string; readonly videoMissing: string };
  readonly palette: {
    readonly title: string;
    readonly search: string;
    readonly text: string;
    readonly textHint: string;
    readonly add: (name: string) => string;
    readonly addLayer: (name: string) => string;
    readonly replace: (name: string) => string;
    readonly drag: string;
    readonly none: string;
    readonly user: string;
    readonly notAtLevel: (level: string) => string;
  };
}

const ES: MotionEditorTexts = {
  approximate: 'Aproximado',
  exact: 'Exacto',
  gaps: {
    missingPart: (name) => `Falta la parte «${name}»: se dibuja una tarjeta`,
    stagePlaceholders: 'El escenario se dibuja con marcadores',
    fontsMayDiffer: 'Las tipografías pueden diferir de las del servidor',
    builtInBrowser: 'Página construida en el navegador, no por el servidor',
    keyframesNotDrawn: 'Los fotogramas clave se ven aquí, pero el servidor aún no los dibuja',
    layersNotDrawn: 'Las capas se ven aquí, pero el servidor aún no las dibuja',
    crossfadeApproximated: 'Fundido aproximado: aquí se mezclan dos fotogramas, el vídeo disuelve las páginas',
  },
  transport: {
    play: 'Reproducir',
    pause: 'Pausa',
    stepBack: 'Un fotograma atrás',
    stepForward: 'Un fotograma adelante',
    toStart: 'Al principio',
    toEnd: 'Al final',
    quantise: 'Ajustar a fotogramas',
    noAudio: 'Esta canción no tiene audio aquí: el reloj avanza solo',
    seek: 'Posición en la canción',
    beat: 'Pulso',
    section: 'Sección',
    time: 'Tiempo',
  },
  timeline: {
    label: 'Línea de tiempo',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    zoomFit: 'Ajustar la canción a la ventana',
    removeExtra: 'Quitar esta parte extra',
    removeLine: 'Quitar este texto',
    texts: 'Textos',
    addText: 'Añadir texto',
    linkLost: 'Pasará a texto propio: pierde la animación palabra a palabra (en el inspector puedes volver a la letra de la canción). Si solo quieres que se vea más tiempo, alarga la pieza: el final del texto no cuenta en la vista previa',
    extendPiece: (end) => `Alargar la pieza hasta ${end} s para que el texto se vea entero. El texto no cambia: conserva su efecto`,
    extendPieceShort: 'Alargar pieza',
    fixTexts: (n) => `${n} texto(s) mal colocados: pone cada uno en la pieza donde suena y alarga las piezas que cortan un texto. Es un solo paso de deshacer`,
    fixTextsShort: 'Arreglar',
    textProblems: (n) => `${n} texto(s) mal colocados que no se pueden arreglar solos`,
    markText: 'Marcar este texto como problema (no se ve bien): «Arreglar» lo tratará',
    unmarkText: 'Quitar la marca de este texto',
    textMarked: 'Marcado por ti. «Arreglar» hará que su pieza lo cubra entero o lo llevará a la pieza donde suena, sin cambiar el texto ni su efecto. Si no hay nada que mover, la causa será otra (el tema, la parte…)',
    cutHandleHint: 'Arrastra para mover el corte entre las dos piezas (flechas ← → con el foco)',
    itemStartHint: 'Arrastra para cambiar cuándo empieza el elemento',
    itemEndHint: 'Arrastra para cambiar cuándo acaba el elemento',
    textStartHint: 'Arrastra para cambiar cuándo aparece el texto. Un texto de la canción pasa a texto propio y pierde su animación por palabras',
    textEndHint: 'Arrastra para cambiar cuándo desaparece el texto. Ojo: la vista previa no usa el final de un texto; para verlo más tiempo, alarga la pieza',
    grip: 'Arrastra para colocar la pieza: sobre el centro de otra las intercambia; sobre su borde izquierdo o derecho la pone antes o después y las demás se desplazan',
    removePiece: 'Quitar esta pieza',
    textCut: 'Este texto sigue después de acabar su pieza: la vista previa lo corta ahí',
    textOutside: 'Este texto suena sobre todo fuera de su pieza: la vista previa no lo mostrará o apenas',
    moveText: (piece) => `Moverlo a la pieza ${piece}, donde suena`,
    addTextHint: 'Añade un texto donde está el cabezal',
    resizeLabels: 'Ancho de las etiquetas: arrastra o usa las flechas',
    textsOpen: 'Plegar los textos',
    textsClosed: 'Desplegar los textos, uno por capa',
    line: (n) => `Texto ${n}`,
    main: 'Parte principal',
    extra: (n) => `Extra ${n}`,
    sections: 'Secciones',
    loudness: 'Volumen',
    words: 'Palabras',
    wordsNarrow: (n) => `${n} palabras son demasiado estrechas para leerse con este zoom: acércalo para verlas`,
    magnet: 'Imán',
    magnetHint: 'Los cortes se pegan al compás (tecla M; Alt lo suspende mientras se arrastra). Con Mayús, soltar un bloque sobre otro los intercambia.',
    cut: (n) => `Corte entre las piezas ${n} y ${n + 1}`,
    keyframes: 'Fotogramas clave',
    keyframe: (param, time) => `Fotograma clave de «${param}» en ${time}. Las flechas izquierda y derecha lo mueven 0,1 s; con Mayús, 1 s; con Alt, 0,01 s`,
    addKeyframeHint: 'Doble clic para añadir un fotograma clave aquí',
    layer: (n, id) => `Capa ${n} · ${id}`,
    newLayer: 'Suelta una parte aquí para crear otra capa',
    pageParts: (n, max) => `La página de esta pieza dibuja ${n} partes (el servidor admite ${max})`,
    moveLayer: 'Arrastra para cambiar el orden de la capa (la de abajo se dibuja encima); con Alt y las flechas, también',
    extraKeys: 'Las flechas arriba y abajo lo cambian de carril',
    moveKeys: 'Las flechas izquierda y derecha lo mueven 0,1 s; con Mayús, 1 s; con Alt, 0,01 s; [ y ] intercambian lo que dibuja con la pieza de antes o de después',
    item: (layer, n, part) => `Elemento ${n} de la capa «${layer}»: ${part}`,
    removeItem: 'Quitar este elemento',
    itemKeyframes: (layer, n, param) => `${layer} #${n} · ${param}`,
    word: {
      times: (start, end) => `${start} → ${end} s`,
      heard: (confidence) => `oída ${confidence}`,
      notHeard: 'no oída: su tiempo es una estimación',
      lowConfidence: 'poca seguridad',
      onAttack: 'sobre el ataque de la voz',
      onBeat: 'sobre el pulso',
      moveKeys: 'Arrástrala, o usa las flechas izquierda y derecha: 10 ms; con Mayús, 100 ms; Intro la guarda',
      pending: 'guardando…',
    },
  },
  warnings: {
    coverage: 'El guion no cubre toda la canción: hay un hueco o se solapan piezas.',
    unknownPart: (p) => `La parte «${p}» no está en el catálogo.`,
    paramType: (n) => `El parámetro «${n}» no tiene el tipo que pide la parte.`,
    paramRange: (n, l) => `El parámetro «${n}» se sale del límite (${l}).`,
    paramLength: (n, l) => `El parámetro «${n}» es más largo de ${l} caracteres.`,
    paramOption: (n) => `El parámetro «${n}» no es una de las opciones de la parte.`,
    extrasCount: (l) => `Una pieza admite como mucho ${l} partes extra.`,
    extrasRepeat: (p) => `La parte «${p}» ya se dibuja en esta pieza.`,
    keyword: (w) => `«${w}» no es una palabra de ese texto.`,
    hitWord: (w) => `«${w}» no es una palabra de los textos de la pieza.`,
    level: (p, l) => `La parte «${p}» no se dibuja en el nivel ${l}; el servidor pondrá otra.`,
    animateUnsupported: 'El servidor no admite parámetros animados: quita los fotogramas clave para poder guardar.',
    layersUnsupported: 'El servidor no admite capas: quita las capas para poder guardar.',
    sceneEmpty: 'Una pieza 3D no tiene descripción todavía: escríbela antes de guardar.',
    sceneUnsupported: 'El servidor no admite piezas 3D: haz de esa pieza una parte para poder guardar.',
    mark: 'Avisos',
  },
  video: {
    lane: 'Vídeo',
    gap: 'Sin vídeo aquí: se ve el color de fondo del diseño',
    block: (id, clip, start, end) => `Vídeo ${id}: ${clip}, de ${start} a ${end}`,
    repeats: 'La parte del clip se repite para llenar el tramo',
    crossfade: (seconds) => `Fundido de ${seconds} s desde el tramo anterior`,
    outside: 'Este tramo queda fuera de la canción: muévelo o quítalo para poder guardar',
    moveHint: 'Arrastra para mover el tramo',
    startHint: 'Arrastra para cambiar cuándo empieza el tramo (con Mayús, la parte del clip)',
    endHint: 'Arrastra para cambiar cuándo acaba el tramo (con Mayús, la parte del clip)',
    clipHint: 'Con Mayús se cambia la parte del archivo que se reproduce',
    keys: 'Flechas: mover; Mayús y flechas: cambiar el final; C: cortar en el cursor; J: unir con el siguiente; Supr: quitar',
    cut: 'Cortar el tramo en la posición del cursor',
    join: 'Unir con el tramo siguiente',
    remove: 'Quitar este tramo',
    addHere: 'Poner un clip en este hueco',
    noStrip: 'El servidor no pudo dibujar las miniaturas de este clip',
    refused: (why) => `El servidor no acepta este tramo: ${why}`,
    locked: 'Tu vídeo: no se mueve ni se alarga ni se cambia; solo puedes acortar su final y cambiar el velo',
    lockedEnd: 'Arrastra para acortar el final: el vídeo no se mueve ni se alarga',
  },
  layers: {
    label: 'Capas',
    solo: 'Solo',
    hide: 'Ocultar',
    soloHint: 'Solo: ver solo esta parte en la vista previa (no cambia la pieza)',
    hideHint: 'Ocultar esta parte en la vista previa (no cambia la pieza)',
    removePiece: 'Vaciar esta pieza: se queda en blanco para poner lo que quieras',
    removeSlot: 'Quitar este hueco (su tiempo pasa a la anterior)',
    empty: 'Vacía',
    scene: 'Escena 3D',
    add: 'Añadir pieza',
    addHint: 'Divide la pieza que está bajo el cursor en dos',
    extras: 'Extras',
    piece: (id) => `Pieza ${id}`,
  },
  frame: { title: 'Vista previa', empty: 'No hay nada que dibujar', scene: 'Esta pieza es una escena 3D: la dibuja Blender, no es una página. Mira su fotograma en el panel de la pieza.', videoApprox: 'El vídeo sigue el tiempo de forma aproximada; la referencia es el fotograma del servidor', videoMissing: 'El vídeo de este tramo no se puede mostrar aquí; mira el fotograma del servidor' },
  palette: {
    title: 'Biblioteca',
    search: 'Buscar una parte…',
    text: 'Texto',
    textHint: 'Un texto que aparece en pantalla',
    add: (name) => `Añadir ${name} a la pieza`,
    replace: (name) => `Poner ${name} como la parte de la pieza elegida`,
    addLayer: (name) => `Añadir ${name} como elemento de una capa donde está el cursor`,
    drag: 'Arrástralo a la línea de tiempo, o pulsa + para añadirlo a la pieza elegida, ⇄ para sustituir la parte de la pieza, o ▤ para hacerlo elemento de una capa',
    none: 'Ninguna parte coincide.',
    user: 'tuya',
    notAtLevel: (level) => `No admite el nivel ${level}`,
  },
};

const EN: MotionEditorTexts = {
  approximate: 'Approximate',
  exact: 'Exact',
  gaps: {
    missingPart: (name) => `Part "${name}" is missing: a card is drawn`,
    stagePlaceholders: 'The stage is drawn with placeholders',
    fontsMayDiffer: "Fonts may differ from the server's",
    builtInBrowser: 'Page built in the browser, not by the server',
    keyframesNotDrawn: 'Keyframes are previewed here, but the server does not draw them yet',
    layersNotDrawn: 'Layers are previewed here, but the server does not draw them yet',
    crossfadeApproximated: 'Crossfade approximated: two frames are blended here, the render dissolves the pages',
  },
  transport: {
    play: 'Play',
    pause: 'Pause',
    stepBack: 'One frame back',
    stepForward: 'One frame forward',
    toStart: 'To the start',
    toEnd: 'To the end',
    quantise: 'Snap to frames',
    noAudio: 'This song has no audio here: the clock runs on its own',
    seek: 'Position in the song',
    beat: 'Beat',
    section: 'Section',
    time: 'Time',
  },
  timeline: {
    label: 'Timeline',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomFit: 'Fit the whole song in the window',
    removeExtra: 'Remove this extra part',
    removeLine: 'Remove this text',
    texts: 'Texts',
    addText: 'Add text',
    linkLost: 'It becomes a text of its own: it loses the word by word animation (in the inspector you can go back to the song\'s lyrics). If you only want it shown longer, make the piece longer: the end of a text does not count in the preview',
    extendPiece: (end) => `Make the piece last until ${end} s so the whole text shows. The text does not change: it keeps its effect`,
    extendPieceShort: 'Extend piece',
    fixTexts: (n) => `${n} badly placed text(s): puts each one in the piece where it sounds and makes the pieces that cut a text off longer. One step of the history`,
    fixTextsShort: 'Fix',
    textProblems: (n) => `${n} badly placed text(s) that cannot be fixed on their own`,
    markText: 'Mark this text as a problem (it does not look right): "Fix" will take care of it',
    unmarkText: 'Remove the mark from this text',
    textMarked: 'Marked by you. "Fix" will make its piece cover all of it or take it to the piece where it sounds, without changing the text or its effect. If there is nothing to move, the cause is something else (the theme, the part…)',
    cutHandleHint: 'Drag to move the cut between the two pieces (← → with the focus)',
    itemStartHint: 'Drag to change when the item starts',
    itemEndHint: 'Drag to change when the item ends',
    textStartHint: 'Drag to change when the text appears. A line of the song becomes a text of its own and loses its word by word animation',
    textEndHint: 'Drag to change when the text goes. Note: the preview does not use the end of a text; to show it longer, make the piece longer',
    grip: 'Drag to place the piece: over the middle of another it swaps with it; over its left or right edge it goes before or after it and the others shift',
    removePiece: 'Remove this piece',
    textCut: 'This text goes on after its piece is over: the preview cuts it there',
    textOutside: 'This text mostly sounds outside its piece: the preview will not show it, or barely',
    moveText: (piece) => `Move it to piece ${piece}, where it sounds`,
    addTextHint: 'Adds a text where the playhead is',
    resizeLabels: 'Width of the labels: drag or use the arrows',
    textsOpen: 'Fold the texts',
    textsClosed: 'Unfold the texts, one per layer',
    line: (n) => `Text ${n}`,
    main: 'Main part',
    extra: (n) => `Extra ${n}`,
    sections: 'Sections',
    loudness: 'Loudness',
    words: 'Words',
    wordsNarrow: (n) => `${n} words are too narrow to read at this zoom: zoom in to see them`,
    magnet: 'Magnet',
    magnetHint: 'Cuts stick to the beat (M key; Alt suspends it while dragging). With Shift, dropping a block on another swaps them.',
    cut: (n) => `Cut between pieces ${n} and ${n + 1}`,
    keyframes: 'Keyframes',
    keyframe: (param, time) => `Keyframe of "${param}" at ${time}. Left and Right arrows move it 0.1 s; with Shift, 1 s; with Alt, 0.01 s`,
    addKeyframeHint: 'Double-click to add a keyframe here',
    layer: (n, id) => `Layer ${n} · ${id}`,
    newLayer: 'Drop a part here to make another layer',
    pageParts: (n, max) => `The page of this piece draws ${n} parts (the server takes ${max})`,
    moveLayer: 'Drag to change the layer\'s order (the lowest is drawn on top); Alt and the arrow keys do it too',
    extraKeys: 'Up and Down arrows take it to another lane',
    moveKeys: 'Left and Right arrows move it 0.1 s; with Shift, 1 s; with Alt, 0.01 s; [ and ] swap what it draws with the piece before or after',
    item: (layer, n, part) => `Item ${n} of layer "${layer}": ${part}`,
    removeItem: 'Remove this item',
    itemKeyframes: (layer, n, param) => `${layer} #${n} · ${param}`,
    word: {
      times: (start, end) => `${start} → ${end} s`,
      heard: (confidence) => `heard ${confidence}`,
      notHeard: 'not heard: its time is a guess',
      lowConfidence: 'low confidence',
      onAttack: 'on the attack of the voice',
      onBeat: 'on the beat',
      moveKeys: 'Drag it, or use the left and right arrows: 10 ms; with Shift, 100 ms; Enter saves it',
      pending: 'saving…',
    },
  },
  warnings: {
    coverage: 'The script does not cover the whole song: there is a gap or pieces overlap.',
    unknownPart: (p) => `The part "${p}" is not in the catalog.`,
    paramType: (n) => `The parameter "${n}" is not of the type the part asks for.`,
    paramRange: (n, l) => `The parameter "${n}" is outside its limit (${l}).`,
    paramLength: (n, l) => `The parameter "${n}" is longer than ${l} characters.`,
    paramOption: (n) => `The parameter "${n}" is not one of the part's options.`,
    extrasCount: (l) => `A piece takes at most ${l} extra parts.`,
    extrasRepeat: (p) => `The part "${p}" is already drawn in this piece.`,
    keyword: (w) => `"${w}" is not a word of that text.`,
    hitWord: (w) => `"${w}" is not a word of the piece's texts.`,
    level: (p, l) => `The part "${p}" is not drawn at the ${l} level; the server will swap it.`,
    animateUnsupported: 'The server does not accept animated parameters: remove the keyframes to be able to save.',
    layersUnsupported: 'The server does not accept layers: remove the layers to be able to save.',
    sceneEmpty: 'A 3D piece has no description yet: write it before saving.',
    sceneUnsupported: 'The server does not accept 3D pieces: make that piece a part to be able to save.',
    mark: 'Warnings',
  },
  video: {
    lane: 'Video',
    gap: 'No video here: the design\'s background colour shows',
    block: (id, clip, start, end) => `Video ${id}: ${clip}, from ${start} to ${end}`,
    repeats: 'The part of the clip repeats to fill the stretch',
    crossfade: (seconds) => `${seconds} s crossfade from the stretch before`,
    outside: 'This stretch falls outside the song: move it or remove it to be able to save',
    moveHint: 'Drag to move the stretch',
    startHint: 'Drag to change when the stretch starts (with Shift, the part of the clip)',
    endHint: 'Drag to change when the stretch ends (with Shift, the part of the clip)',
    clipHint: 'With Shift the part of the file that plays is changed',
    keys: 'Arrows: move; Shift and arrows: change the end; C: cut at the playhead; J: join with the next; Delete: remove',
    cut: 'Cut the stretch at the playhead',
    join: 'Join with the next stretch',
    remove: 'Remove this stretch',
    addHere: 'Put a clip in this gap',
    noStrip: 'The server could not draw the thumbnails of this clip',
    refused: (why) => `The server does not accept this stretch: ${why}`,
    locked: 'Your video: it does not move, grow or change; you can only shorten its end and change the veil',
    lockedEnd: 'Drag to shorten the end: the video does not move or grow',
  },
  layers: {
    label: 'Layers',
    solo: 'Solo',
    hide: 'Hide',
    soloHint: 'Solo: see only this part in the preview (the piece does not change)',
    hideHint: 'Hide this part in the preview (the piece does not change)',
    removePiece: 'Empty this piece: it is left blank for whatever you want',
    removeSlot: 'Remove this slot (its time goes to the one before)',
    empty: 'Empty',
    scene: '3D scene',
    add: 'Add piece',
    addHint: 'Splits the piece under the playhead in two',
    extras: 'Extras',
    piece: (id) => `Piece ${id}`,
  },
  frame: { title: 'Preview', empty: 'Nothing to draw', scene: 'This piece is a 3D scene: Blender draws it, it is not a page. See its frame in the piece panel.', videoApprox: 'The video follows the time approximately; the reference is the server\'s frame', videoMissing: 'The video of this stretch cannot be shown here; see the server\'s frame' },
  palette: {
    title: 'Library',
    search: 'Search a part…',
    text: 'Text',
    textHint: 'A text that appears on screen',
    add: (name) => `Add ${name} to the piece`,
    replace: (name) => `Make ${name} the part of the chosen piece`,
    addLayer: (name) => `Add ${name} as a layer item where the playhead is`,
    drag: 'Drag it onto the timeline, or press + to add it to the selected piece, ⇄ to replace the piece\'s part, or ▤ to make it a layer item',
    none: 'No part matches.',
    user: 'yours',
    notAtLevel: (level) => `Does not support level ${level}`,
  },
};

/** The words of the editor's components in the dashboard's language. */
export const motionEditorTexts = (lang: MotionEditorLang): MotionEditorTexts => (lang === 'es' ? ES : EN);
