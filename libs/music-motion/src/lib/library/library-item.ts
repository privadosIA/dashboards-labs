import type { DfFormSchema } from '@core/dynamic-forms';
import type { LibraryItemDetail, LibraryItemInput, LibraryKind } from '@lab/animation-core';

import type { Texts } from '../core/texts';
import { paint, withExpression, type PreviewMode } from './paint';

type Node = DfFormSchema['fields'][number];

export const LIBRARY_KINDS: readonly LibraryKind[] = ['character', 'background'];

/** The kind a route names (`character` or `background`), or `null` for anything else. */
export const kindOf = (value: string | null | undefined): LibraryKind | null => (LIBRARY_KINDS as readonly (string | null | undefined)[]).includes(value) ? (value as LibraryKind) : null;

/** The key of the form field that holds the text of the n-th drawing the manifest names. */
export const drawingKey = (index: number): string => `drawing${index}`;

const POSE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">\n  <rect x="40" y="60" width="120" height="200" rx="40" fill="#8899aa"/>\n  <circle cx="100" cy="50" r="36" fill="#aabbcc"/>\n</svg>';
const BACKGROUND_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">\n  <rect width="1280" height="720" fill="#223344"/>\n</svg>';

/** What a new item starts from: a manifest the server accepts once it has a name, and a drawing for each file it names. */
export function templateOf(kind: LibraryKind): { manifest: string; files: Record<string, string> } {
  if (kind === 'background') {
    return { manifest: JSON.stringify({ version: 1, name: 'my-background', description: '', file: 'background.svg' }, null, 2), files: { 'background.svg': BACKGROUND_SVG } };
  }
  const manifest = {
    version: 1,
    name: 'my-character',
    description: '',
    width: 200,
    height: 300,
    anchor: { x: 0.5, y: 1 },
    default_pose: 'idle',
    default_expression: 'neutral',
    expressions: ['neutral'],
    poses: { idle: 'idle.svg' },
  };
  return { manifest: JSON.stringify(manifest, null, 2), files: { 'idle.svg': POSE_SVG } };
}

/**
 * The manifest of an item read back to be edited. The server answers a character with its poses as pose and drawing (not the manifest it was
 * made from), so each pose is written as `<pose>.svg`, the way the program's own items are; this is the one place the dashboard knows the folder layout.
 */
export function manifestOf(kind: LibraryKind, item: LibraryItemDetail): Record<string, unknown> {
  if (kind === 'background') return { version: 1, name: item.name, description: item.description, file: 'background.svg' };
  const poses = Object.keys(item.drawings);
  return {
    version: 1,
    name: item.name,
    description: item.description,
    width: item.width,
    height: item.height,
    anchor: item.anchor,
    default_pose: item.defaultPose,
    default_expression: item.defaultExpression,
    expressions: [...(item.expressions ?? [])],
    poses: Object.fromEntries(poses.map((p) => [p, `${p}.svg`])),
  };
}

/** The files of an item read back, by the names `manifestOf` gave them. */
export function filesOf(kind: LibraryKind, item: LibraryItemDetail): Record<string, string> {
  return kind === 'background' ? { 'background.svg': item.drawings['background'] ?? '' } : Object.fromEntries(Object.entries(item.drawings).map(([pose, text]) => [`${pose}.svg`, text]));
}

/** The manifest as an object, or `null` when the text is not a JSON object. */
export function readManifest(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The names of the drawing files a manifest names, each once and in order (`[]` for one that names none), or `null` when the text is not JSON. */
export function fileNames(kind: LibraryKind, manifestText: string): string[] | null {
  const m = readManifest(manifestText);
  if (!m) return null;
  const poses = m['poses'];
  const named = kind === 'background' ? [m['file']] : poses && typeof poses === 'object' && !Array.isArray(poses) ? Object.values(poses) : [];
  return [...new Set(named.filter((n): n is string => typeof n === 'string' && n.length > 0))];
}

/** What is sent: the manifest and, for each file it names, the text typed for it (an empty one goes empty, so that the server says what is wrong). `null` when the manifest is not JSON. */
export function inputOf(kind: LibraryKind, model: Readonly<Record<string, unknown>>): LibraryItemInput | null {
  const text = String(model['manifest'] ?? '');
  const manifest = readManifest(text);
  const names = fileNames(kind, text);
  if (!manifest || !names) return null;
  return { manifest, files: Object.fromEntries(names.map((name, i) => [name, String(model[drawingKey(i)] ?? '')])) };
}

/** The schema with a textarea for each drawing the manifest names, after the manifest. */
export function withDrawings(schema: DfFormSchema, names: readonly string[], t: Texts['library']['editor']): DfFormSchema {
  const fields = names.map((name, i): Node => ({ key: drawingKey(i), type: 'textarea', label: t.drawing(name), props: { rows: 8 } }) as Node);
  return { ...schema, fields: [...schema.fields, ...fields] };
}

const LOOKS_LIKE_SVG = /<svg[\s>/]/i;

/** What a picture is painted with: the colours of the default design in a mode, and the expression to show (the drawing's own when none). */
export interface PictureOptions {
  readonly mode?: PreviewMode;
  readonly expression?: string;
}

/**
 * The address a drawing is shown from: an `<img>` of the text as a `data:` URI, never markup in the page, so that a script in it cannot run. The text is painted with the colours of a piece first,
 * so that a drawing that uses them is not a silhouette. `null` for a text that is not an SVG.
 */
export function pictureOf(svg: string, { mode = 'dark', expression }: PictureOptions = {}): string | null {
  if (!LOOKS_LIKE_SVG.test(svg)) return null;
  const shown = paint(expression ? withExpression(svg, expression) : svg, mode);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(shown)}`;
}
