import { sentFile } from '../sent-file';
import { connectionTexts, type ConnectionLang } from '../texts';

/** The sentence of a server's error code, with its figures; null when this does not say that code, and the server's own sentence is all there is. */
export function codeWords(code: string | undefined, values: Readonly<Record<string, unknown>> | undefined, lang: ConnectionLang): string | null {
  const t = connectionTexts(lang).codes;
  const gb = (mb: unknown): string | null => (typeof mb === 'number' ? `${(mb / 1024).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB` : null);
  if (code === 'memory') {
    const needed = gb(values?.['needed_mb']);
    const free = gb(values?.['free_mb']);
    return needed && free ? t.memoryFigures.replace('{needed}', needed).replace('{free}', free) : t.memory;
  }
  if (code === 'file_unreadable') {
    if (!values?.['file']) return t.fileUnnamed;
    const { name, video } = sentFile(values['file']);
    return name ? t.file_unreadable.replace('{file}', () => name) : video ? t.videoUnnamed : t.photoUnnamed;
  }
  if (code === 'gpu_plan') return planWords(values, lang);
  if (code === 'fixed_tempo') return tempoWords(values, lang);
  if (code === 'not_installed' && typeof values?.['name'] === 'string') return missingWords(values, lang);
  if (code === 'engine_unavailable') return engineWords(values, lang);
  // the other keys of the texts are not codes of the server
  if (code === undefined || ['memoryFigures', 'fileUnnamed', 'photoUnnamed', 'videoUnnamed'].includes(code)) return null;
  if (!Object.hasOwn(t, code)) return null;
  // a sentence with figures the server did not send is not said: its own is
  let missing = false;
  const said = (t as Record<string, string>)[code].replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values?.[name];
    missing ||= typeof value !== 'number' && typeof value !== 'string';
    return String(value);
  });
  return missing ? null : said;
}

/** How the cards share the work, said by the reason of the plan; a remark about a card comes as `detail`, which is the server's and is shown under it. */
function planWords(values: Readonly<Record<string, unknown>> | undefined, lang: ConnectionLang): string | null {
  const t = connectionTexts(lang).plan;
  const reason = values?.['reason'];
  if (typeof reason === 'string') return Object.hasOwn(t.why, reason) ? t.why[reason] : null;
  return typeof values?.['detail'] === 'string' ? t.remark : null;
}

function tempoWords(values: Readonly<Record<string, unknown>> | undefined, lang: ConnectionLang): string | null {
  const t = connectionTexts(lang).plan;
  if (typeof values?.['detail'] === 'string') return t.songUnread;
  const start = values?.['start_seconds'];
  const song = values?.['song_seconds'];
  if (typeof start !== 'number' || typeof song !== 'number') return null;
  const seconds = (n: number) => n.toLocaleString(lang, { maximumFractionDigits: 1 });
  return t.pastSong.replace('{start}', seconds(start)).replace('{song}', seconds(song));
}

function missingWords(values: Readonly<Record<string, unknown>>, lang: ConnectionLang): string {
  const t = connectionTexts(lang).lack;
  const name = String(values['name']);
  const kind = values['kind'];
  const said = (kind === 'program' || kind === 'model' || kind === 'service' || kind === 'voice' ? t[kind] : t.other).replace('{name}', () => name);
  const command = values['command'];
  return typeof command === 'string' ? `${said} ${t.command.replace('{command}', () => command)}` : said;
}

function engineWords(values: Readonly<Record<string, unknown>> | undefined, lang: ConnectionLang): string | null {
  const t = connectionTexts(lang).lack;
  const engine = values?.['engine'];
  if (typeof engine !== 'string') return null;
  const why = knownWhy(values, lang);
  return (why ? t.engine.replace('{why}', why) : t.engineUnsaid).replace('{engine}', () => engine);
}

const knownWhy = (values: Readonly<Record<string, unknown>> | undefined, lang: ConnectionLang): string | undefined => {
  const why = connectionTexts(lang).lack.why;
  const reason = values?.['reason'];
  return typeof reason === 'string' && Object.hasOwn(why, reason) ? why[reason] : undefined;
};

/** Whether our sentence for a code says all the server's does, so that its own need not be shown under it. */
export function saysWhole(code: string | undefined, values: Readonly<Record<string, unknown>> | undefined): boolean {
  if (code === 'not_installed') return typeof values?.['name'] === 'string' && typeof values['command'] === 'string';
  if (code === 'engine_unavailable') return knownWhy(values, 'en') !== undefined;
  // `detail` among the figures says why, which our sentence does not
  return typeof values?.['detail'] !== 'string';
}
