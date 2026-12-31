import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import { KIND_CHOICES, KindChoice, KindFilterStore } from '../../core/kind-filter.store';
import { ANIMATION_MODE, ModeFilterStore, PROJECT_ORIGINS, ProjectMode, ProjectOrigin } from '../../core/mode-filter.store';
import { kindChoiceLabel } from '../project-kind';

/**
 * The modes the user wants to see (video, images, music), where they were made (desktop, phone) and the kind of project (story, generation…), as three
 * multiple-choice selectors. They are bound to the preference shared by every screen that tells the modes
 * apart, so changing it in one is seen in the others. `modes` turns the first selector off for a screen that
 * has a single mode (the song library); `kinds` turns the last one off for a page that cannot narrow by kind (the statistics, which the server adds up). The kinds
 * are drawn here, with the modes, so that a window that offers the modes cannot leave them out.
 */
@Component({
  selector: 'app-mode-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatFormFieldModule, MatSelectModule],
  host: { '[class.fill]': 'fill()' },
  templateUrl: './mode-select.component.html',
  styleUrl: './mode-select.component.scss',
})
export class ModeSelectComponent {
  private readonly filter = inject(ModeFilterStore);
  private readonly kindFilter = inject(KindFilterStore);

  /** Whether the modes selector is shown (the song library has only music). */
  readonly modes = input(true);
  /** The selectors are cells of a grid of fields (the launch form of the runs) and take the width of their column. */
  readonly fill = input(false);

  /** Whether the Kind selector is shown: only a page that cannot narrow by kind turns it off. */
  readonly kinds = input(true);

  /** Adds the Animation option: only Runs lists the runs of animations. */
  readonly animations = input(false);

  protected readonly options = computed<readonly (ProjectMode | typeof ANIMATION_MODE)[]>(() => (this.animations() ? [...this.filter.offered(), ANIMATION_MODE] : this.filter.offered()));
  protected readonly kindOptions = KIND_CHOICES;
  protected readonly chosenKinds = computed(() => KIND_CHOICES.filter((k) => this.kindFilter.chosen().has(k)));
  protected readonly originOptions = PROJECT_ORIGINS;
  protected readonly chosenOrigins = computed(() => PROJECT_ORIGINS.filter((o) => this.filter.origins().has(o)));
  protected readonly chosen = computed<(ProjectMode | typeof ANIMATION_MODE)[]>(() => [
    ...this.filter.offered().filter((m) => this.filter.modes().has(m)),
    ...(this.animations() && this.filter.animations() ? [ANIMATION_MODE as typeof ANIMATION_MODE] : []),
  ]);

  protected change(modes: (ProjectMode | typeof ANIMATION_MODE)[]): void {
    this.filter.set(modes.filter((m): m is ProjectMode => m !== ANIMATION_MODE));
    if (this.animations()) this.filter.setAnimations(modes.includes(ANIMATION_MODE));
  }

  protected changeOrigins(origins: ProjectOrigin[]): void {
    this.filter.setOrigins(origins);
  }

  protected changeKinds(kinds: KindChoice[]): void {
    this.kindFilter.set(kinds);
  }

  protected kindLabel = kindChoiceLabel;

  protected originLabel(origin: ProjectOrigin): string {
    return origin === 'desktop' ? $localize`:@@origins.desktop:Desktop` : $localize`:@@origins.mobile:Mobile`;
  }

  protected label(mode: ProjectMode | typeof ANIMATION_MODE): string {
    switch (mode) {
      case 'animation':
        return $localize`:@@modes.animation:Animation`;
      case 'video':
        return $localize`:@@modes.video:Video`;
      case 'images':
        return $localize`:@@modes.images:Images`;
      case 'music':
        return $localize`:@@modes.music:Music`;
      case 'models3d':
        return $localize`:@@modes.models3d:3D models`;
    }
  }
}
