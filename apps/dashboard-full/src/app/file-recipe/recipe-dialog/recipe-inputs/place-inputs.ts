import { dump, load } from 'js-yaml';

import { RecipeInput } from '../../../core/api.models';

/** The pictures the person gave, by the position of the input in `inputs`. */
export type GivenPictures = Readonly<Record<number, File>>;

/** The picture formats a card takes, and how big one may be. */
export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const PICTURE_MAX_BYTES = 10 * 1024 * 1024;

/** The scene field a role is written in; undefined for a role a scene has no single field for (`reference`, `input_pictures`, `input_video`). */
export function fieldOf(role: string): 'init_image' | 'image' | 'end_image' | undefined {
  switch (role) {
    case 'init_image':
      return 'init_image';
    case 'first_frame':
      return 'image';
    case 'last_frame':
      return 'end_image';
    default:
      return undefined;
  }
}

/** A role in words; one the page does not know is shown as the server wrote it. */
export function roleName(role: string): string {
  switch (role) {
    case 'init_image':
      return $localize`:@@recipe.inputs.role.init:Starting picture`;
    case 'first_frame':
      return $localize`:@@recipe.inputs.role.first:First frame`;
    case 'last_frame':
      return $localize`:@@recipe.inputs.role.last:Last frame`;
    case 'reference':
      return $localize`:@@recipe.inputs.role.reference:Reference picture`;
    case 'input_pictures':
      return $localize`:@@recipe.inputs.role.pictures:Input pictures`;
    case 'input_video':
      return $localize`:@@recipe.inputs.role.video:Input video`;
    default:
      return role;
  }
}

const extensionOf = (file: Pick<File, 'type' | 'name'>): string => (file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png');

/**
 * The name a picture is uploaded with: the one the file recorded when it is a plain picture name, else the role, always with the extension of what is uploaded.
 * The position keeps two pictures of the same role apart.
 */
export function sourceNameOf(input: RecipeInput, file: Pick<File, 'type' | 'name'>, index: number): string {
  const recorded = (input.name ?? '').split(/[\\/]/).pop() ?? '';
  const stem = recorded.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return `${stem || `${input.role || 'picture'}-${index + 1}`}.${extensionOf(file)}`;
}

/** A picture that is in the project's sources: the role it has and the name it was stored with. */
export interface StoredPicture {
  role: string;
  name: string;
}

/**
 * The definition with the pictures written in its scene: each role in its field, with the name of the file in the sources. What cannot be written comes back in
 * `unplaced`: a role with no field, a second picture for a field already taken, and a last frame without the first one (the server refuses an `end_image` when the
 * scene has no picture of its own). `changed` is false when nothing was written, and then the yaml is the one given.
 */
export function placePictures(yaml: string, stored: StoredPicture[]): { yaml: string; changed: boolean; unplaced: StoredPicture[] } {
  const unplaced: StoredPicture[] = [];
  let doc: unknown;
  try {
    doc = load(yaml);
  } catch {
    return { yaml, changed: false, unplaced: [...stored] };
  }
  const scene = (doc as { scenes?: unknown[] } | null)?.scenes?.[0] as Record<string, unknown> | undefined;
  if (!scene || typeof scene !== 'object') return { yaml, changed: false, unplaced: [...stored] };
  const hasFirst = stored.some((p) => fieldOf(p.role) === 'image') || typeof scene['image'] === 'string';
  let changed = false;
  const taken = new Set<string>();
  for (const picture of stored) {
    const field = fieldOf(picture.role);
    if (!field || taken.has(field) || (field === 'end_image' && !hasFirst)) {
      unplaced.push(picture);
      continue;
    }
    scene[field] = picture.name;
    taken.add(field);
    changed = true;
  }
  return { yaml: changed ? dump(doc, { lineWidth: -1 }) : yaml, changed, unplaced };
}
