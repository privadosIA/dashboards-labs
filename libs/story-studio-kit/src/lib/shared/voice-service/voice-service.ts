import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { StoryStore } from '../../story/story.store';

/**
 * What the step says about the voice service of the cloned voices: nothing while it runs fine and no cloned voice is in use, otherwise its state with the buttons to start it or stop it (the server never starts it by itself).
 * The Voices step and the Film step draw it; `prefix` is the start of its `data-testid`s.
 */
@Component({
  selector: 'lab-voice-service',
  imports: [MatIconModule],
  templateUrl: './voice-service.html',
  styleUrl: './voice-service.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoiceServiceLine {
  private readonly store = inject(StoryStore);
  protected readonly t = textsFor(inject(LanguageService).lang);

  /** A member uses a cloned voice: only then does the service matter. */
  readonly cloned = input.required<boolean>();
  readonly prefix = input('voices');

  protected readonly line = computed<{ text: string; start: boolean; stop: boolean; slow: boolean } | null>(() => {
    if (!this.cloned()) return null;
    const start = this.store.serviceStart();
    const c = this.t.voices.cloned;
    if (start === 'starting') return { text: c.starting, start: false, stop: false, slow: false };
    const s = this.store.voiceService();
    if (typeof start === 'object') return { text: c.startFailed(start.failed), start: true, stop: false, slow: false };
    if (!s) return null;
    const slow = s.running && s.onProcessor;
    if (s.available) return { text: c.running, start: false, stop: true, slow };
    // not installed, or no engine has its models: only what the server says, and nothing to start
    if (s.reason && s.reason !== 'not_running') return { text: c.noModels(s.detail || s.reason), start: false, stop: false, slow: false };
    return { text: c.serviceStopped, start: !s.running, stop: false, slow: false };
  });

  constructor() {
    // A cloned voice in use: the state of the voice service is read once (it starts nothing).
    effect(() => {
      if (this.cloned() && untracked(() => this.store.voiceService() === null)) untracked(() => this.store.loadVoiceService());
    });
  }

  protected start(): void {
    this.store.startVoiceService();
  }

  protected stop(): void {
    this.store.stopVoiceService();
  }
}
