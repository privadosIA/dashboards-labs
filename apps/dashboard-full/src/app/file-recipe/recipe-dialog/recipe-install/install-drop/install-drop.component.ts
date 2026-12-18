import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, TemplateRef, computed, contentChild, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { ImportInstallItem, ImportInstallUnresolved, ImportNeed, ImportSuggestion } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';
import { EnvironmentStore } from '../../../../core/environment.store';
import { formatBytes } from '../../../../shared/format';
import { FIXED_HOSTS } from '../../../../settings/import-hosts-card/import-hosts';
import { FindSite, isHttpAddress } from '../install-plan';

/**
 * What the person is told when the drop is refused: the server's words are only for what it explains better than we can. A file sent by name (the recipe recorded no hash) has no hash to be
 * wrong about: its `422` says what is wrong with the file, and the server's reason is shown.
 */
export function explainDrop(e: unknown, byName = false): { text: string; expired: boolean } {
  const error = e as HttpErrorResponse;
  switch (error.status) {
    case 404:
      return { text: $localize`:@@recipe.drop.expired:This plan has expired: open the file again.`, expired: true };
    case 422:
      if (byName) return { text: error.error?.error?.message ?? $localize`:@@recipe.drop.notWhole:That is not a whole .safetensors or .gguf file, or not the one this plan is waiting for.`, expired: false };
      return { text: $localize`:@@recipe.drop.wrong:That is not the model the file was made with: its hash is not the one the recipe recorded.`, expired: false };
    case 409:
      return { text: error.error?.error?.message ?? $localize`:@@recipe.drop.conflict:This file is not waiting for anything.`, expired: false };
    case 415:
      return { text: $localize`:@@recipe.drop.type:The file could not be sent as it is.`, expired: false };
    case 0:
      return { text: $localize`:@@recipe.drop.network:The server could not be reached, so the file was not sent.`, expired: false };
    default:
      return { text: error.error?.error?.message ?? $localize`:@@recipe.drop.other:The file could not be given to the plan.`, expired: false };
  }
}

/**
 * What the plan could not resolve. A model nobody can download (`drop`) has a field for the address it can be downloaded from (the plan is made again with it, by the parent) and a zone to drop or
 * choose the file the recipe recorded; the server checks its hash, or, when the recipe recorded none, that it is a whole model file (the file then goes by name).
 * What is refused (`none`) is only listed with its reason. The zone takes the drop itself, so the window does not open the file as a recipe.
 * A file that got its address stays in its card, in its place: the card then shows what the parent's template draws for it (the address, the licence, Download and Back).
 */
@Component({
  selector: 'app-install-drop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, NgTemplateOutlet, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule, RouterLink],
  templateUrl: './install-drop.component.html',
  styleUrl: './install-drop.component.scss',
})
export class InstallDropComponent {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly env = inject(EnvironmentStore);

  readonly installId = input.required<string>();
  readonly entries = input.required<ImportInstallUnresolved[]>();
  /** The files that already have an address: each keeps its card, drawn with the template the parent gives as content. */
  readonly resolved = input<ImportInstallItem[]>([]);
  /** The file names in the order the cards were first shown, so a card does not move when its file gets an address. */
  readonly order = input<string[]>([]);
  protected readonly resolvedCard = contentChild(TemplateRef);

  /** One card per file: waiting for an address or a file, or with its address. In the order given first, then whatever is new. */
  protected readonly cards = computed<{ file: string; entry?: ImportInstallUnresolved; item?: ImportInstallItem }[]>(() => {
    const byFile = new Map<string, { file: string; entry?: ImportInstallUnresolved; item?: ImportInstallItem }>();
    for (const entry of this.entries()) byFile.set(entry.file, { file: entry.file, entry });
    for (const item of this.resolved()) byFile.set(item.name, { file: item.name, item });
    const first = this.order().filter((file) => byFile.has(file));
    return [...first, ...[...byFile.keys()].filter((file) => !first.includes(file))].map((file) => byFile.get(file) as { file: string });
  });
  /** The file was given: read it again so the plan loses it. */
  readonly given = output<void>();
  /** The server forgot the plan. */
  readonly expired = output<void>();
  /** An address for the model of this file name, to make the plan again with. */
  readonly addressed = output<{ file: string; url: string }>();
  /** Why the server did not take the address of a file name (`skipped`), or an error of the call. */
  readonly problems = input<Record<string, string>>({});
  /** The plan is being made again. */
  readonly planning = input(false);
  /** What Search found, by file name; a file that was not searched for has no entry. */
  readonly found = input<Readonly<Record<string, ImportNeed>>>({});
  /** The search is running (it goes to Hugging Face and can take a while). */
  readonly finding = input(false);
  /** Why the search itself failed (not an empty answer: that has its `note`). */
  readonly findProblem = input<string | null>(null);
  /** The person pressed Search (on a file or on all of them), with the site they chose: the server answers for every file the plan waits for. */
  readonly search = output<FindSite>();
  /** The person follows the link to where the Civitai key is set: the dialog closes. */
  readonly leave = output<void>();
  /** The person asked for the installed equivalent of a file: a request, never a default. */
  readonly useInstalled = output<{ file: string; catalogId: string }>();

