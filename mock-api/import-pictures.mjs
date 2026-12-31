// The pictures of a dataset import (`pictures` of `POST /api/import/preview` and `/confirm`): the ones a scene of a take starts from (`Image:`,
// `Edit from:`, `Refresh:`), by file name, in base64. The preview only checks the names and reports what is missing or unused; the confirmation
// writes them to the project's `sources/` (here, a map in memory: a restart forgets them) and refuses a scene that names one that is not there.

const MOST = 20;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|webp)$/i;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** What is wrong with the `pictures` of a request, in the server's words, or null: an object of at most 20 files with plain picture names and base64 content. */
export function picturesProblem(pictures) {
  if (pictures === undefined) return null;
  if (!pictures || typeof pictures !== 'object' || Array.isArray(pictures)) return 'pictures: an object of files by name';
  const names = Object.keys(pictures);
  if (names.length > MOST) return `pictures has ${names.length} files, the most is ${MOST}`;
  for (const name of names) {
    if (!NAME.test(name)) return `picture name "${name}" must be a plain file name ending in .png, .jpg, .jpeg or .webp`;
    const text = pictures[name];
    if (typeof text !== 'string' || text.length % 4 !== 0 || !BASE64.test(text)) return `the picture ${name} is not base64`;
    if (!text) return `the picture ${name} is empty`;
  }
  return null;
}

/** The pictures a list of scenes names (`Image:`, `Edit from:`, `Refresh:`), each with the first scene that does. */
export const namedPictures = (scenes) => {
  const named = new Map();
  for (const { id, image, retouch, refresh } of scenes) for (const name of [image, retouch, refresh]) if (name && !named.has(name)) named.set(name, id);
  return named;
};

/** The warnings of the preview: a picture a scene names that is not given (the confirmation refuses it), and one no scene names. */
export function pictureWarnings(scenes, given) {
  const named = namedPictures(scenes);
  return [
    ...[...named.keys()].filter((name) => !(name in given)).map((name) => `a scene starts from the picture ${name}, which is not in pictures: the confirmation refuses it`),
    ...Object.keys(given).filter((name) => !named.has(name)).sort().map((name) => `the picture ${name} is not named by any scene (Image, Edit from or Refresh line): it is kept in the sources`),
  ];
}

const stored = new Map();
/** The pictures kept in the sources of a project, by name. */
export const picturesOf = (project) => {
  if (!stored.has(project)) stored.set(project, {});
  return stored.get(project);
};
/** Writes the pictures of a confirmation to the project's sources. */
export const storePictures = (project, pictures) => Object.assign(picturesOf(project), pictures);
