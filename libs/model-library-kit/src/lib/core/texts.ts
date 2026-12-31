import type { Lang } from '@lab/forms-kit';

/** The texts of the catalog, the viewer and the picker, in both languages. What the server says about a refusal is shown as it is said. */
export interface Texts {
  catalog: {
    title: string;
    intro: string;
    loading: string;
    empty: string;
    noPacks: string;
    allPacks: string;
    pack: string;
    allTags: string;
    tag: string;
    search: string;
    onlyClips: string;
    clips: (n: number) => string;
    noClips: string;
    triangles: (n: number) => string;
    noPreview: string;
    previewAlt: (name: string) => string;
    attribution: string;
    licence: (licence: string) => string;
    by: (author: string) => string;
    use: string;
    source: string;
    allSources: string;
    sources: Record<'catalog' | 'user' | 'generated', string>;
    engine: string;
    allEngines: string;
    madeFrom: string;
    madeWith: (engine: string, version: string) => string;
    madeAt: (iso: string) => string;
    adult: string;
  };
  picker: {
    title: (place: string) => string;
    name: string;
    nameHint: string;
    add: string;
    close: string;
    added: (name: string, pictures: number) => string;
    already: (name: string) => string;
  };
  viewer: {
    size: (bytes: number) => string;
    open: string;
    openModel: (name: string) => string;
    title: (name: string) => string;
    close: string;
    loading: string;
    progress: (loaded: string, total: string) => string;
    stage: (name: string) => string;
    keys: string;
    reset: string;
    play: string;
    pause: string;
    wireframe: string;
    clip: string;
    noClips: string;
    info: string;
    name: string;
    pack: string;
    licence: string;
    author: string;
    triangles: string;
    fileSize: string;
    prompt: string;
    engine: string;
    notServed: string;
    unreadable: (why: string) => string;
    noWebgl: string;
    noPictures: string;
    failed: (why: string) => string;
    retry: string;
    thumbnailAlt: (name: string) => string;
    noThumbnail: string;
  };
  /** Why an engine cannot be used, by the server's code. */
  engineReasons: Record<string, string>;
  failed: (status: number) => string;
}