  /** Where Search looks, for every search of this dialog (it is not kept for the next file). */
  protected readonly site = signal<FindSite>('auto');
  /** The public edition does not download from Civitai: it is not offered there (and offered while the edition is not known: the server's `note` says it). */
  protected readonly civitaiOffered = computed(() => !this.env.isPublic());
  /** Whether the Civitai key is set on this server; null while the report is not known. */
  protected readonly civitaiKey = computed(() => this.env.tokens()?.civitai ?? null);
  protected readonly shortHash = (hash: string): string => `${hash.slice(0, 12)}…`;

  constructor() {
    // a choice of Civitai does not stand once the edition is known to be public
    effect(() => {
      if (!this.civitaiOffered() && (this.site() === 'civitai' || this.site() === 'both')) this.site.set('auto');
    });
  }

  /** The files waiting for an address: Search them all is offered when there are two or more. */
  protected readonly waiting = computed(() => this.entries().filter((e) => e.action === 'drop').length);
  protected readonly size = formatBytes;

  /** The hosts the server always follows; the ones the person added in Settings are named in words. */
  protected readonly hosts = FIXED_HOSTS.join(', ');
  protected readonly drafts = signal<Record<string, string>>({});
  /** The address typed is not http(s): told here, nothing is sent. */
  protected readonly notAddress = signal<ReadonlySet<string>>(new Set());

  protected typed(file: string, event: Event): void {
    this.drafts.update((d) => ({ ...d, [file]: (event.target as HTMLInputElement).value }));
    this.notAddress.update((s) => {
      const next = new Set(s);
      next.delete(file);
      return next;
    });
  }

  protected useAddress(file: string): void {
    const text = (this.drafts()[file] ?? '').trim();
    if (!text) return;
    if (!isHttpAddress(text)) {
      this.notAddress.update((s) => new Set(s).add(file));
      return;
    }
    this.addressed.emit({ file, url: text });
  }

  /** A suggestion of the search is an address typed for the person: it fills the field and goes the way an address does. Nothing is downloaded. */
  protected choose(file: string, suggestion: ImportSuggestion): void {
    this.drafts.update((d) => ({ ...d, [file]: suggestion.url }));
    this.addressed.emit({ file, url: suggestion.url });
  }

  /** The file being sent, with how much has gone up (0 to 100). */
  protected readonly sending = signal<{ file: string; percent: number } | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  /** The entry a file is being dragged over. */
  protected readonly over = signal<string | null>(null);

  protected hover(e: DragEvent, file: string, on: boolean): void {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    // the zone takes the file: the window must not open it as a recipe
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer && on) e.dataTransfer.dropEffect = 'copy';
    this.over.set(on ? file : null);
  }

  protected dropped(e: DragEvent, entry: ImportInstallUnresolved): void {
    this.hover(e, entry.file, false);
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (file) this.give(entry, file);
  }

  protected chosen(input: HTMLInputElement, entry: ImportInstallUnresolved): void {
    const file = input.files?.[0];
    input.value = '';
    if (file) this.give(entry, file);
  }

  private give(entry: ImportInstallUnresolved, file: File): void {
    if (this.sending()) return;
    this.errors.update((m) => ({ ...m, [entry.file]: '' }));
    this.sending.set({ file: entry.file, percent: 0 });
    this.api
      .dropImportFile(this.installId(), file, entry.sha256 ? undefined : entry.file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.type === 'progress') this.sending.set({ file: entry.file, percent: event.total ? Math.round((event.loaded / event.total) * 100) : 0 });
          else {
            this.sending.set(null);
            this.given.emit();
          }
        },
        error: (e: unknown) => {
          const why = explainDrop(e, !entry.sha256);
          this.sending.set(null);
          this.errors.update((m) => ({ ...m, [entry.file]: why.text }));
          if (why.expired) this.expired.emit();
        },
      });
  }
}
