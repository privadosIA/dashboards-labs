import type { AssetEntry, CatalogEntry, CatalogLicence, ModelFit, ModelFitReason, ModelFitStatus } from '../../core/api.models';
import { activeLang } from '../../core/language';

/** What the page shows of a state: an icon and a word, never a colour alone. */
export interface FitView {
  status: ModelFitStatus;
  icon: string;
}

const ICON: Record<ModelFitStatus, string> = { ready: 'check_circle', tight: 'warning', unfit: 'block', unknown: 'help' };
export const fitIcon = (status: ModelFitStatus): string => ICON[status] ?? 'help';

/** Order of the states in a list: what works first, what nobody knows, what will not run last. */
const RANK: Record<ModelFitStatus, number> = { ready: 0, tight: 1, unknown: 2, unfit: 3 };
export const fitRank = (fit: ModelFit | undefined): number => (fit ? (RANK[fit.status] ?? 2) : 0);

/**
 * The state in a word, for one that is installed (`installed`) or one that is not. When one reason says it all (a single reason besides the licence, and one with a word of its own) the
 * word names it: «Installed · short of RAM» tells more than «will not run here». With several, the word is the state's and the reasons go below it.
 */
export function fitWord(status: ModelFitStatus, installed: boolean, reasons: readonly ModelFitReason[] = []): string {
  const own = reasons.filter((r) => r.code !== 'licence_unaccepted');
  const code = own.length === 1 ? own[0].code : '';
  if (installed) {
    switch (code) {
      case 'no_ram':
        return $localize`:@@fit.installed.noRam:Installed · short of RAM`;
      case 'ram_advised':
        return $localize`:@@fit.installed.ramAdvised:Installed · may be short of RAM`;
      case 'missing_program':
        return $localize`:@@fit.installed.missingProgram:Installed · its program is missing`;
      case 'no_vram':
        return $localize`:@@fit.installed.noVram:Installed · does not fit on the card`;
      case 'incomplete_files':
      case 'missing_files':
        return $localize`:@@fit.installed.incomplete:Installed · incomplete`;
    }
    switch (status) {
      case 'ready':
        return $localize`:@@fit.installed.ready:Installed · ready`;
      case 'tight':
        return $localize`:@@fit.installed.tight:Installed · tight`;
      case 'unfit':
        return $localize`:@@fit.installed.unfit:Installed · will not run here`;
      default:
        return $localize`:@@fit.installed.unknown:Installed · nobody knows if it runs`;
    }
  }
  switch (code) {
    case 'no_ram':
      return $localize`:@@fit.noRam:Short of RAM on this machine`;
    case 'ram_advised':
      return $localize`:@@fit.ramAdvised:May be short of RAM on this machine`;
    case 'missing_program':
      return $localize`:@@fit.missingProgram:Its program is missing`;
    case 'no_vram':
      return $localize`:@@fit.noVram:Does not fit on the card`;
    case 'incomplete_files':
    case 'missing_files':
      return $localize`:@@fit.incomplete:Incomplete`;
  }
  switch (status) {
    case 'ready':
      return $localize`:@@fit.ready:Ready on this machine`;
    case 'tight':
      return $localize`:@@fit.tight:Tight on this machine`;
    case 'unfit':
      return $localize`:@@fit.unfit:Will not run on this machine`;
    default:
      return $localize`:@@fit.unknown:Nobody knows if it runs here`;
  }
}

/** The text of a reason in the page's language; the other one when only that one came. */
export function reasonText(reason: ModelFitReason, lang: string = activeLang()): string {
  const t = reason.text;
  return (lang === 'es' ? t.es || t.en : t.en || t.es) ?? '';
}

/** The reasons that say something to the person: every one the server gives, in the order it gives them. */
export const reasonsOf = (fit: ModelFit | undefined): ModelFitReason[] => fit?.reasons ?? [];

/** The `setup_feature` of a `missing_program` reason, which opens the server's setup with that function chosen. */
export function setupLink(reason: ModelFitReason, server = ''): string | null {
  if (reason.code !== 'missing_program') return null;
  const feature = reason.detail?.['setup_feature'];
  return typeof feature === 'string' && feature ? `${server}/setup/#feature=${encodeURIComponent(feature)}` : null;
}

/** The id of the licence of a `licence_unaccepted` reason, or null. */
export function unacceptedLicenceId(fit: ModelFit | undefined): string | null {
  const r = reasonsOf(fit).find((x) => x.code === 'licence_unaccepted');
  const id = r?.detail?.['licence_id'];
  return typeof id === 'string' && id ? id : null;
}

/** Whether a reason is `no_age_judge`, which is fixed in Settings > Assistant. */
export const isAgeJudge = (reason: ModelFitReason): boolean => reason.code === 'no_age_judge';

/** Keeps the order the server gave inside each state, and puts the states in the order of `RANK`: nothing jumps when one changes. */
export function orderByFit<T>(items: readonly T[], fitOf: (item: T) => ModelFit | undefined): T[] {
  return items.map((item, i) => ({ item, i })).sort((a, b) => fitRank(fitOf(a.item)) - fitRank(fitOf(b.item)) || a.i - b.i).map((x) => x.item);
}

/** Whether a model works on this machine: `ready` or `tight`. One with no state is taken as working (an older server). */
export const worksHere = (fit: ModelFit | undefined): boolean => !fit || fit.status === 'ready' || fit.status === 'tight';

/** What commercial use says, in words; null when the licence says nothing. */
export function commercialWord(licence: Pick<CatalogLicence, 'commercial'> | undefined): { icon: string; text: string } | null {
  switch (licence?.commercial) {
    case 'yes':
      return { icon: 'check_circle', text: $localize`:@@fit.commercial.yes:Commercial use: yes` };
    case 'conditions':
      return { icon: 'rule', text: $localize`:@@fit.commercial.conditions:Commercial use: with conditions` };
    case 'no':
      return { icon: 'block', text: $localize`:@@fit.commercial.no:Commercial use: no` };
    case 'unknown':
      return { icon: 'help', text: $localize`:@@fit.commercial.unknown:Commercial use: not confirmed` };
    default:
      return null;
  }
}

/** The licence an installed file or a catalog entry carries, when its acceptance is asked. */
export const licenceOf = (item: Pick<AssetEntry | CatalogEntry, 'licence'>): CatalogLicence | undefined => (item.licence?.id ? item.licence : undefined);
