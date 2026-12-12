import type { LibraryCharacter, LibraryItem, LibraryItemDetail, LibraryItemInput, LibraryKind } from '@lab/animation-core';

/** What the in-memory library keeps of one item of the person's: the manifest and the text of each file, as they were sent. */
export interface StoredLibraryItem {
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly files: Readonly<Record<string, string>>;
}

/** A name the library accepts: lower case letters, digits and hyphens. */
export const LIBRARY_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The words the server uses for each kind. */
export const kindWord = (kind: LibraryKind): string => (kind === 'character' ? 'character' : 'background');

/** A plain drawing for what comes with the program: a labelled shape, enough to see where the editor places it. */
const poseSvg = (name: string, pose: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300"><rect x="40" y="60" width="120" height="200" rx="40" fill="#8899aa"/><circle cx="100" cy="50" r="36" fill="#aabbcc"/><text x="100" y="160" font-size="18" text-anchor="middle" fill="#101018">${name} ${pose}</text></svg>`;
const backgroundSvg = (name: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720"><rect width="1280" height="720" fill="#223344"/><text x="640" y="360" font-size="48" text-anchor="middle" fill="#ddeeff">${name}</text></svg>`;

/** What comes with the program: the character and the background of the shared fixtures, read-only. */
export const BUILTIN_CHARACTERS: readonly (LibraryCharacter & { readonly drawings: Readonly<Record<string, string>> })[] = [
  { name: 'bot', description: 'A small round robot', poses: ['idle', 'wave'], expressions: ['neutral', 'happy'], source: 'builtin', drawings: { idle: poseSvg('bot', 'idle'), wave: poseSvg('bot', 'wave') } },
];
export const BUILTIN_BACKGROUNDS: readonly (LibraryItem & { readonly drawing: string })[] = [{ name: 'stage', description: 'A plain stage floor', source: 'builtin', drawing: backgroundSvg('stage') }];

/** What the library checks of one drawing: a plain SVG with no script, no `foreignObject`, no event handler and nothing loaded from outside. */
export function drawingProblems(file: string, text: unknown): string[] {
  if (typeof text !== 'string' || !/<svg[\s>/]/i.test(text)) return [`${file}: not an SVG drawing`];
  const out: string[] = [];
  if (/<script[\s>/]/i.test(text)) out.push(`${file}: it has a script`);
  if (/<foreignObject[\s>/]/i.test(text)) out.push(`${file}: it has a foreignObject`);
  if (/\son[a-z]+\s*=/i.test(text)) out.push(`${file}: it has an event handler`);
  const bare = text.replace(/xmlns(:\w+)?\s*=\s*["'][^"']*["']/gi, '');
  if (/(?:href|src)\s*=\s*(?:["']\s*)?(?:https?:)?\/\//i.test(bare) || /url\(\s*(?:["']\s*)?(?:https?:)?\/\//i.test(text)) out.push(`${file}: it loads something from outside`);
  return out;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** What is wrong with the manifest and the files of an item (`[]` when nothing): the same checks for a character and a background, one problem to a line. */
export function libraryProblems(kind: LibraryKind, input: LibraryItemInput): string[] {
  const m = input.manifest as Record<string, unknown>;
  const files = input.files ?? {};
  const out: string[] = [];
  if (typeof m['name'] !== 'string' || !LIBRARY_NAME.test(m['name'])) out.push('manifest: name must be lowercase letters, digits and hyphens');
  if (!(Number.isInteger(m['version']) && (m['version'] as number) >= 1)) out.push('manifest: version must be 1 or more');
  let named: string[];
  if (kind === 'character') {
    const whole = (n: unknown): boolean => Number.isInteger(n) && (n as number) > 0;
    if (!(whole(m['width']) && whole(m['height']))) out.push('manifest: width and height are whole numbers above 0');
    const anchor = m['anchor'];
    const fraction = (n: unknown): boolean => typeof n === 'number' && n >= 0 && n <= 1;
    if (!(isObject(anchor) && fraction(anchor['x']) && fraction(anchor['y']))) out.push('manifest: anchor is { x, y }, each between 0 and 1 (a fraction of the drawing)');
    const poses = isObject(m['poses']) ? m['poses'] : null;
    if (!poses || !Object.keys(poses).length) out.push('manifest: poses is an object of pose name and file, with at least one');
    const expressions = m['expressions'];
    if (!Array.isArray(expressions) || !expressions.length) out.push('manifest: expressions is a list with at least one');
    if (poses && !(String(m['default_pose']) in poses)) out.push('manifest: default_pose is not one of the poses');
    if (Array.isArray(expressions) && !expressions.includes(m['default_expression'])) out.push('manifest: default_expression is not one of the expressions');
    named = poses ? Object.values(poses).map(String) : [];
  } else {
    if (typeof m['file'] !== 'string' || !m['file']) out.push('manifest: file is the name of the drawing');
    named = typeof m['file'] === 'string' && m['file'] ? [m['file']] : [];
  }
  for (const f of named) if (!(f in files)) out.push(`${f}: named by the manifest but not sent`);
  for (const f of Object.keys(files)) if (!named.includes(f)) out.push(`${f}: sent but not named by the manifest`);
  for (const f of named) if (f in files) out.push(...drawingProblems(f, files[f]));
  return out;
}

/** An item of the person's as the list shows it. */
export function listed(kind: 'character', item: StoredLibraryItem): LibraryCharacter;
export function listed(kind: 'background', item: StoredLibraryItem): LibraryItem;
export function listed(kind: LibraryKind, item: StoredLibraryItem): LibraryItem | LibraryCharacter;
export function listed(kind: LibraryKind, item: StoredLibraryItem): LibraryItem | LibraryCharacter {
  const m = item.manifest;
  const base = { name: String(m['name']), description: typeof m['description'] === 'string' ? m['description'] : '', source: 'user' as const };
  return kind === 'character' ? { ...base, poses: Object.keys(m['poses'] as object), expressions: [...(m['expressions'] as string[])] } : base;
}

/** An item of the person's as it is read back: its drawings as text, by pose (a character) or `background`. */
export function detailOf(kind: LibraryKind, item: StoredLibraryItem): LibraryItemDetail {
  const m = item.manifest;
  const entry = listed(kind, item);
  if (kind === 'background') return { ...entry, drawings: { background: item.files[String(m['file'])] ?? '' } };
  const poses = m['poses'] as Record<string, string>;
  const anchor = m['anchor'] as { x: number; y: number };
  return {
    ...entry,
    width: m['width'] as number,
    height: m['height'] as number,
    anchor: { x: anchor.x, y: anchor.y },
    defaultPose: String(m['default_pose']),
    defaultExpression: String(m['default_expression']),
    drawings: Object.fromEntries(Object.entries(poses).map(([pose, file]) => [pose, item.files[file] ?? ''])),
  };
}

/** What comes with the program, read back like the server does. */
export function builtinDetail(kind: LibraryKind, name: string): LibraryItemDetail | undefined {
  if (kind === 'background') {
    const b = BUILTIN_BACKGROUNDS.find((x) => x.name === name);
    return b ? { name: b.name, description: b.description, source: 'builtin', drawings: { background: b.drawing } } : undefined;
  }
  const c = BUILTIN_CHARACTERS.find((x) => x.name === name);
  return c ? { name: c.name, description: c.description, source: 'builtin', poses: c.poses, expressions: c.expressions, width: 200, height: 300, anchor: { x: 0.5, y: 1 }, defaultPose: c.poses[0], defaultExpression: c.expressions[0], drawings: { ...c.drawings } } : undefined;
}
