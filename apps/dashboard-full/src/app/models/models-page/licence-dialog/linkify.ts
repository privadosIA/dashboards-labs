/** A piece of a sentence: plain text, or text that is a web address (`href`). */
export interface TextPart {
  text: string;
  href?: string;
}

const ADDRESS = /https?:\/\/[^\s<>"']+/g;
const TRAILING = /[.,;:!?)\]]+$/;

/**
 * Splits a sentence of the server into plain text and http(s) addresses, so the dialog can link them without ever binding the server's text as
 * HTML. The punctuation that closes a sentence after an address stays outside the link; any other scheme stays plain text.
 */
export function linkify(sentence: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of sentence.matchAll(ADDRESS)) {
    const href = match[0].replace(TRAILING, '');
    if (!href) continue;
    if (match.index > from) parts.push({ text: sentence.slice(from, match.index) });
    parts.push({ text: href, href });
    from = match.index + href.length;
  }
  if (from < sentence.length) parts.push({ text: sentence.slice(from) });
  return parts;
}
