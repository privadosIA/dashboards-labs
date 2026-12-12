/** Whether the file at `url` is one the server writes a recipe in (a PNG or an MP4): the other files, songs and models, have nothing to strip. */
export function carriesRecipe(url: string): boolean {
  return /\.(png|mp4)$/i.test(url.split(/[?#]/)[0]);
}

/** The URL of a picture or a video of a project without its recipe: the same address with `strip=true`, after whatever query it has (the media ticket). */
export function stripUrl(url: string): string {
  const hash = url.indexOf('#');
  const base = hash >= 0 ? url.slice(0, hash) : url;
  const tail = hash >= 0 ? url.slice(hash) : '';
  return `${base}${base.includes('?') ? '&' : '?'}strip=true${tail}`;
}
