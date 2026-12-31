import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FolderProblemDetail } from '../../../../core/api.models';
import { CommandBoxComponent } from '../../../../shared/command-box/command-box.component';
import { containerHelp } from '../../folder-texts';

/** What to do about a folder and a container, worded by the card from the server's facts; the command, when there is one, is the server's and goes in its own box. */
@Component({
  selector: 'app-container-help',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommandBoxComponent],
  templateUrl: './container-help.component.html',
  styleUrl: './container-help.component.scss',
})
export class ContainerHelpComponent {
  readonly detail = input.required<FolderProblemDetail>();
  /** A suggestion for a warning (the folder is seen, but it is better mounted), not what a problem needs done. */
  readonly recommend = input(false);

  protected readonly help = computed(() => containerHelp(this.detail(), this.recommend()));
}
