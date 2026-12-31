import { activeLang } from '../../core/language';
import type { FoundModel, FoundModels } from '../../core/api.models';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import { RouterLink } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { InstalledGroup, InstalledItem, UninstallMode } from '../../core/api.models';
import { formatBytes } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { PanelComponent } from '../../shared/panel/panel.component';
import { InstallationFlow } from '../installation-flow';

/**
 * Uninstall, in four screens: what is installed, what to do, the confirmation (the plan) and the end. Only the plan is asked
 * before the person presses *Remove*, so leaving earlier changes nothing. The word to type is asked only for the data.
 */
@Component({
  selector: 'app-installation-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [InstallationFlow],
  imports: [RouterLink, PageHeaderComponent, PanelComponent, AutoAnimateDirective, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressBarModule, MatRadioModule],
  templateUrl: './installation-page.component.html',
  styleUrl: './installation-page.component.scss',
})
export class InstallationPageComponent implements OnInit {
  protected readonly flow = inject(InstallationFlow);
  protected readonly bytes = formatBytes;
  /** The word the page asks for, in its language (the server also takes the other one). */
  protected readonly word = $localize`:@@installation.word:delete my data`;

  ngOnInit(): void {
    void this.flow.load();
  }

  protected groupTitle(id: InstalledGroup['id']): string {
    switch (id) {
      case 'programs':
        return $localize`:@@installation.group.programs:Programs and libraries`;
      case 'models':
        return $localize`:@@installation.group.models:Models`;
      default:
        return $localize`:@@installation.group.data:Your data`;
    }
  }

  protected itemName(item: InstalledItem): string {
    return item.name ?? item.path ?? item.key ?? '';
  }

  protected foundName(m: FoundModel): string {
    return activeLang() === 'en' ? (m.name_en ?? m.name) : m.name;
  }

  /** What the server says of the folder it looked at, in the page's language. */
  protected foundNote(f: FoundModels): string {
    return (activeLang() === 'es' ? f.note.es || f.note.en : f.note.en || f.note.es) ?? '';
  }

  protected foundProblem(f: FoundModels): string | null {
    if (f.error === 'not_available') return $localize`:@@installation.found.notAvailable:The folder is not there now (an unmounted network folder?), so what it holds is not shown.`;
    if (f.error === 'no_answer') return $localize`:@@installation.found.noAnswer:The folder did not answer in time: what is shown may be incomplete.`;
    if (f.partial) return $localize`:@@installation.found.partial:The folder was not read to the end: what is shown may be incomplete.`;
    return null;
  }

  protected onMode(mode: UninstallMode): void {
    this.flow.setMode(mode);
  }

  protected keyName(key: string): string {
    return this.flow.choosable().find((i) => i.key === key)?.name ?? key;
  }
}
