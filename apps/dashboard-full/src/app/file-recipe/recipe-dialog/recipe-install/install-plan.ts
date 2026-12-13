import { CatalogEntry, ImportInstallLicence, ImportInstallRequest, ImportInstallItem, ImportInstallPlan } from '../../../core/api.models';
import { APP_CLIENT } from '../../../core/app-client';

/** What identifies an item of the plan on screen and in the sets of decisions: the catalog entry, or the name of a file outside the catalog. */
export const itemKey = (item: ImportInstallItem): string => `${item.kind}:${item.id || item.name}`;

/** The addresses an item downloads from: only a file outside the catalog has one. */
export const urlsOf = (item: ImportInstallItem): string[] => (item.files ?? []).map((f) => f.url).filter((u): u is string => !!u);

/** An item the person has to confirm before its address is followed. */
export const needsConfirm = (item: ImportInstallItem): boolean => !!item.outside && item.action === 'install';

/** The Install button has something to do and the disk is enough. A plan with no `fits` (an older server) is not blocked. */
export const canInstall = (plan: ImportInstallPlan): boolean => plan.install.length > 0 && plan.fits !== false;

/** What goes to `POST /api/import/install`: only the licences the person ticked (and the plan asks for), and only the addresses of the items they confirmed, as the plan lists them (a Hugging Face
 *  page the person typed is the file's address there). No `urls`: the server keeps the plan made again with the addresses given, under the same id. Nothing is pre-filled. */
export function installRequest(installId: string, plan: ImportInstallPlan, accepted: ReadonlySet<string>, confirmed: ReadonlySet<string>): ImportInstallRequest {
  const asked = new Set((plan.licences ?? []).map((l) => l.id));
  return {
    install_id: installId,
    accept_licences: [...accepted].filter((id) => asked.has(id)),
    confirm_urls: plan.install.filter((i) => confirmed.has(itemKey(i))).flatMap(urlsOf),
    client: APP_CLIENT,
  };
}

/** What the person typed is something the server can follow: an `http:` or `https:` address with a host. Anything else is told before sending; the rest (the host, the format) is the server's to judge. */
export function isHttpAddress(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname;
  } catch {
    return false;
  }
}

/** What the person reads of a licence of the plan: the terms the plan carries, put in the shape the licence dialog takes (named after what needs it). Null from a server that sends none. */
export function entryOfTerms(licence: ImportInstallLicence): CatalogEntry | null {
  if (!licence.terms) return null;
  const name = licence.items.join(', ') || licence.terms.name || licence.id;
  return { id: licence.id, name, licence_id: licence.id, licence: { ...licence.terms, id: licence.id } } as unknown as CatalogEntry;
}

/** The catalog entry whose licence is `licenceId`, preferring the one of an item the plan installs under that licence. */
export function entryOfLicence(entries: CatalogEntry[], plan: ImportInstallPlan, licenceId: string): CatalogEntry | undefined {
  const same = entries.filter((e) => (e.licence?.id ?? e.licence_id) === licenceId);
  const wanted = new Set(plan.install.filter((i) => i.licence === licenceId).map((i) => i.id));
  return same.find((e) => wanted.has(e.id)) ?? same[0];
}

/** How the result runs on this machine: an icon and a word, never the colour alone. Nothing when the server did not say. */
export function verdictView(verdict: string | undefined): { icon: string; text: string } | null {
  switch (verdict) {
    case undefined:
    case '':
      return null;
    case 'yes':
      return { icon: 'check_circle', text: $localize`:@@recipe.install.verdict.yes:It should run well on this machine.` };
    case 'tight':
      return { icon: 'warning', text: $localize`:@@recipe.install.verdict.tight:It will run, but this machine is tight for it.` };
    case 'no':
      return { icon: 'block', text: $localize`:@@recipe.install.verdict.no:It will not run on this machine.` };
    default:
      return { icon: 'info', text: verdict };
  }
}
