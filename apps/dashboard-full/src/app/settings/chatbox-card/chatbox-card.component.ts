import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { EngineReason } from '../../core/api.models';
import { EnginesStore } from '../../core/engines.store';
import { PanelComponent } from '../../shared/panel/panel.component';

/**
 * Chatbox, the service of the voices cloned from a clip (Chatterbox and Qwen3-TTS). It starts and stops like HeartMuLa and DiffRhythm2 and the server never starts it by itself: the card shows whether it is up,
 * starts and stops it, says why it cannot start when the server says so (it is not installed, or an engine lacks its models) and leads to the library of reference voices.
 */
@Component({
  selector: 'app-chatbox-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './chatbox-card.component.html',
  styleUrl: './chatbox-card.component.scss',
})
export class ChatboxCardComponent implements OnInit {
  protected readonly engines = inject(EnginesStore);

  /** What the server says of the service; a server that does not list it has no card. */
  protected readonly entry = computed(() => this.engines.data()?.['chatbox'] ?? null);
  protected readonly state = computed(() => this.entry()?.container?.state ?? 'stopped');
  protected readonly running = computed(() => this.state() === 'running' || this.state() === 'starting');
  /** It can be started: it is installed and only stopped (or already up). */
  protected readonly canStart = computed(() => {
    const e = this.entry();
    return !!e && (e.available || e.reason === 'not_running');
  });
  /** Why it cannot start, when it is something other than being stopped. */
  protected readonly blocked = computed(() => {
    const e = this.entry();
    return e && !e.available && e.reason && e.reason !== 'not_running' ? e : null;
  });

  constructor() {
    // A service that is starting is read again until it is up.
    effect((onCleanup) => {
      if (this.state() !== 'starting') return;
      const timer = setInterval(() => void this.engines.refresh(), 2000);
      onCleanup(() => clearInterval(timer));
    });
  }

  ngOnInit(): void {
    void this.engines.refresh();
  }

  protected reasonText(reason: EngineReason, detail?: string): string {
    switch (reason) {
      case 'no_service':
        return $localize`:@@chatboxCard.noService:The service is not installed: bash scripts/get-services.sh installs it.`;
      case 'no_weights':
        return $localize`:@@chatboxCard.noWeights:No engine has its models: put them in models/chatbox.`;
      case 'no_gpu':
        return $localize`:@@chatboxCard.noGpu:There is no GPU with free memory for it.`;
      default:
        return detail ?? reason;
    }
  }

  protected start(): Promise<void> {
    return this.engines.start('chatbox');
  }

  protected stop(): Promise<void> {
    return this.engines.stop('chatbox');
  }
}
