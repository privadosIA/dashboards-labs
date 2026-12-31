import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { firstValueFrom } from 'rxjs';

import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { Problem } from '../drawn-errors';
import { FilmLooksStore } from '../film-looks.store';
import { explainGesture } from '../gestures/gesture-errors';
import { GesturesApi } from '../gestures/gestures.api';
import { Gesture } from '../gestures/gestures.types';
import { MyGesturesStore } from '../gestures/my-gestures.store';
import { PictureQueue } from '../picture/picture-queue';
import { DrawnProblemComponent } from '../problem/problem.component';
import { MoveCardComponent } from './move-card/move-card.component';

/** The movements the person wrote and kept. */
@Component({
  selector: 'app-drawn-moves',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DrawnProblemComponent, EmptyStateComponent, MatButtonModule, MatIconModule, MatProgressBarModule, MoveCardComponent, PageHeaderComponent, RouterLink],
  providers: [PictureQueue],
  templateUrl: './moves-page.component.html',
  styleUrl: './moves-page.component.scss',
})
export class DrawnMovesComponent implements OnInit {
  private readonly api = inject(GesturesApi);
  private readonly looks = inject(FilmLooksStore);
  private readonly router = inject(Router);
  protected readonly store = inject(MyGesturesStore);

  protected readonly problem = signal<Problem | null>(null);
  protected readonly importing = signal(false);

  async ngOnInit(): Promise<void> {
    await this.looks.load();
    // a server that makes no movements has nothing to list
    if (!this.looks.written()) {
      void this.router.navigateByUrl('/drawn-videos');
      return;
    }
    await this.store.load();
  }

  protected async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.problem.set(null);
    this.importing.set(true);
    try {
      this.store.add(await firstValueFrom(this.api.importFile(await file.text())));
    } catch (e) {
      const why = explainGesture(e, $localize`:@@drawn.moves.importFailed:That file could not be imported.`);
      this.problem.set({ ...why, message: $localize`:@@drawn.moves.importFailed:That file could not be imported.` });
    } finally {
      this.importing.set(false);
    }
  }

  protected async rename(gesture: Gesture, title: string): Promise<void> {
    this.problem.set(null);
    try {
      this.store.replace(await firstValueFrom(this.api.rename(gesture.id, title)));
    } catch (e) {
      this.problem.set(explainGesture(e, $localize`:@@drawn.moves.renameFailed:The name could not be changed. Try again.`));
    }
  }

  protected async remove(gesture: Gesture): Promise<void> {
    this.problem.set(null);
    try {
      await firstValueFrom(this.api.remove(gesture.id));
      this.store.drop(gesture.id);
    } catch (e) {
      this.problem.set(explainGesture(e, $localize`:@@drawn.moves.deleteFailed:The movement could not be deleted. Try again.`));
    }
  }
}
