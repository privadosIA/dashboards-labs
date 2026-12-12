/** The kinds of file Veritmo reads (by their content, not by their name): pictures, videos, songs and 3D models. The server has the last word; this is what the file chooser offers. */
export const OPENABLE_EXTENSIONS = ['png', 'webp', 'mp4', 'mov', 'webm', 'mkv', 'mp3', 'wav', 'flac', 'ogg', 'opus', 'glb'] as const;

/** The `accept` of a file input that chooses a file to open. */
export const OPENABLE_ACCEPT = OPENABLE_EXTENSIONS.map((e) => `.${e}`).join(',');

const PICTURES = ['png', 'webp'];
const SONGS = ['mp3', 'wav', 'flac', 'ogg', 'opus'];
const VIDEOS = ['mp4', 'mov', 'webm', 'mkv'];

const extensionOf = (file: Pick<File, 'name'>): string => /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? '';

export const isPictureFile = (file: Pick<File, 'name' | 'type'>): boolean => file.type === 'image/png' || file.type === 'image/webp' || PICTURES.includes(extensionOf(file));

export const isSongFile = (file: Pick<File, 'name' | 'type'>): boolean => file.type.startsWith('audio/') || SONGS.includes(extensionOf(file));

/** The icon of a file that has nothing to show of itself. */
export function iconOfFile(file: Pick<File, 'name' | 'type'>): string {
  if (isSongFile(file)) return 'music_note';
  if (file.type.startsWith('video/') || VIDEOS.includes(extensionOf(file))) return 'movie';
  if (extensionOf(file) === 'glb') return 'view_in_ar';
  return 'draft';
}
