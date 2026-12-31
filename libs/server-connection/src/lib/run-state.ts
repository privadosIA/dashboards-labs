import { connectionTexts, type ConnectionLang } from './texts';

/** The state of a run in the language of the screen: the one place that says it. A state this does not know is shown as it came. */
export function runStateWords(state: string, lang: ConnectionLang): string {
  const words: Readonly<Record<string, string>> = connectionTexts(lang).runState;
  return Object.hasOwn(words, state) ? words[state] : state;
}
