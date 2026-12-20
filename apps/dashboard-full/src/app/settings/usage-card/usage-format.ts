import { activeLang } from '../../core/language';
import { fmtNumber, fmtPct, fmtSeconds } from '../../shared/charts/chart-math';

/** What a cost with no price says: never 0, which would pass for a free call. */
export const noPrice = (): string => $localize`:@@usage.noPrice:No price`;

/** USD with the digits a small cost needs: four below a dollar, two from a dollar on, none for a local model's 0. */
export function usd(n: number): string {
  const digits = n === 0 ? 0 : Math.abs(n) >= 1 ? 2 : 4;
  return new Intl.NumberFormat(activeLang(), { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** A cost as the tiles, charts and tables draw it: money, or "No price" when the server has none. */
export const cost = (n: number | null | undefined): string => (n === null || n === undefined ? noPrice() : usd(n));

/** A whole number of tokens or calls. */
export const count = (n: number): string => fmtNumber(n, 0);

/** Milliseconds as a readable time. */
export const time = (ms: number): string => fmtSeconds(ms / 1000);

export const percent = (n: number): string => fmtPct(n, 1);

/** The day `ago` days back from `from`, as `YYYY-MM-DD` in the local calendar. */
export function dayAgo(ago: number, from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - ago);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The name of a task of the language models (`assistant`, `describe_image`…); an unknown one is shown as the server wrote it. */
export function taskLabel(task: string): string {
  switch (task) {
    case 'assistant':
      return $localize`:@@usage.task.assistant:Assistant`;
    case 'describe_image':
      return $localize`:@@usage.task.describeImage:Describe a picture`;
    case 'describe_video':
      return $localize`:@@usage.task.describeVideo:Describe a video`;
    case 'quality':
      return $localize`:@@usage.task.quality:Quality check`;
    case 'motion_graphics':
      return $localize`:@@usage.task.motionGraphics:Motion graphics`;
    case 'provider_test':
      return $localize`:@@usage.task.providerTest:Provider test`;
    case 'other':
      return $localize`:@@usage.task.other:Other`;
    default:
      return task;
  }
}

/** What each result of the compression is called (`shrunk`, `not_shrunk`, `down`, `refused`, `too_large`); an unknown one is shown as the server wrote it. */
export function resultLabel(key: string): string {
  switch (key) {
    case 'shrunk':
      return $localize`:@@usage.result.shrunk:Shrunk`;
    case 'not_shrunk':
      return $localize`:@@usage.result.notShrunk:Not smaller`;
    case 'down':
      return $localize`:@@usage.result.down:Service down`;
    case 'refused':
      return $localize`:@@usage.result.refused:Refused`;
    case 'too_large':
      return $localize`:@@usage.result.tooLarge:Too large`;
    default:
      return key;
  }
}
