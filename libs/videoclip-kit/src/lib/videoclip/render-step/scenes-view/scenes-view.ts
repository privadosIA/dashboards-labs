import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ConfirmService } from '@lab/confirm-ui';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { Scene } from '../../../port/model';
import { VideoclipStore } from '../../videoclip.store';
import { RenderStore } from '../render.store';
import enPrompt from './dynamic/scene-prompt.en.json';
import esPrompt from './dynamic/scene-prompt.es.json';
import { dependants, endedBy, moveScene, removeScene, setPrompt, setRetouchRefs } from './scene-edit';

/** How many more pictures than the first an Ideogram edit takes. */
export const MAX_RETOUCH_REFS = 3;

type Pending = { kind: 'remove' | 'up' | 'down'; scene: string } | null;

/**
 * The scenes of a project. A scene that goes on from another has no picture of its own, so the only thing offered on it is its prompt; one that retouches shows the
 * picture of the cast it redraws. Moving or deleting the scene another goes on from asks first.
 */
@Component({
  selector: 'lab-scenes-view',
  imports: [DynamicFormComponent, AutoAnimateDirective],
  templateUrl: './scenes-view.html',
  styleUrl: './scenes-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScenesView {
  protected readonly store = inject(RenderStore);
  private readonly clip = inject(VideoclipStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly promptSchema = pickSchema('scene-prompt', { en: enPrompt, es: esPrompt }, this.lang);

  protected readonly editing = signal<string | null>(null);
  protected readonly prompt = signal<Record<string, unknown>>({});
  protected readonly promptValid = signal(true);
  protected readonly pending = signal<Pending>(null);
  /** The pictures picked as `retouch_refs` of the scene being edited. */
  protected readonly refs = signal<readonly string[]>([]);
  protected readonly maxRefs = MAX_RETOUCH_REFS;
  protected readonly idle = computed(() => this.store.busy() === null && !this.store.running());
  /** The failure's lines, one per scene, as the server wrote them. */
  protected readonly lines = computed(() => (this.store.failure()?.status === 422 ? this.store.failure()!.message.split('\n').filter((l) => l.trim()) : []));

  /** The scenes by their id, to follow a scene that goes on from another up to the one that has a picture of its own. */
  private readonly byId = computed(() => new Map(this.store.scenes().map((s) => [s.id, s])));
  /** The scene a chain starts at: the one with a picture of its own that the given scene goes on from, through the ones between. */
  private rootOf(s: Scene): string {
    const seen = new Set<string>();
    let at = s;
    while (at.dependsOn && !seen.has(at.id)) {
      seen.add(at.id);
      const up = this.byId().get(at.dependsOn);
      if (!up) break;
      at = up;
    }
    return at.id;
  }

  /** How many scenes go on from each scene that starts a chain, directly or through the others. */
  private readonly kidsOfRoot = computed(() => {
    const counts = new Map<string, number>();
    for (const s of this.store.scenes()) if (s.dependsOn) counts.set(this.rootOf(s), (counts.get(this.rootOf(s)) ?? 0) + 1);
    return counts;
  });
  /** The chains that are open; they start closed, so a long project reads as its list of main scenes. */
  private readonly openChains = signal<ReadonlySet<string>>(new Set());

  protected kids(s: Scene): number {
    return s.dependsOn ? 0 : (this.kidsOfRoot().get(s.id) ?? 0);
  }

  protected isOpen(id: string): boolean {
    return this.openChains().has(id);
  }

  /** A scene that goes on from another is not drawn while its chain is closed. */
  protected hidden(s: Scene): boolean {
    return !!s.dependsOn && !this.openChains().has(this.rootOf(s));
  }

  protected toggle(id: string): void {
    this.openChains.update((all) => {
      const next = new Set(all);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected openAll(): void {
    this.openChains.set(new Set(this.kidsOfRoot().keys()));
  }

  protected closeAll(): void {
    this.openChains.set(new Set());
  }

  protected readonly anyKids = computed(() => this.kidsOfRoot().size > 0);

  /** Only a project that retouches with Ideogram 4.6, and only a scene that redraws a picture (a chained scene has none), can add pictures. */
  protected canAddPictures(s: Scene): boolean {
    return this.store.opened()?.ideogram === true && !!s.retouch && !s.dependsOn;
  }

  /** The pictures of the cast the scene may add: every reference but the one it already redraws. */
  protected pictureChoices(s: Scene): string[] {
    return (this.clip.treatment()?.cast ?? []).map((m) => m.reference).filter((r): r is string => !!r && r !== s.retouch);
  }

  protected togglePicture(file: string, on: boolean): void {
    this.refs.update((l) => (on ? (l.includes(file) || l.length >= MAX_RETOUCH_REFS ? l : [...l, file]) : l.filter((f) => f !== file)));
  }

  protected pictureUrl(s: Scene): string {
    return s.retouch ? this.store.fileOf(`sources/${s.retouch}`) : '';
  }

  protected losing(id: string): string {
    return dependants(this.store.scenes(), id).join(', ');
  }

  protected losingEnd(id: string): string {
    return endedBy(this.store.scenes(), id).join(', ');
  }

  protected edit(s: Scene): void {
    this.prompt.set({ prompt: s.prompt });
    this.refs.set(s.retouchRefs ?? []);
    this.editing.set(s.id);
  }

  protected savePrompt(id: string): void {
    const yaml = this.store.opened()?.yaml;
    if (!yaml || !this.promptValid() || !this.idle()) return;
    const scene = this.store.scenes().find((x) => x.id === id);
    const written = setPrompt(yaml, id, String(this.prompt()['prompt'] ?? '').trim());
    this.store.save(scene && this.canAddPictures(scene) ? setRetouchRefs(written, id, this.refs()) : written);
    this.editing.set(null);
  }

  /** Moves at once, unless another scene goes on from this one or ends on its picture: then it asks. */
  protected ask(kind: 'up' | 'down', id: string): void {
    if (!this.idle()) return;
    if (this.losing(id) || this.losingEnd(id)) this.pending.set({ kind, scene: id });
    else this.apply(kind, id);
  }

  /** Deleting a scene always asks, in the shared confirmation: it names the scene and says which others lose their start or their end. */
  protected async removeScene(id: string): Promise<void> {
    if (!this.idle()) return;
    const lost = [this.losing(id) ? this.t.render.losesStart(this.losing(id)) : '', this.losingEnd(id) ? this.t.render.losesEnd(this.losingEnd(id)) : ''].filter(Boolean);
    const { confirmed } = await this.confirmService.ask({ thing: id, noun: this.t.render.sceneNoun, ...(lost.length ? { lost } : {}) });
    if (confirmed) this.apply('remove', id);
  }

  protected confirm(): void {
    const p = this.pending();
    if (p) this.apply(p.kind, p.scene);
    this.pending.set(null);
  }

  private apply(kind: 'remove' | 'up' | 'down', id: string): void {
    const yaml = this.store.opened()?.yaml;
    if (!yaml) return;
    this.store.save(kind === 'remove' ? removeScene(yaml, id) : moveScene(yaml, id, kind === 'up' ? -1 : 1));
  }
}
