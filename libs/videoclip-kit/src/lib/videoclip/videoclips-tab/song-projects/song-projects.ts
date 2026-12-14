import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../../core/language';
import { VIDEOCLIP_OPTIONS } from '../../../core/options';
import { textsFor } from '../../../core/texts';
import type { SongProject } from '../../../port/model';
import { VideoclipStore } from '../../videoclip.store';

/**
 * The projects made from the chop of this song: the videoclips that were made (and are being made) with its cuts. Each says what it is, with a label, and offers to be opened in the Render step, to
 * open its project page when the host has one, and to be deleted (the song and its chop stay).
 */
@Component({
  selector: 'lab-song-projects',
  imports: [AutoAnimateDirective, ConfirmDelete, MatIconModule, MatTooltip, RouterLink],
  templateUrl: './song-projects.html',
  styleUrl: './song-projects.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongProjects {
  protected readonly store = inject(VideoclipStore);
  private readonly projectLinkOf = inject(VIDEOCLIP_OPTIONS, { optional: true })?.projectLink;
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).songProjects;
  protected readonly projects = this.store.songProjects;
  protected readonly idle = computed(() => this.store.busy() === null);
  protected readonly candidates = this.store.candidateProjects;
  protected readonly chosen = signal('');

  constructor() {
    // The candidates are read when the tab opens and again every time the page is opened on a song (the list of its projects is read by the page).
    effect(() => {
      this.store.song();
      untracked(() => {
        this.store.loadCandidateProjects();
      });
    });
  }

  protected linkChosen(): void {
    const id = this.chosen();
    if (!id) return;
    this.chosen.set('');
    this.store.linkProject(id);
  }

  /** Where the page of the project is in the host, if it has one. */
  protected link(project: SongProject): readonly string[] | null {
    return this.projectLinkOf ? this.projectLinkOf(project.id) : null;
  }

  protected deleteRequest(project: SongProject): ConfirmRequest {
    return { thing: project.id, noun: this.t.noun, lost: [this.t.lostScenes, this.t.lostMade], kept: [this.t.kept] };
  }
}