const kb = (bytes: number): string => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} kB`);

const es: Texts = {
  catalog: {
    title: 'Modelos',
    intro: 'Los modelos de los packs instalados. Elige uno para copiarlo con sus imágenes.',
    loading: 'Leyendo los modelos…',
    empty: 'Ningún modelo coincide.',
    noPacks: 'Todavía no hay ningún pack instalado en el servidor.',
    allPacks: 'Todos los packs',
    pack: 'Pack',
    allTags: 'Todas las etiquetas',
    tag: 'Etiqueta',
    search: 'Buscar por nombre o etiqueta',
    onlyClips: 'Solo con animaciones',
    clips: (n) => (n === 1 ? '1 animación' : `${n} animaciones`),
    noClips: 'Sin animaciones',
    triangles: (n) => `${n.toLocaleString('es')} triángulos`,
    noPreview: 'Sin imagen: el pack no la trae y hace falta Blender para dibujarla.',
    previewAlt: (name) => `Vista previa de ${name}`,
    attribution: 'Pide citar al autor',
    licence: (licence) => `Licencia: ${licence}`,
    by: (author) => `de ${author}`,
    use: 'Usar',
    source: 'Origen',
    allSources: 'Todos',
    sources: { catalog: 'Paquetes', user: 'Importados', generated: 'Generados' },
    engine: 'Motor',
    allEngines: 'Todos los motores',
    madeFrom: 'Hecho a partir de',
    madeWith: (engine, version) => `Hecho con ${engine} (${version})`,
    madeAt: (iso) => `el ${String(iso).slice(0, 10)}`,
    adult: 'Para mayores de 18 años',
  },
  picker: {
    title: (place) => `Añadir un modelo a ${place}`,
    name: 'Nombre del archivo (opcional)',
    nameHint: 'Termina en .glb; sin nombre se usa el del modelo.',
    add: 'Añadir',
    close: 'Cerrar',
    added: (name, pictures) => `«${name}» añadido${pictures ? ` con ${pictures} ${pictures === 1 ? 'imagen' : 'imágenes'}` : ''}.`,
    already: (name) => `«${name}» ya estaba.`,
  },
  viewer: {
    size: kb,
    open: 'Ver en 3D',
    openModel: (name) => `Ver ${name} en 3D`,
    title: (name) => `Modelo ${name}`,
    close: 'Cerrar',
    loading: 'Leyendo el modelo…',
    progress: (loaded, total) => `${loaded} de ${total}`,
    stage: (name) => `Vista 3D de ${name}`,
    keys: 'Flechas: girar. Más y menos: acercar y alejar. Cero: volver a la vista inicial.',
    reset: 'Vista inicial',
    play: 'Reproducir',
    pause: 'Pausar',
    wireframe: 'Malla',
    clip: 'Animación',
    noClips: 'Este modelo no tiene animaciones.',
    info: 'Datos del modelo',
    name: 'Nombre',
    pack: 'Pack',
    licence: 'Licencia',
    author: 'Autor',
    triangles: 'Triángulos',
    fileSize: 'Tamaño del archivo',
    prompt: 'Hecho a partir de',
    engine: 'Motor',
    notServed: 'Este servidor todavía no sirve el archivo del modelo: para verlo en 3D hace falta un servidor que lo sirva. Mientras tanto se muestra su imagen.',
    unreadable: (why) => `No se ha podido leer el modelo${why ? `: ${why}` : ''}. Se muestra su imagen.`,
    noWebgl: 'Este navegador no puede dibujar en 3D (WebGL). Se muestra la imagen del modelo.',
    noPictures: 'Este modelo usa imágenes (texturas) que el servidor no sirve con el archivo: se dibuja en gris, sin su color.',
    failed: (why) => `No se ha podido descargar el modelo${why ? `: ${why}` : ''}.`,
    retry: 'Reintentar',
    thumbnailAlt: (name) => `Imagen de ${name}`,
    noThumbnail: 'Sin imagen',
  },
  engineReasons: {
    no_docker: 'Docker no responde en el servidor.',
    no_image: 'La imagen del servicio 3D no está construida.',
    no_gpu_runtime: 'Docker no tiene el soporte de GPU.',
    no_weights: 'Los pesos del motor no están descargados.',
    no_service: 'El servicio .NET del motor no está instalado.',
    no_gpu: 'No hay ninguna GPU disponible.',
    not_running: 'Todo está listo, pero el servicio del motor está parado.',
    unreachable: 'El servicio 3D no responde.',
    not_built: 'La imagen se construyó sin este motor.',
    key_missing: 'No hay una clave de Hugging Face guardada: guarda en los tokens del servidor la de una cuenta que haya aceptado la licencia.',
    key_rejected: 'Hugging Face no conoce la clave guardada.',
    licence_not_accepted: 'La licencia de los pesos no se ha aceptado con la cuenta de la clave guardada.',
    no_disk: 'No hay espacio en el disco para los pesos.',
    no_image_model: 'No hay ningún modelo de imagen instalado en esta máquina: da una imagen en lugar de un texto.',
  },
  failed: (status) => `El servidor respondió ${status}.`,
};

const en: Texts = {
  catalog: {
    title: 'Models',
    intro: 'The models of the installed packs. Pick one to copy it with its pictures.',
    loading: 'Reading the models…',
    empty: 'No model matches.',
    noPacks: 'No pack is installed on the server yet.',
    allPacks: 'All packs',
    pack: 'Pack',
    allTags: 'All tags',
    tag: 'Tag',
    search: 'Search by name or tag',
    onlyClips: 'Only with animations',
    clips: (n) => (n === 1 ? '1 animation' : `${n} animations`),
    noClips: 'No animations',
    triangles: (n) => `${n.toLocaleString('en')} triangles`,
    noPreview: 'No picture: the pack has none and Blender is needed to draw one.',
    previewAlt: (name) => `Preview of ${name}`,
    attribution: 'Asks for the author to be named',
    licence: (licence) => `Licence: ${licence}`,
    by: (author) => `by ${author}`,
    use: 'Use',
    source: 'Source',
    allSources: 'All',
    sources: { catalog: 'Packs', user: 'Imported', generated: 'Generated' },
    engine: 'Engine',
    allEngines: 'All engines',
    madeFrom: 'Made from',
    madeWith: (engine, version) => `Made with ${engine} (${version})`,
    madeAt: (iso) => `on ${String(iso).slice(0, 10)}`,
    adult: 'For people of 18 or older',
  },
  picker: {
    title: (place) => `Add a model to ${place}`,
    name: 'File name (optional)',
    nameHint: 'Ends in .glb; without a name the model’s own is used.',
    add: 'Add',
    close: 'Close',
    added: (name, pictures) => `“${name}” added${pictures ? ` with ${pictures} ${pictures === 1 ? 'picture' : 'pictures'}` : ''}.`,
    already: (name) => `“${name}” was already there.`,
  },
  viewer: {
    size: kb,
    open: 'View in 3D',
    openModel: (name) => `View ${name} in 3D`,
    title: (name) => `Model ${name}`,
    close: 'Close',
    loading: 'Reading the model…',
    progress: (loaded, total) => `${loaded} of ${total}`,
    stage: (name) => `3D view of ${name}`,
    keys: 'Arrow keys: turn. Plus and minus: zoom in and out. Zero: back to the first view.',
    reset: 'Reset view',
    play: 'Play',
    pause: 'Pause',
    wireframe: 'Wireframe',
    clip: 'Animation',
    noClips: 'This model has no animations.',
    info: 'About the model',
    name: 'Name',
    pack: 'Pack',
    licence: 'Licence',
    author: 'Author',
    triangles: 'Triangles',
    fileSize: 'File size',
    prompt: 'Made from',
    engine: 'Engine',
    notServed: 'This server does not serve the model file yet: viewing it in 3D needs a server that does. Its picture is shown meanwhile.',
    unreadable: (why) => `The model could not be read${why ? `: ${why}` : ''}. Its picture is shown.`,
    noWebgl: 'This browser cannot draw in 3D (WebGL). The model’s picture is shown.',
    noPictures: 'This model uses pictures (textures) that the server does not send with the file: it is drawn in grey, without its colour.',
    failed: (why) => `The model could not be downloaded${why ? `: ${why}` : ''}.`,
    retry: 'Try again',
    thumbnailAlt: (name) => `Picture of ${name}`,
    noThumbnail: 'No picture',
  },
  engineReasons: {
    no_docker: 'Docker does not answer on the server.',
    no_image: 'The image of the 3D service has not been built.',
    no_gpu_runtime: 'Docker has no GPU runtime.',
    no_weights: 'The weights of the engine are not downloaded.',
    no_service: 'The .NET service of the engine is not installed.',
    no_gpu: 'No GPU is available.',
    not_running: 'Everything is there, but the engine\'s service is stopped.',
    unreachable: 'The 3D service does not answer.',
    not_built: 'The image was built without this engine.',
    key_missing: 'No Hugging Face key is saved: save the key of an account that accepted the licence in the server’s tokens.',
    key_rejected: 'Hugging Face does not know the saved key.',
    licence_not_accepted: 'The licence of the weights has not been accepted with the account of the saved key.',
    no_disk: 'There is no room on the disk for the weights.',
    no_image_model: 'No image model is installed on this machine: give a picture instead of a text.',
  },
  failed: (status) => `The server answered ${status}.`,
};

export const textsFor = (lang: Lang): Texts => (lang === 'es' ? es : en);
